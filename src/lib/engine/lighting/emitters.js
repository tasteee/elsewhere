import * as T from 'three/webgpu'

// Turns a model into a light source. Light positions come from
// the model's own geometry (its bulb, shade or screen), never
// from guesses, so the light sits where the glow is.

const bulbGap = .015
const fallbackWarm = new T.Color('#ffc98f')
const screenColor = new T.Color('#8fb4ff')
const scratchBox = new T.Box3()
const scratchPoint = new T.Vector3()

const getPartText = mesh => {
  const parentName = mesh.parent?.name ?? ''
  const text = `${mesh.name} ${parentName} ${mesh.material.name}`
  return text.toLowerCase()
}

const hasEmission = mesh => {
  const original = mesh.userData.craftedMaterial.userData.originalEmissive
  const brightness = original.r+original.g+original.b
  return brightness > .01
}

const classifyPart = mesh => {
  const text = getPartText(mesh)
  const isBulb = text.includes('bulb') || hasEmission(mesh)
  if (isBulb) return 'bulb'
  const isShade = text.includes('shade')
  if (isShade) return 'shade'
  const isScreen = text.includes('screen')
  if (isScreen) return 'screen'
  return 'solid'
}

const groupParts = meshes => {
  const groups = {bulb:[],shade:[],screen:[],solid:[]}
  for (const mesh of meshes) groups[classifyPart(mesh)].push(mesh)
  return groups
}

const getWorldCenter = meshes => {
  const box = new T.Box3()
  for (const mesh of meshes) box.union(scratchBox.setFromObject(mesh))
  return box.getCenter(new T.Vector3())
}

const getEmissionColor = meshes => {
  const firstBulb = meshes[0]
  if (!firstBulb) return fallbackWarm.clone()
  const original = firstBulb.userData.craftedMaterial.userData.originalEmissive
  const color = original.clone()
  const isDark = color.r+color.g+color.b < .05
  if (isDark) return fallbackWarm.clone()
  return color
}

const quietPart = mesh => {
  mesh.castShadow = false
  mesh.userData.skipOcclusion = true
}

const setEmission = (meshes,color,intensity) => {
  for (const mesh of meshes) {
    const material = mesh.userData.craftedMaterial
    material.emissive.copy(color)
    material.emissiveIntensity = intensity
  }
}

const createLampRig = (meshes,options) => {
  const parts = groupParts(meshes)
  const glowParts = parts.bulb.length > 0 ? parts.bulb : parts.shade
  const center = getWorldCenter(glowParts)
  const color = getEmissionColor(parts.bulb).lerp(fallbackWarm,.35)
  const light = new T.PointLight(color,0,options.range,2)
  light.position.copy(center)
  for (const mesh of parts.bulb) quietPart(mesh)
  for (const mesh of parts.shade) quietPart(mesh)

  const setLevel = (level,glow) => {
    light.intensity = options.power*level
    const bulbIntensity = glow ? 7 : 1.4
    const shadeIntensity = glow ? 1.5 : .8
    setEmission(parts.bulb,color,bulbIntensity*level)
    setEmission(parts.shade,color,shadeIntensity*level)
  }

  return {kind:'lamp',lights:[light],color,center,power:options.power,setLevel,update:() => {}}
}

const collectBulbPoints = (meshes,axis) => {
  const points = []

  for (const mesh of meshes) {
    const positions = mesh.geometry.attributes.position
    const color = mesh.userData.craftedMaterial.userData.originalEmissive

    for (const vertexIndex of Array.from({length:positions.count}).keys()) {
      scratchPoint.fromBufferAttribute(positions,vertexIndex).applyMatrix4(mesh.matrixWorld)
      const along = scratchPoint.getComponent(axis)
      points.push({along,position:scratchPoint.clone(),color})
    }
  }

  points.sort((first,second) => first.along-second.along)
  return points
}

const getLongestAxis = meshes => {
  const box = new T.Box3()
  for (const mesh of meshes) box.union(scratchBox.setFromObject(mesh))
  const size = box.getSize(new T.Vector3())
  const isXLongest = size.x >= size.y && size.x >= size.z
  if (isXLongest) return 0
  const isZLongest = size.z >= size.y
  if (isZLongest) return 2
  return 1
}

// Bulbs sit apart along the string. A gap between sorted
// vertices marks where one bulb ends and the next begins.
const findBulbs = meshes => {
  const axis = getLongestAxis(meshes)
  const points = collectBulbPoints(meshes,axis)
  const bulbs = []
  let current = null

  for (const point of points) {
    const startsNewBulb = !current || point.along-current.last > bulbGap
    if (startsNewBulb) {
      current = {sum:new T.Vector3(),count:0,last:point.along,color:point.color}
      bulbs.push(current)
    }
    current.sum.add(point.position)
    current.count += 1
    current.last = point.along
  }

  return bulbs.map(bulb => ({center:bulb.sum.divideScalar(bulb.count),color:bulb.color}))
}

const pickEvenly = (items,count) => {
  const safeCount = Math.min(count,items.length)
  const picks = Array.from({length:safeCount}).keys()
  const getItem = pickIndex => items[Math.floor((pickIndex+.5)*items.length/safeCount)]
  return Array.from(picks).map(getItem)
}

const createStringRig = (meshes,options) => {
  const parts = groupParts(meshes)
  const bulbs = findBulbs(parts.bulb)
  const chosen = pickEvenly(bulbs,options.lightCount)
  const offset = new T.Vector3().fromArray(options.lightOffset)
  for (const mesh of meshes) quietPart(mesh)

  const createLight = bulb => {
    const color = bulb.color.clone().lerp(fallbackWarm,.15)
    const light = new T.PointLight(color,0,options.range,2)
    light.position.copy(bulb.center).add(offset)
    return light
  }

  const lights = chosen.map(createLight)
  const center = getWorldCenter(parts.bulb)
  const share = bulbs.length/Math.max(lights.length,1)

  const setLevel = (level,glow) => {
    for (const light of lights) light.intensity = options.power*share*level
    const bulbIntensity = glow ? 9 : 1.6

    for (const mesh of parts.bulb) {
      const material = mesh.userData.craftedMaterial
      material.emissive.copy(material.userData.originalEmissive)
      material.emissiveIntensity = bulbIntensity*level
    }
  }

  return {kind:'string',lights,color:fallbackWarm.clone(),center,power:options.power,setLevel,update:() => {}}
}

const createScreenRig = (model,meshes,options) => {
  const parts = groupParts(meshes)
  const center = getWorldCenter(parts.screen)
  const forward = new T.Vector3(0,0,1).transformDirection(model.matrixWorld)
  const light = new T.SpotLight(screenColor,0,options.range,1.1,1,2)
  light.position.copy(center).addScaledVector(forward,.08)
  light.target.position.copy(center).addScaledVector(forward,2).add(new T.Vector3(0,-.45,0))
  light.castShadow = false
  let currentLevel = 0

  const setLevel = level => {
    currentLevel = level
    light.intensity = options.power*level
    setEmission(parts.screen,screenColor,.95*level)
  }

  // A slow, gentle flicker, like a show playing.
  const update = time => {
    const flicker = .88+.08*Math.sin(time*1.7)+.04*Math.sin(time*5.3)
    light.intensity = options.power*currentLevel*flicker
  }

  return {kind:'screen',lights:[light,light.target],color:screenColor.clone(),center,power:options.power,setLevel,update}
}

export const createRig = (model,meshes,options) => {
  model.updateMatrixWorld(true)
  const isString = options.kind === 'string'
  if (isString) return createStringRig(meshes,options)
  const isScreen = options.kind === 'screen'
  if (isScreen) return createScreenRig(model,meshes,options)
  return createLampRig(meshes,options)
}

// A faint light under each lamp, tinted by the floor. It stands
// in for light bouncing off the floor back into the room.
export const createBounce = (rig,floorColor) => {
  const tint = rig.color.clone().multiply(floorColor).multiplyScalar(2.2)
  const light = new T.PointLight(tint,0,3.2,1.6)
  light.position.set(rig.center.x,.12,rig.center.z)

  const setLevel = level => {
    light.intensity = rig.power*.14*level
  }

  return {light,setLevel}
}
