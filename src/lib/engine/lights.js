import * as T from 'three/webgpu'
import {getFixture,getFixtureSamples,updateFixtureGlow} from './lighting/fixtures.js'
import {createLightMask,createMaskBank} from './lighting/light-mask.js'
import {waterLamps} from './lighting/display.js'
import {waterDistance} from './landscape.js'

// Lamps that really light the room.
//
// Any placed object can carry record.light:
//   {kind, color, intensity, schedule}
//   schedule: 'off' | 'night' | 'always'
// Objects that look like lamps get a default light.
//
// A fixed pool of point lights is shared by every lamp. Each
// frame the pool goes to the lamps that matter most (bright and
// near the camera). A lamp that loses its light fades out, and
// one that gains a light fades in, so nothing pops.
//
// Keeping the light count fixed also means shaders never
// recompile when lamps are added or removed.

const warmWhite = '#ffc98f'
const fadeSpeed = 4
const lightRange = 9
const lightDecay = 2
const basePower = 14
const refreshEveryFrames = 10
const nightThreshold = .35
// A lamp inside a house is dimmer when you stand outside, because
// the walls do not block light.
const outsideShare = .3
// Walls do not block light on phones, so a lamp inside a house
// is kept short enough to stay mostly inside its room.
const indoorRange = 5
// Screen-color strength of the pool a basePower lamp puts on water.
const waterPoolStrength = .42

export const lightColors = [
  {name:'Warm',color:'#ffc98f'},
  {name:'Candle',color:'#ff9a4d'},
  {name:'Cool',color:'#a9c8ff'},
  {name:'Rose',color:'#ff8fb4'},
  {name:'Mint',color:'#8fffc4'}
]

export const lightStrengths = [
  {name:'Soft',value:.6},
  {name:'Medium',value:1},
  {name:'Bright',value:1.7}
]

export const lightKinds = {
  lamp:{label:'Lamp',range:9,power:14,flicker:0},
  bulb:{label:'Bulb',range:7,power:10,flicker:0},
  ring:{label:'Ring',range:6,power:10,flicker:0},
  fire:{label:'Fire',range:8,power:16,flicker:.28},
  glow:{label:'Glow',range:13,power:9,flicker:0},
  // A low, soft wash, like an LED strip under a shelf.
  strip:{label:'Strip',range:6,power:8,flicker:0},
  // A screen throws a cool light that shimmers a little.
  screen:{label:'Screen',range:5,power:6,flicker:.08}
}

export const lightKindIds = Object.keys(lightKinds)

export const lightSchedules = ['off','night','always']

const lampWords = ['lamp','lantern','light','sconce','chandelier','candle','torch']

const looksLikeLamp = asset => {
  if (!asset) return false
  const isStarterLamp = asset.id === 'lamp'
  if (isStarterLamp) return true
  const isLighting = asset.category === 'lighting'
  if (isLighting) return true
  const name = String(asset.name ?? '').toLowerCase()
  return lampWords.some(word => name.includes(word))
}

const getDefaultKind = asset => {
  const explicit = asset?.emitter?.kind
  if (Object.hasOwn(lightKinds,explicit)) return explicit
  const name = String(asset?.name ?? '').toLowerCase()
  if (/\b(tv|television|monitor|display screen)\b/.test(name)) return 'screen'
  if (/ring light|illuminated mirror/.test(name)) return 'ring'
  if (/neon|string light|light strip/.test(name)) return 'strip'
  if (/campfire|fire pit|candle/.test(name)) return 'fire'
  if (looksLikeLamp(asset)) return 'lamp'
  return null
}

export const getRecordLight = record => {
  if (record.light) return record.light
  const kind = getDefaultKind(record.asset)
  if (!kind) return null
  const color = kind === 'screen' ? '#a9c8ff' : warmWhite
  const intensity = kind === 'fire' ? .7 : 1
  return {kind,color,intensity,schedule:'night'}
}

const isLightOn = (light,night) => {
  if (light.schedule === 'always') return true
  if (light.schedule === 'off') return false
  return night > nightThreshold
}

export const createLights = world => {
  const poolSize = world.settings.lightPool ?? 4
  const slots = []
  const maskBank = createMaskBank(poolSize+1)
  const view = new T.Frustum()
  const viewProjection = new T.Matrix4()
  const reach = new T.Sphere()
  const ranking = new Map()
  const emitters = new Map()
  const toggleRamps = new Map()
  const rampDurationSeconds = .11
  let lastNight = 0
  const bounce = new T.PointLight('#dca873',0,2.7,2)
  const bounceColor = new T.Color()
  const floorColor = new T.Color('#dca873')
  const wallColor = new T.Color()
  if (world.settings.usesBounce) world.scene.add(bounce)
  const bounceMask = createLightMask(bounce,false,maskBank,poolSize)
  let bounceEmitter = null
  let activeBounce = null
  let frameCount = 0
  let lastObjectCount = 0
  const stats = {candidates:0,active:0,waiting:0,handoffs:0,refreshMs:0}
  let clock = 0


  const createSlot = () => {
    const light = new T.PointLight(warmWhite,0,lightRange,lightDecay)
    const shadowMapSize = world.settings.lampShadowSize ?? 0
    const isShadowSlot = slots.length === 0 && shadowMapSize > 0
    const mask = createLightMask(light,isShadowSlot,maskBank,slots.length)
    if (isShadowSlot) {
      light.shadow.mapSize.set(shadowMapSize,shadowMapSize)
      light.shadow.bias = -.002
      light.shadow.camera.near = .2
      light.shadow.autoUpdate = false
    }
    world.scene.add(light)
    return {light,mask,emitterId:null,level:0,color:new T.Color(warmWhite),kind:null,seed:Math.random()*10,wasShadowActive:false}
  }

  for (const index of Array.from({length:poolSize}).keys()) slots.push(createSlot())

  // Daylight through a window, for tiers without sun shadows.
  // One spot light is placed outside the nearest window on the
  // sun's side, and fades in while you stand in that house.
  const windowSun = new T.SpotLight('#fff0d4',0,14,.5,.85,1.4)
  windowSun.castShadow = false
  const windowTarget = new T.Object3D()
  windowSun.target = windowTarget
  world.scene.add(windowSun,windowTarget)
  let windowSunLevel = 0
  const windowSunPower = 55
  const windowReach = 6
  const windowMinFacing = .15
  const windowCenter = new T.Vector3()

  const findSunWindow = (cell,sun) => {
    const windows = world.getWindows?.() ?? []
    const player = world.avatar.position
    let best = null
    let bestDistance = Infinity
    for (const item of windows) {
      const isSameHouse = item.room === cell.room && item.floor === cell.f
      if (!isSameHouse) continue
      const facing = item.outwardX*sun.direction.x+item.outwardZ*sun.direction.z
      const isSunSide = facing > windowMinFacing
      if (!isSunSide) continue
      const distance = Math.hypot(item.x-player.x,item.z-player.z)
      if (distance >= bestDistance) continue
      best = item
      bestDistance = distance
    }
    return best
  }

  const updateWindowSun = (dt,sun) => {
    const hasSun = sun !== undefined && sun.share > .05
    const canUse = world.settings.usesShadows !== true && hasSun
    const cell = canUse ? world.locate?.(world.avatar.position) : null
    const found = cell ? findSunWindow(cell,sun) : null
    const goal = found ? 1 : 0
    windowSunLevel += (goal-windowSunLevel)*Math.min(1,dt*3)
    if (found) {
      windowCenter.set(found.x,found.y,found.z)
      windowSun.position.copy(windowCenter).addScaledVector(sun.direction,windowReach)
      windowTarget.position.copy(windowCenter).addScaledVector(sun.direction,-3)
      windowSun.color.copy(sun.color)
    }
    const isDark = windowSunLevel < .01
    if (isDark) windowSunLevel = 0
    const strength = hasSun ? sun.share : 0
    windowSun.intensity = windowSunPower*windowSunLevel*strength
  }

  const collectEmitters = night => {
    emitters.clear()
    const player = world.avatar.position
    const focus = player.clone().add(new T.Vector3(0,1.15,0))
    const playerCell = world.locate?.(player)
    const camera = world.camera
    viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    view.setFromProjectionMatrix(viewProjection,camera.coordinateSystem,camera.reversedDepth)

    for (const object of world.objects.values()) {
      const record = object.userData.record
      if (!record) continue
      const light = getRecordLight(record)
      const isOn = light && isLightOn(light,night)
      const canUse = isOn && !object.userData.suppressed
      const fixture = light ? getFixture(object,light) : null
      if (!canUse) {
        updateFixtureGlow(object,fixture,warmWhite,0)
        continue
      }
      object.updateWorldMatrix(true,false)
      const limit = world.settings.stringLightCount ?? 1
      const samples = getFixtureSamples(object,fixture,limit)
      const glowDefault = light.kind === 'screen' || light.kind === 'ring' ? .32 : .8
      const glow = Math.max(0,light.glow ?? glowDefault)
      const ramp = toggleRamps.get(record.uid)
      const glowLevel = ramp ? glow*ramp.level : glow
      updateFixtureGlow(object,fixture,light.color,glowLevel,true)
      const cell = world.locate?.(object.position)
      const hasPlayerRoom = playerCell?.room !== undefined
      const isSameRoom = cell?.room === playerCell?.room
      const isIndoor = cell !== null && cell !== undefined

      for (const [index,sample] of samples.entries()) {
        const anchor = sample.point
        const blocked = !isSameRoom && world.isLightBlocked?.(anchor,focus)
        const differentStorey = hasPlayerRoom && isIndoor && cell.f !== playerCell.f
        const share = differentStorey ? 0 : blocked ? .18 : isIndoor && !hasPlayerRoom ? outsideShare : 1
        const id = record.uid+'/'+index
        reach.center.copy(anchor)
        reach.radius = (lightKinds[light.kind] ?? lightKinds.lamp).range
        const isRelevant = view.intersectsSphere(reach) || isIndoor && isSameRoom
        if (!isRelevant) continue
        emitters.set(id,{id,uid:record.uid,light,anchor,direction:sample.direction,beam:fixture.beam,isIndoor,cell,share,sampleCount:samples.length})
      }
    }

    bounceEmitter = null
    if (!world.settings.usesBounce || !playerCell) return
    const ranked = [...emitters.values()].filter(emitter => emitter.cell?.room === playerCell.room)
    ranked.sort((first,second) => getImportance(second)-getImportance(first))
    bounceEmitter = ranked[0] ?? null
  }

  const getImportance = emitter => {
    const distance = emitter.anchor.distanceTo(world.camera.position)
    const occupied = emitter.cell?.room === world.locate?.(world.avatar.position)?.room
    const weight = occupied ? 1.45 : 1
    return weight*emitter.share*emitter.light.intensity/(Math.sqrt(emitter.sampleCount)*(1+distance*distance*.01))
  }

  // Lamps that already hold a light keep it, unless a clearly
  // more important lamp is waiting. This stops flicker between
  // lamps that score almost the same.
  const assignSlots = () => {
    ranking.clear()
    for (const emitter of emitters.values()) {
      const isHeld = slots.some(slot => slot.emitterId === emitter.id)
      const score = getImportance(emitter)
      ranking.set(emitter.id,score*(isHeld ? 1.14 : 1))
    }
    const ranked = [...emitters.values()].sort((first,second) => ranking.get(second.id)-ranking.get(first.id))
    const winners = ranked.slice(0,poolSize)
    stats.candidates = ranked.length
    stats.waiting = Math.max(0,ranked.length-poolSize)
    const winnerIds = new Set(winners.map(emitter => emitter.id))

    for (const slot of slots) {
      slot.isWanted = winnerIds.has(slot.emitterId)
      const isLost = slot.emitterId !== null && !slot.isWanted
      if (isLost && slot.level <= .015) slot.emitterId = null
    }

    const heldIds = new Set(slots.map(slot => slot.emitterId))

    for (const emitter of winners) {
      const isHeld = heldIds.has(emitter.id)
      if (isHeld) continue
      const freeSlot = slots.find(slot => slot.emitterId === null && slot.level < .05)
      const slot = freeSlot
      if (!slot) continue
      slot.emitterId = emitter.id
      stats.handoffs += 1
      slot.isWanted = true
      slot.light.position.copy(emitter.anchor)
      heldIds.add(emitter.id)
    }
  }

  const fadeSlot = (slot,dt) => {
    const emitter = emitters.get(slot.emitterId)
    const target = emitter && slot.isWanted ? emitter.share : 0
    const ramp = emitter ? toggleRamps.get(emitter.uid) : null
    if (ramp && slot.isWanted) {
      slot.level = target*ramp.level
    }
    if (!ramp || !slot.isWanted) {
      const step = Math.min(1,dt*fadeSpeed)
      slot.level += (target-slot.level)*step
    }
    const isDark = slot.level < .01 && !ramp
    if (isDark) slot.level = 0
    if (emitter) {
      const kind = lightKinds[emitter.light.kind] ?? lightKinds.lamp
      slot.light.position.copy(emitter.anchor)
      slot.color.set(emitter.light.color)
      slot.light.color.copy(slot.color)
      const rangeCap = emitter.isIndoor ? indoorRange : kind.range
      slot.light.distance = Math.min(kind.range,rangeCap)
      slot.kind = kind
      slot.isIndoor = emitter.isIndoor
      slot.light.userData.power = kind.power*emitter.light.intensity/emitter.sampleCount
    }
    const kind = slot.kind ?? lightKinds.lamp
    const power = slot.light.userData.power ?? basePower
    const wobble = Math.sin(clock*13+slot.seed)*.5+Math.sin(clock*7.3+slot.seed*2)*.5
    const flicker = 1+kind.flicker*wobble
    slot.light.intensity = power*slot.level*flicker
    if (slot.mask.usesMap) {
      const isShadowActive = slot.light.intensity > .005
      slot.light.shadow.autoUpdate = isShadowActive
      if (isShadowActive && !slot.wasShadowActive) slot.light.shadow.needsUpdate = true
      slot.wasShadowActive = isShadowActive
    }
  }

  // Hands the water shaders the lit outdoor lamps closest to you
  // that stand near water. They follow the pool's fades.
  const updateWaterLamps = night => {
    const player = world.avatar.position
    const nearby = slots.filter(({light,isIndoor}) => {
      const isLitOutside = !isIndoor && light.intensity > .005
      return isLitOutside && waterDistance(light.position.x,light.position.z) < light.distance
    })
    nearby.sort((first,second) => first.light.position.distanceToSquared(player)-second.light.position.distanceToSquared(player))
    for (const [index,lamp] of waterLamps.entries()) {
      const slot = nearby[index]
      if (!slot) {
        lamp.color.value.setScalar(0)
        continue
      }
      const {position,distance,intensity,color} = slot.light
      const strength = waterPoolStrength*night*Math.min(1.5,intensity/basePower)
      lamp.place.value.set(position.x,position.y,position.z,distance)
      lamp.color.value.copy(color).convertLinearToSRGB().multiplyScalar(strength)
    }
  }

  const updateToggleRamps = dt => {
    if (toggleRamps.size === 0) return
    for (const [uid,ramp] of toggleRamps) {
      ramp.age += dt
      const share = Math.min(1,ramp.age/ramp.duration)
      ramp.level = 1-(1-share)*(1-share)
      const object = world.objects.get(uid)
      const record = object?.userData?.record
      const light = record ? getRecordLight(record) : null
      if (object && light && isLightOn(light,lastNight) && !object.userData.suppressed) {
        const fixture = getFixture(object,light)
        const glowDefault = light.kind === 'screen' || light.kind === 'ring' ? .32 : .8
        const glow = Math.max(0,light.glow ?? glowDefault)
        updateFixtureGlow(object,fixture,light.color,glow*ramp.level,true)
      }
      if (share >= 1) toggleRamps.delete(uid)
    }
  }

  const update = (dt,night,sun) => {
    lastNight = night
    updateToggleRamps(dt)
    updateWindowSun(dt,sun)
    frameCount += 1
    clock += dt
    const count = world.objects.size
    const isRefreshFrame = frameCount%refreshEveryFrames === 1 || lastObjectCount !== count
    lastObjectCount = count
    if (isRefreshFrame) {
      const started = performance.now()
      collectEmitters(night)
      assignSlots()
      for (const slot of slots) {
        const emitter = emitters.get(slot.emitterId)
        if (emitter) slot.mask.set(emitter,world)
      }
      if (bounceEmitter?.id === activeBounce?.id || bounce.intensity < .075) {
        activeBounce = bounceEmitter
        if (activeBounce) {
          const position = activeBounce.anchor
          bounce.position.set(position.x,activeBounce.cell.y+.18,position.z)
          bounceMask.set({...activeBounce,anchor:bounce.position,beam:null},world)
          const wall = world.getLightWalls?.().find(item => item.front?.room === activeBounce.cell.room || item.back?.room === activeBounce.cell.room)
          wallColor.set(wall?.color ?? '#f4e4ca')
          bounceColor.copy(floorColor).lerp(wallColor,.32).lerp(new T.Color(activeBounce.light.color),.49)
          bounce.color.copy(bounceColor)
        }
      }
      const windows = world.getWindows?.() ?? []
      for (const window of windows) {
        const room = window.room
        const hasLight = room && [...emitters.values()].some(emitter => emitter.cell?.room === room && emitter.light.intensity > .02)
        window.targetGlow = hasLight && night > nightThreshold ? .8 : 0
      }
      stats.active = slots.filter(slot => slot.emitterId !== null).length
      stats.refreshMs = performance.now()-started
    }
    for (const window of world.getWindows?.() ?? []) {
      if (!window.glow) continue
      window.glow.value = T.MathUtils.damp(window.glow.value,window.targetGlow ?? 0,2.4,dt)
    }
    const canBounce = bounceEmitter && activeBounce?.id === bounceEmitter.id
    const bounceGoal = canBounce ? Math.min(1.2,bounceEmitter.light.intensity*.64) : 0
    bounce.intensity = T.MathUtils.damp(bounce.intensity,bounceGoal,4,dt)
    for (const slot of slots) fadeSlot(slot,dt)
    updateWaterLamps(night)
  }

  // Changes one record's light and saves it. Returns the new light.
  const edit = (record,change) => {
    const wasLit = isLit(record,lastNight)
    const current = getRecordLight(record) ?? {kind:'lamp',color:warmWhite,intensity:1,schedule:'off'}
    record.light = {...current,...change}
    frameCount = 0
    const isNowLit = isLit(record,lastNight)
    if (!wasLit && isNowLit) {
      toggleRamps.set(record.uid,{age:0,duration:rampDurationSeconds,level:0})
      const object = world.objects.get(record.uid)
      if (object && !object.userData.suppressed) {
        object.updateWorldMatrix(true,false)
        const fixture = getFixture(object,record.light)
        const samples = getFixtureSamples(object,fixture,1)
        const anchor = samples[0]?.point ?? object.position
        world.onLightToggleOn?.({anchor,color:record.light.color ?? warmWhite,object,record})
      }
    }
    if (!isNowLit) toggleRamps.delete(record.uid)
    return record.light
  }

  // Where lit fires are, for embers.
  const getFireAnchors = () => {
    const fires = [...emitters.values()].filter(emitter => emitter.light.kind === 'fire' && emitter.share >= .5)
    return fires.map(emitter => emitter.anchor)
  }

  // Lit lamps outdoors, one call per lamp. Reads the list kept by update.
  const forEachOutdoorLight = visit => {
    for (const emitter of emitters.values()) {
      if (emitter.isIndoor || !emitter.id.endsWith('/0')) continue
      visit(emitter)
    }
  }

  const isLit = (record,night) => {
    const light = getRecordLight(record)
    if (!light) return false
    return isLightOn(light,night)
  }

  return {update,edit,isLit,getLight:getRecordLight,getFireAnchors,forEachOutdoorLight,getStats:() => ({...stats})}
}
