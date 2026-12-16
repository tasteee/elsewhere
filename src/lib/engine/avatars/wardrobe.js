import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js'
import {atan,float,fract,length,mix,positionGeometry,smoothstep,step,uniform,vec2,vec4} from 'three/tsl'
import {clothingSlots,getAccessorySlot,normalizeSlots,setLegacyLegwear,slotNames} from './outfits.js'
import {createShapePlayer} from './shapes.js'
import {getHairFront,getHairStyle,getHairStyles,loadHairManifest,matchesHairRig,resolveStudioHair} from './hair.js'

export {clothingSlots,optionalSlots,slotNames} from './outfits.js'

// A top can stay under a dress as a preference. It is not drawn there.
export const getWornSlots = slots => {
  const worn = {...slots}
  if (slots.dress) {
    worn.top = null
    worn.bottom = null
  }
  const hasHighBun = slots.hair === 'Hair_Bun'
  const hasBeret = slots.hat === 'Hat_Bat_Beret'
  const needsLowBun = hasHighBun && hasBeret
  if (needsLowBun) worn.hair = 'Hair_Low_Bun'
  return worn
}

// Underwear is part of the body, not a slot. Its pattern and two
// colors are chosen once and kept through every look.
export const underwearPatterns = ['solid','stripes','dots','gingham']
export const garmentPatterns = ['solid','stripes','plaid','dots','gingham','diagonal','knit']
export const defaultUnderwear = {pattern:'solid',color:'#f4b8cf',accent:'#ffffff'}


const catalogUrl = new URL('./avatars/v1/catalog.json',document.baseURI)
const legwearUrl = new URL('./avatars/v1/legwear/manifest.json',document.baseURI)
// Shoes, socks, tights and each leg's accessory are separate GLBs.
const legwearSlots = {feet:'feet',hosiery:'hosiery',tights:'tights',legLeft:'legLeft',legRight:'legRight'}
const bareFeetId = 'Fit_Bare_Feet'
const coverSlots = ['hosiery','tights','legLeft','legRight']
const loader = new GLTFLoader()

const skinRoles = {Skin:0,Ear:.35,Blush:.3}
const skinWarmth = new T.Color('#ff6a48')
const hairRoles = {Hair:0,HairLight:.22,HairDark:-.45}
const irisRoles = {Iris:0,IrisLight:.62}
const white = new T.Color('#ffffff')
const black = new T.Color('#000000')

// Patterns are drawn from the rest-pose position, in meters, so
// they stay put on the fabric as she moves. Each returns how much
// of the accent color shows, from 0 to 1.
const stripeRepeat = 55
const dotRepeat = 80
const dotsAround = 64
const checkRepeat = 45
const checksAround = 34
const fullTurn = Math.PI*2

const getStripeShare = () => step(.5,fract(positionGeometry.y.mul(stripeRepeat)))

const getTurn = () => atan(positionGeometry.x,positionGeometry.z).div(fullTurn)

// Dots sit on a grid that wraps around her, so every row of
// dots lands on the fabric instead of slicing through a 3D grid.
const getDotShare = () => {
  const across = fract(getTurn().mul(dotsAround)).sub(.5)
  const down = fract(positionGeometry.y.mul(dotRepeat)).sub(.5)
  const distance = length(vec2(across,down))
  return float(1).sub(smoothstep(.2,.26,distance))
}

const getGinghamShare = () => {
  const across = step(.5,fract(getTurn().mul(checksAround)))
  const down = step(.5,fract(positionGeometry.y.mul(checkRepeat)))
  return across.add(down).mul(.5)
}

const getPlaidShare = () => {
  const majorX = step(.72,fract(getTurn().mul(18)))
  const majorY = step(.72,fract(positionGeometry.y.mul(22)))
  const minorX = step(.86,fract(getTurn().mul(18).add(.42)))
  const minorY = step(.86,fract(positionGeometry.y.mul(22).add(.42)))
  return majorX.add(majorY).mul(.35).add(minorX.add(minorY).mul(.15))
}

const getDiagonalShare = () =>
  step(.5,fract(getTurn().mul(26).add(positionGeometry.y.mul(36))))

const getKnitShare = () => {
  const rib = step(.5,fract(getTurn().mul(96)))
  const stitch = step(.5,fract(positionGeometry.y.mul(88)))
  return rib.mul(.35).add(stitch.mul(.2))
}

const patternShares = {
  stripes:getStripeShare,
  dots:getDotShare,
  gingham:getGinghamShare,
  plaid:getPlaidShare,
  diagonal:getDiagonalShare,
  knit:getKnitShare
}

const physicalKeys = ['clearcoat','clearcoatRoughness','sheen','sheenRoughness','ior','specularIntensity']

// A node material, so a pattern can be drawn on the fabric. It
// keeps the finish of the material that came with the model.
const createPatternableMaterial = source => {
  const isPhysical = source.isMeshPhysicalMaterial === true
  const material = isPhysical ? new T.MeshPhysicalNodeMaterial() : new T.MeshStandardNodeMaterial()
  material.name = source.name
  material.color.copy(source.color)
  material.roughness = source.roughness
  material.metalness = source.metalness
  material.emissive.copy(source.emissive ?? black)
  material.transparent = source.transparent
  material.opacity = source.opacity
  material.alphaTest = source.alphaTest
  material.side = source.side
  if (!isPhysical) return material
  for (const key of physicalKeys) material[key] = source[key]
  material.sheenColor.copy(source.sheenColor)
  return material
}

let catalogPromise = null
const sourcePromises = new Map()

const fetchCatalog = async () => {
  const [response,legwearResponse] = await Promise.all([fetch(catalogUrl),fetch(legwearUrl),loadHairManifest()])
  if (!response.ok) throw new Error('Avatar catalog is missing')
  const catalog = await response.json()
  catalog.legwear = legwearResponse.ok ? await legwearResponse.json() : {items:{},legacyBundles:{},bootCoverHeight:{}}
  setLegacyLegwear(catalog.legwear.legacyBundles)
  for (const preset of catalog.presets) preset.slots = normalizeSlots(preset.slots)
  return catalog
}

export const loadCatalog = () => {
  if (catalogPromise) return catalogPromise
  catalogPromise = fetchCatalog()
  catalogPromise.catch(() => { catalogPromise = null })
  return catalogPromise
}

const readRig = scene => {
  let rig = null
  scene.traverse(part => {
    const isFirst = !rig && part.isSkinnedMesh
    if (isFirst) rig = part.skeleton
  })
  return rig
}

const loadSource = async preset => {
  const url = new URL(`./avatars/v1/${preset.file}`,document.baseURI).href
  const gltf = await loader.loadAsync(url)
  const rig = readRig(gltf.scene)
  const hasRig = Boolean(rig)
  if (!hasRig) throw new Error(`${preset.label} has no skeleton`)
  gltf.scene.updateMatrixWorld(true)
  return gltf.scene
}

// Every GLB is downloaded once and shared by every avatar.
export const getSource = preset => {
  let pending = sourcePromises.get(preset.id)
  if (pending) return pending
  pending = loadSource(preset)
  sourcePromises.set(preset.id,pending)
  pending.catch(() => sourcePromises.delete(preset.id))
  return pending
}

const getItemLabel = nodeName => nodeName.split('_').slice(1).join(' ')

// Standalone pieces replace the old shoe models that held socks and
// leg accessories, and fill the Socks, Tights and Leg menus.
const addLegwear = (index,legwear) => {
  for (const item of Object.values(legwear?.items ?? {})) {
    const slot = legwearSlots[item.slot]
    if (!slot) continue
    const entry = {id:item.id,label:item.label,file:item.file,node:item.node}
    const at = index[slot].findIndex(known => known.id === item.id)
    if (at >= 0) index[slot][at] = entry
    else index[slot].push(entry)
  }
  // An old id nothing replaced would point at a model that no longer holds it.
  for (const slot of ['hosiery','legLeft','legRight']) {
    index[slot] = index[slot].filter(item => item.file)
  }
}

// The first preset that owns a node is its default source.
export const buildItemIndex = catalog => {
  const index = {}
  for (const slot of slotNames) index[slot] = []
  for (const preset of catalog.presets) {
    const slots = normalizeSlots(preset.slots)
    for (const slot of slotNames) {
      const itemId = slots[slot]
      if (!itemId) continue
      const isKnown = index[slot].some(item => item.id === itemId)
      if (isKnown) continue
      index[slot].push({id:itemId,label:getItemLabel(itemId),presetId:preset.id})
    }
  }
  addLegwear(index,catalog.legwear)
  for (const style of getHairStyles()) index.hair.push({id:style.id,label:style.label})
  return index
}

const matricesMatch = (first,second) => first.elements.every((value,index) =>
  Math.abs(value-second.elements[index]) < 1e-3
)

const isSameRig = (first,second) => {
  const firstNames = first.bones.map(bone => bone.name)
  const secondNames = second.bones.map(bone => bone.name)
  const hasSameOrder = firstNames.join() === secondNames.join()
  if (!hasSameOrder) return false
  return first.boneInverses.every((matrix,index) => matricesMatch(matrix,second.boneInverses[index]))
}

const getBone = (root,names) => {
  for (const name of names) {
    const bone = root.getObjectByName(name)
    if (bone) return bone
  }
  return null
}

// Runtime names lose their dots, so look up both spellings.
const findBones = root => ({
  hips:getBone(root,['Hips']),
  spine:getBone(root,['Spine']),
  head:getBone(root,['Head']),
  neck:getBone(root,['Neck']),
  armLeft:getBone(root,['UpperArm.L','UpperArmL']),
  armRight:getBone(root,['UpperArm.R','UpperArmR']),
  thighLeft:getBone(root,['Thigh.L','ThighL']),
  thighRight:getBone(root,['Thigh.R','ThighR']),
  shinLeft:getBone(root,['Shin.L','ShinL']),
  shinRight:getBone(root,['Shin.R','ShinR'])
})

const xAxis = new T.Vector3(1,0,0)
const yAxis = new T.Vector3(0,1,0)
const zAxis = new T.Vector3(0,0,1)
const armLowering = 1.3
const swingTurn = new T.Quaternion()
const lowering = new T.Quaternion()
const kneeBend = new T.Quaternion()
const hipTurn = new T.Quaternion()
const hipRollTurn = new T.Quaternion()
const hipTwistTurn = new T.Quaternion()
const counterTurn = new T.Quaternion()
const narrowingTurn = new T.Quaternion()

// The walk swings the legs up to this stride (see index.html).
const strideReach = .45
// Feminine walk: the pelvis rolls toward the leg that carries
// the weight and twists with the forward leg, while the chest
// counters it. Each foot also steps in toward the midline.
const hipRoll = .09
const hipTwist = .14
const chestCounter = 1.2
const stepNarrowing = .07
const swingKneeLift = .4
const swayEase = .3
const hipHalfWidth = .08

const toHex = color => `#${color.getHexString()}`

// The avatar faces +Z, so its own left eye sits at positive X.
const createIrisMaterial = source => {
  const material = new T.MeshStandardNodeMaterial()
  material.name = source.name
  material.color.copy(source.color)
  material.roughness = source.roughness
  material.metalness = source.metalness
  material.emissive.copy(source.emissive ?? black)
  return material
}

export const createAvatar = (catalog,baseScene) => {
  const itemIndex = buildItemIndex(catalog)
  const root = cloneSkinned(baseScene)
  const shapePlayer = createShapePlayer(root)
  const body = root.getObjectByName('Avatar')
  const crown = body.getObjectByName('Hair_Base')
  const restRig = readRig(baseScene)
  const restBodyMatrix = baseScene.getObjectByName('Avatar').matrixWorld
  const coreNames = new Set(catalog.core)
  const skeleton = readRig(root)
  const bones = findBones(root)
  const restRotations = new Map()
  const restHipsPosition = bones.hips?.position.clone() ?? new T.Vector3()
  const slotNodes = new Map()
  let lastStride = 0
  let sway = 0
  let revision = 0
  let currentDyes = {}
  let currentPatterns = {}
  const underwearColor = uniform(new T.Color(defaultUnderwear.color))
  const underwearAccent = uniform(new T.Color(defaultUnderwear.accent))
  const irisLeft = uniform(new T.Color('#304eb1'))
  const irisRight = uniform(new T.Color('#304eb1'))
  const irisShades = new Map()

  for (const part of [...body.children]) {
    const isCore = coreNames.has(part.name)
    const isBone = part.isBone
    if (isCore || isBone) continue
    part.removeFromParent()
  }

  const foundBones = Object.values(bones).filter(Boolean)
  for (const bone of foundBones) restRotations.set(bone,bone.quaternion.clone())

  const prepareMesh = (mesh,slot,itemId) => {
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.receiveShadow = false
    const source = mesh.material
    const isUnderwear = source.name === 'Undies'
    const isIris = Object.hasOwn(irisRoles,source.name)
    const isGarment = clothingSlots.includes(slot)
    const make = isUnderwear || isGarment ? createPatternableMaterial : isIris ? createIrisMaterial : null
    mesh.material = make ? make(source) : source.clone()
    mesh.userData.role = source.name
    mesh.userData.slot = slot
    mesh.userData.item = itemId
    mesh.userData.baseColor = source.color.clone()
    if (isGarment) {
      mesh.userData.zoneBase = uniform(source.color.clone())
      mesh.userData.zoneTint = uniform(new T.Color('#ffffff'))
      mesh.userData.pattern = 'solid'
    }
  }

  const getMeshes = () => {
    const meshes = []
    root.traverse(part => {
      if (part.isSkinnedMesh) meshes.push(part)
    })
    return meshes
  }

  for (const mesh of getMeshes()) {
    const owner = mesh.parent?.name
    const isCoreGroup = coreNames.has(owner) && owner !== 'Avatar'
    const slot = coreNames.has(mesh.name) || isCoreGroup ? 'core' : 'unknown'
    prepareMesh(mesh,slot,mesh.name)
  }

  const getSlotMeshes = slot => {
    const node = slotNodes.get(slot)
    const meshes = []
    node?.traverse(part => {
      if (part.isSkinnedMesh) meshes.push(part)
    })
    return meshes
  }

  const getColorMeshes = () => {
    const meshes = getMeshes().filter(mesh => mesh.userData.slot === 'core')
    return [...meshes,...getSlotMeshes('fringe'),...getSlotMeshes('hair'),...getSlotMeshes('bareFeet')]
  }

  const paintRoles = (meshes,roles,base,toward) => {
    const color = new T.Color(base)
    for (const mesh of meshes) {
      const strength = roles[mesh.userData.role]
      const hasRole = strength !== undefined
      if (!hasRole) continue
      const isDarker = strength < 0
      const target = isDarker ? black : toward
      mesh.material.color.copy(color).lerp(target,Math.abs(strength))
    }
  }

  const setColors = (colors,key = null) => {
    const meshes = getColorMeshes()
    const shouldPaintSkin = !key || key === 'skin'
    const shouldPaintHair = !key || key === 'hair'
    const shouldPaintIris = !key || key === 'iris'
    if (shouldPaintSkin) paintRoles(meshes,skinRoles,colors.skin,skinWarmth)
    if (shouldPaintHair) paintRoles(meshes,hairRoles,colors.hair,white)
    if (shouldPaintIris) paintIris(colors)
  }

  // Each iris role keeps its own shade, so the uniforms hold the base
  // color and the material color carries the highlight amount.
  const paintIris = colors => {
    irisLeft.value.set(colors.iris)
    irisRight.value.set(colors.irisRight ?? colors.iris)
    for (const mesh of getMeshes()) {
      const lift = irisRoles[mesh.userData.role]
      if (lift === undefined || irisShades.get(mesh) === lift) continue
      mesh.material.colorNode = vec4(mix(mix(irisRight,irisLeft,step(0,positionGeometry.x)),uniform(white),lift),1)
      mesh.material.needsUpdate = true
      irisShades.set(mesh,lift)
    }
  }

  const buildPatternNode = (pattern,baseUniform = underwearColor,accentUniform = underwearAccent) => {
    const getShare = patternShares[pattern]
    if (!getShare) return null
    const fabric = mix(baseUniform,accentUniform,getShare())
    return vec4(fabric,1)
  }

  const setUnderwear = underwear => {
    underwearColor.value.set(underwear.color)
    underwearAccent.value.set(underwear.accent)
    for (const mesh of getMeshes()) {
      const role = mesh.userData.role
      const isTrim = role === 'UndiesTrim'
      if (isTrim) mesh.material.color.set(underwear.accent)
      const isFabric = role === 'Undies'
      if (!isFabric) continue
      mesh.material.color.set(underwear.color)
      const isSamePattern = mesh.userData.pattern === underwear.pattern
      if (isSamePattern) continue
      mesh.material.colorNode = buildPatternNode(underwear.pattern)
      mesh.material.needsUpdate = true
      mesh.userData.pattern = underwear.pattern
    }
  }

  const paintDyes = slot => {
    const node = slotNodes.get(slot)
    if (!node) return
    const itemId = node.name
    const itemDyes = currentDyes[slot]?.[itemId] ?? {}
    for (const mesh of getSlotMeshes(slot)) {
      const dye = itemDyes[mesh.userData.role]
      if (dye) mesh.material.color.set(dye)
      if (!dye) mesh.material.color.copy(mesh.userData.baseColor)
      if (mesh.userData.zoneBase) mesh.userData.zoneBase.value.copy(mesh.material.color)
    }
  }

  const setDyes = (dyes,editedSlot = null) => {
    currentDyes = dyes ?? {}
    if (editedSlot) {
      paintDyes(editedSlot)
      return
    }
    for (const slot of clothingSlots) paintDyes(slot)
  }

  const paintPatterns = slot => {
    const node = slotNodes.get(slot)
    if (!node) return
    const itemId = node.name
    const itemPatterns = currentPatterns[slot]?.[itemId] ?? {}
    for (const mesh of getSlotMeshes(slot)) {
      if (!mesh.userData.zoneBase || !mesh.userData.zoneTint) continue
      const entry = itemPatterns[mesh.userData.role]
      const pattern = entry?.pattern && patternShares[entry.pattern] ? entry.pattern : 'solid'
      const tint = entry?.tint ?? '#ffffff'
      mesh.userData.zoneBase.value.copy(mesh.material.color)
      mesh.userData.zoneTint.value.set(tint)
      if (mesh.userData.pattern === pattern) continue
      mesh.material.colorNode = buildPatternNode(pattern,mesh.userData.zoneBase,mesh.userData.zoneTint)
      mesh.material.needsUpdate = true
      mesh.userData.pattern = pattern
    }
  }

  const setPatterns = (patterns,editedSlot = null) => {
    currentPatterns = patterns ?? {}
    if (editedSlot) {
      paintPatterns(editedSlot)
      return
    }
    for (const slot of clothingSlots) paintPatterns(slot)
  }

  const getRoles = slot => {
    const roles = new Map()
    for (const mesh of getSlotMeshes(slot)) {
      const role = mesh.userData.role
      const isKnown = roles.has(role)
      if (isKnown) continue
      roles.set(role,{
        role,
        color:toHex(mesh.material.color),
        original:toHex(mesh.userData.baseColor),
        pattern:mesh.userData.pattern ?? 'solid',
        tint:mesh.userData.zoneTint ? toHex(mesh.userData.zoneTint.value) : '#ffffff'
      })
    }
    return [...roles.values()]
  }

  const prepareStudioHair = async (slot,item) => {
    if (!matchesHairRig(catalog)) throw new Error('Studio hair requires the Track rig')
    const donor = await getSource({...item,file:`hair/${item.file}`})
    const source = donor.getObjectByName(item.node)
    if (!source) throw new Error(`${item.id} is missing from ${item.file}`)
    const node = source.clone()
    const meshes = []
    source.traverse(part => { if (part.isSkinnedMesh) meshes.push(part) })
    const isCompatible = meshes.length > 0
      && matricesMatch(restBodyMatrix.clone().multiply(source.matrix),source.matrixWorld)
      && meshes.every(mesh => isSameRig(restRig,mesh.skeleton)
        && restRig.bones.every((bone,index) =>
          matricesMatch(bone.matrixWorld,mesh.skeleton.bones[index].matrixWorld))
        && matricesMatch(mesh.bindMatrix,new T.Matrix4())
        && ['FaceWidth','Chin'].every(key => Object.hasOwn(mesh.morphTargetDictionary ?? {},key)))
    if (!isCompatible) throw new Error(`${item.id} does not match the Track bind pose`)
    node.traverse(part => {
      if (!part.isSkinnedMesh) return
      part.bind(skeleton,part.bindMatrix)
      prepareMesh(part,slot,item.id)
    })
    node.name = item.id
    return node
  }

  const prepareItem = async (slot,itemId) => {
    const studio = slot === 'hair' ? getHairStyle(itemId) : slot === 'fringe' ? getHairFront(itemId) : null
    if (studio) return prepareStudioHair(slot,studio)
    const entry = slot === 'bareFeet'
      ? {id:bareFeetId,file:catalog.legwear?.items?.[bareFeetId]?.file}
      : itemIndex[slot].find(item => item.id === itemId)
    if (!entry) throw new Error(`Unknown ${slot} ${itemId}`)
    const preset = entry.file
      ? {id:entry.file,label:entry.id,file:entry.file}
      : catalog.presets.find(item => item.id === entry.presetId)
    const source = await getSource(preset)
    const donor = cloneSkinned(source)
    const donorRig = readRig(donor)
    const isCompatible = isSameRig(skeleton,donorRig)
    if (!isCompatible) throw new Error(`${itemId} does not match the rig`)
    const node = donor.getObjectByName(entry.node ?? itemId)
    if (!node) throw new Error(`${itemId} is missing from ${preset.file}`)
    node.removeFromParent()
    node.traverse(part => {
      if (!part.isSkinnedMesh) return
      part.bind(skeleton,part.bindMatrix)
      prepareMesh(part,slot,itemId)
    })
    return node
  }

  const removeSlot = slot => {
    const node = slotNodes.get(slot)
    if (!node) return
    node.removeFromParent()
    node.traverse(part => {
      if (!part.isSkinnedMesh) return
      part.material.dispose()
      if (part.userData.ownGeometry) part.geometry.dispose()
    })
    slotNodes.delete(slot)
  }

  // Closed boot shafts hide the leg pieces beneath them. The originals
  // stay in the source, so removing the boots brings the pieces back.
  const coverLegwear = (node,height) => {
    if (!node || (node.userData.cover ?? 0) === height) return
    node.userData.cover = height
    node.traverse(part => {
      if (!part.isSkinnedMesh || !part.geometry.index) return
      if (!part.userData.ownGeometry) {
        part.geometry = part.geometry.clone()
        part.userData.ownGeometry = true
        part.userData.fullIndex = part.geometry.index.array.slice()
      }
      const full = part.userData.fullIndex
      const y = part.geometry.attributes.position
      const kept = []
      for (let at = 0; at < full.length; at += 3) {
        const top = Math.max(y.getY(full[at]),y.getY(full[at+1]),y.getY(full[at+2]))
        if (!height || top >= height) kept.push(full[at],full[at+1],full[at+2])
      }
      part.geometry.setIndex(kept)
    })
  }

  const discardNodes = nodes => {
    for (const node of nodes.values()) {
      node.traverse(part => {
        if (part.isSkinnedMesh) part.material.dispose()
      })
    }
  }

  const getChangedSlots = slots => {
    return [...slotNames,'bareFeet'].filter(slot => {
      const wanted = slots[slot] ?? null
      const shown = slotNodes.get(slot)?.name ?? null
      return wanted !== shown
    })
  }

  // Stage every change first, then swap them together. A newer
  // request makes this one quit before anything is shown.
  const setLook = async profile => {
    const ticket = ++revision
    const worn = getWornSlots(profile.slots)
    const style = getHairStyle(worn.hair)
    const studio = style ? resolveStudioHair(catalog,worn,style) : null
    const slots = {...(studio?.slots ?? worn)}
    slots.bareFeet = slots.feet ? null : bareFeetId
    const changed = getChangedSlots(slots)
    const staged = new Map()
    try {
      for (const slot of changed) {
        const itemId = slots[slot]
        if (!itemId) continue
        staged.set(slot,await prepareItem(slot,itemId))
        if (ticket !== revision) break
      }
    } catch (error) {
      discardNodes(staged)
      if (ticket !== revision) return false
      throw error
    }
    const isStale = ticket !== revision
    if (isStale) {
      discardNodes(staged)
      return false
    }
    for (const slot of changed) {
      removeSlot(slot)
      const node = staged.get(slot)
      if (!node) continue
      body.add(node)
      slotNodes.set(slot,node)
    }
    const cover = catalog.legwear?.bootCoverHeight?.[slots.feet] ?? 0
    for (const slot of coverSlots) coverLegwear(slotNodes.get(slot),cover)
    if (crown) crown.visible = !studio?.hideCrown
    shapePlayer.setShapes(profile.shapes ?? {})
    setColors(profile.colors)
    setDyes(profile.dyes)
    setPatterns(profile.patterns ?? {})
    setUnderwear(profile.underwear ?? defaultUnderwear)
    return true
  }

  const lowerArm = (bone,side,swing) => {
    if (!bone) return
    const rest = restRotations.get(bone)
    lowering.setFromAxisAngle(zAxis,side*armLowering)
    swingTurn.setFromAxisAngle(xAxis,swing)
    bone.quaternion.copy(rest).premultiply(lowering).premultiply(swingTurn)
  }

  // Estimates where the stride is in its cycle from the last two
  // values. 1 means the left leg carries the weight, -1 the right.
  const getSwayTarget = stride => {
    const change = stride-lastStride
    lastStride = stride
    const isStill = stride === 0
    if (isStill) return 0
    const share = Math.min(1,Math.abs(stride)/strideReach)
    const reach = Math.sqrt(1-share*share)
    const direction = Math.sign(change)
    return -direction*reach
  }

  const poseHips = (legStride,currentSway) => {
    const hips = bones.hips
    if (!hips) return
    const rollAngle = hipRoll*currentSway
    const twistAngle = -hipTwist*legStride/strideReach
    hipRollTurn.setFromAxisAngle(zAxis,rollAngle)
    hipTwistTurn.setFromAxisAngle(yAxis,twistAngle)
    hipTurn.copy(hipTwistTurn).multiply(hipRollTurn)
    hips.quaternion.copy(restRotations.get(hips)).premultiply(hipTurn)
    // Dropping the pelvis keeps the weight bearing foot down.
    const drop = hipHalfWidth*Math.abs(Math.sin(rollAngle))
    hips.position.copy(restHipsPosition)
    hips.position.y -= drop
    const spine = bones.spine
    if (!spine) return
    hipRollTurn.setFromAxisAngle(zAxis,-rollAngle)
    hipTwistTurn.setFromAxisAngle(yAxis,-twistAngle*chestCounter)
    spine.quaternion.copy(restRotations.get(spine)).premultiply(hipRollTurn).premultiply(hipTwistTurn)
  }

  // Sitting and lying start from level hips with no sway.
  const resetHips = () => {
    sway = 0
    lastStride = 0
    poseHips(0,0)
  }

  const setLeg = (thigh,shin,thighAngle,kneeAngle) => {
    if (!thigh) return
    swingTurn.setFromAxisAngle(xAxis,thighAngle)
    thigh.quaternion.copy(restRotations.get(thigh)).premultiply(swingTurn)
    if (!shin) return
    kneeBend.setFromAxisAngle(xAxis,kneeAngle)
    shin.quaternion.copy(restRotations.get(shin)).multiply(kneeBend)
  }

  // Side is 1 for the left leg and -1 for the right. The swinging
  // leg steps in toward the middle and lifts its knee a little.
  const swingLeg = (thigh,shin,side,angle,tuck,currentSway) => {
    if (!thigh) return
    const swingShare = Math.min(1,Math.abs(angle)/strideReach)
    const isSwinging = -currentSway*side > 0
    const swingLift = isSwinging ? Math.abs(currentSway)*swingKneeLift : 0
    const bend = Math.max(0,angle)*.9+tuck*1.5+swingLift
    setLeg(thigh,shin,angle-tuck*1.1,bend)
    narrowingTurn.setFromAxisAngle(zAxis,-side*stepNarrowing*swingShare)
    counterTurn.copy(hipTurn).invert()
    thigh.quaternion.premultiply(narrowingTurn).premultiply(counterTurn)
  }

  // Hips and knees fold forward. Hands rest on the lap.
  const poseSitting = () => {
    resetHips()
    lowerArm(bones.armLeft,-1,.55)
    lowerArm(bones.armRight,1,.55)
    setLeg(bones.thighLeft,bones.shinLeft,-1.5,1.5)
    setLeg(bones.thighRight,bones.shinRight,-1.5,1.5)
  }

  const poseLying = () => {
    resetHips()
    lowerArm(bones.armLeft,-1,0)
    lowerArm(bones.armRight,1,0)
    setLeg(bones.thighLeft,bones.shinLeft,0,0)
    setLeg(bones.thighRight,bones.shinRight,0,0)
  }

  let stance = 'stand'
  let stanceAge = .26
  const poseBones = foundBones.filter(bone => bone !== bones.head && bone !== bones.neck)
  const poseFrom = poseBones.map(bone => bone.quaternion.clone())
  const gazeTurn = new T.Quaternion()
  const gazeAngles = new T.Euler(0,0,0,'YXZ')

  const setStance = value => {
    if (stance === value) return
    stance = value
    stanceAge = 0
    poseBones.forEach((bone,index) => poseFrom[index].copy(bone.quaternion))
  }

  const poseStanding = (stride,tuck) => {
    const spread = 1-tuck
    const legStride = stride*spread
    const swayTarget = getSwayTarget(stride)*spread
    sway += (swayTarget-sway)*swayEase
    poseHips(legStride,sway)
    lowerArm(bones.armLeft,-1,legStride*.9)
    lowerArm(bones.armRight,1,-legStride*.9)
    swingLeg(bones.thighLeft,bones.shinLeft,1,-legStride,tuck,sway)
    swingLeg(bones.thighRight,bones.shinRight,-1,legStride,tuck,sway)
  }

  const pose = (stride = 0,tuck = 0,dt = 0) => {
    shapePlayer.updateBlink(dt)
    if (stance === 'stand') poseStanding(stride,tuck)
    if (stance === 'sit') poseSitting()
    if (stance === 'lie') poseLying()
    stanceAge += dt
    const progress = Math.min(1,stanceAge/.26)
    if (progress === 1) return
    const share = progress*progress*(3-2*progress)
    poseBones.forEach((bone,index) => bone.quaternion.slerp(poseFrom[index],1-share))
  }

  const turnGazeBone = (bone,yaw,pitch) => {
    if (!bone) return
    gazeAngles.set(pitch,yaw,0,'YXZ')
    gazeTurn.setFromEuler(gazeAngles)
    bone.quaternion.copy(restRotations.get(bone)).premultiply(gazeTurn)
  }

  const setGaze = (yaw,pitch) => {
    const neckShare = bones.neck ? .35 : 0
    turnGazeBone(bones.neck,yaw*neckShare,pitch*neckShare)
    turnGazeBone(bones.head,yaw*(1-neckShare),pitch*(1-neckShare))
  }

  const setHeadwearHidden = hidden => {
    const accessory = slotNodes.get('accessory')
    const hat = slotNodes.get('hat')
    const isHeadwear = /(?:^|_)(?:Cap|Hat|Beret|Bonnet|Beanie)(?:_|$)|Pearl_Band/i.test(accessory?.name ?? '')
    if (isHeadwear) accessory.visible = !hidden
    if (hat) hat.visible = !hidden
    return Boolean(hat) || isHeadwear
  }

  const studioTilt = new T.Quaternion()
  const eyeShift = new T.Matrix4()
  let studioIrises = null

  const trackStudioEyes = yaw => {
    if (!studioIrises) {
      const irises = getMeshes().filter(mesh => Object.hasOwn(irisRoles,mesh.userData.role))
      studioIrises = irises.map(mesh => ({mesh,rest:mesh.bindMatrix.clone()}))
    }
    eyeShift.makeTranslation(yaw*.04,0,0)
    for (const iris of studioIrises) iris.mesh.bindMatrix.copy(iris.rest).multiply(eyeShift)
  }

  const poseStudio = (breath,yaw,pitch,tilt) => {
    const chest = bones.spine
    if (chest) {
      studioTilt.setFromAxisAngle(xAxis,breath*.014)
      chest.quaternion.multiply(studioTilt)
    }
    setGaze(yaw*.4,pitch)
    trackStudioEyes(yaw)
    if (!bones.head) return
    studioTilt.setFromAxisAngle(zAxis,tilt)
    bones.head.quaternion.multiply(studioTilt)
  }

  const dispose = () => {
    for (const slot of [...slotNames,'bareFeet']) removeSlot(slot)
    for (const mesh of getMeshes()) mesh.material.dispose()
  }

  pose(0,0)
  return {
    root,setLook,setColors,setDyes,setPatterns,setUnderwear,getRoles,getSlotMeshes,pose,setStance,setGaze,dispose,
    setHeadwearHidden,poseStudio,
    setShapes:shapePlayer.setShapes,blinkNow:shapePlayer.blinkNow,
    getItemIndex:() => itemIndex
  }
}
