import * as T from 'three/webgpu'
import {windowGlow} from './lighting/display.js'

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
  fire:{label:'Fire',range:8,power:16,flicker:.28},
  glow:{label:'Glow',range:13,power:9,flicker:0}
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

export const getRecordLight = record => {
  if (record.light) return record.light
  const isLamp = looksLikeLamp(record.asset)
  if (!isLamp) return null
  return {kind:'lamp',color:warmWhite,intensity:1,schedule:'night'}
}

const isLightOn = (light,night) => {
  if (light.schedule === 'always') return true
  if (light.schedule === 'off') return false
  return night > nightThreshold
}

// The glow sits near the top of the object, where a bulb or
// shade is. Taken from the object's own size, not guessed.
const findAnchor = object => {
  const box = new T.Box3().setFromObject(object)
  const center = box.getCenter(new T.Vector3())
  const height = box.max.y-box.min.y
  const anchorHeight = box.min.y+height*.86
  return new T.Vector3(center.x,anchorHeight,center.z)
}

// A light inside a wall makes a hot circle on its face. If the
// anchor sits within wallGap of a wall box, slide it out along
// the shortest way. Walls count as plain boxes here.
const wallGap = .3

const pushOutOfBox = (point,box) => {
  const padded = box.clone().expandByScalar(wallGap)
  const isInside = padded.containsPoint(point)
  if (!isInside) return
  const exits = [
    {axis:'x',value:padded.min.x,distance:point.x-padded.min.x},
    {axis:'x',value:padded.max.x,distance:padded.max.x-point.x},
    {axis:'z',value:padded.min.z,distance:point.z-padded.min.z},
    {axis:'z',value:padded.max.z,distance:padded.max.z-point.z}
  ]
  exits.sort((first,second) => first.distance-second.distance)
  const best = exits[0]
  point[best.axis] = best.value
}

const pushOutOfWalls = (point,blockers) => {
  for (const part of blockers) {
    if (!part.userData.isWall) continue
    const box = new T.Box3().setFromObject(part)
    pushOutOfBox(point,box)
  }
}

const getTransformKey = object => [
  object.position.x.toFixed(2),object.position.y.toFixed(2),object.position.z.toFixed(2),
  object.rotation.y.toFixed(2),object.scale.x.toFixed(2)
].join(',')

export const createLights = world => {
  const poolSize = world.settings.lightPool ?? 4
  const slots = []
  const emitters = new Map()
  let frameCount = 0
  let clock = 0
  let windowGoal = 0

  const createSlot = () => {
    const light = new T.PointLight(warmWhite,0,lightRange,lightDecay)
    light.castShadow = false
    world.scene.add(light)
    return {light,emitterId:null,level:0,color:new T.Color(warmWhite),kind:null,seed:Math.random()*10}
  }

  for (const index of Array.from({length:poolSize}).keys()) slots.push(createSlot())

  const getAnchor = object => {
    const key = getTransformKey(object)
    const isFresh = object.userData.lightKey === key
    if (isFresh) return object.userData.lightAnchor
    object.updateMatrixWorld(true)
    const anchor = findAnchor(object)
    pushOutOfWalls(anchor,world.getBlockers?.() ?? [])
    object.userData.lightAnchor = anchor
    object.userData.lightKey = key
    return object.userData.lightAnchor
  }

  const collectEmitters = night => {
    emitters.clear()
    const playerCell = world.locate?.(world.avatar.position)
    const playerOwner = playerCell?.owner

    for (const object of world.objects.values()) {
      const record = object.userData.record
      if (!record) continue
      const light = getRecordLight(record)
      if (!light) continue
      const isOn = isLightOn(light,night)
      if (!isOn) continue
      const anchor = getAnchor(object)
      const cell = world.locate?.(anchor)
      const owner = cell?.owner
      const isIndoor = owner !== undefined
      const share = isIndoor && owner !== playerOwner ? outsideShare : 1
      emitters.set(record.uid,{id:record.uid,light,anchor,isIndoor,share})
    }
  }

  const getImportance = emitter => {
    const distance = emitter.anchor.distanceTo(world.camera.position)
    return emitter.light.intensity/(1+distance*distance*.01)
  }

  // Lamps that already hold a light keep it, unless a clearly
  // more important lamp is waiting. This stops flicker between
  // lamps that score almost the same.
  const assignSlots = () => {
    const ranked = [...emitters.values()].sort((first,second) => getImportance(second)-getImportance(first))
    const winners = ranked.slice(0,poolSize)
    const winnerIds = new Set(winners.map(emitter => emitter.id))

    for (const slot of slots) {
      const isLost = slot.emitterId !== null && !winnerIds.has(slot.emitterId)
      if (isLost) slot.emitterId = null
    }

    const heldIds = new Set(slots.map(slot => slot.emitterId))

    for (const emitter of winners) {
      const isHeld = heldIds.has(emitter.id)
      if (isHeld) continue
      const freeSlot = slots.find(slot => slot.emitterId === null && slot.level < .05)
      const fallbackSlot = slots.find(slot => slot.emitterId === null)
      const slot = freeSlot ?? fallbackSlot
      if (!slot) continue
      slot.emitterId = emitter.id
      slot.light.position.copy(emitter.anchor)
      heldIds.add(emitter.id)
    }
  }

  const fadeSlot = (slot,dt) => {
    const emitter = emitters.get(slot.emitterId)
    const target = emitter ? emitter.share : 0
    const step = Math.min(1,dt*fadeSpeed)
    slot.level += (target-slot.level)*step
    const isDark = slot.level < .01
    if (isDark) slot.level = 0
    if (emitter) {
      const kind = lightKinds[emitter.light.kind] ?? lightKinds.lamp
      slot.light.position.copy(emitter.anchor)
      slot.color.set(emitter.light.color)
      slot.light.color.copy(slot.color)
      slot.light.distance = kind.range
      slot.kind = kind
      slot.light.userData.power = kind.power*emitter.light.intensity
    }
    const kind = slot.kind ?? lightKinds.lamp
    const power = slot.light.userData.power ?? basePower
    const wobble = Math.sin(clock*13+slot.seed)*.5+Math.sin(clock*7.3+slot.seed*2)*.5
    const flicker = 1+kind.flicker*wobble
    slot.light.intensity = power*slot.level*flicker
  }

  const update = (dt,night) => {
    frameCount += 1
    clock += dt
    const isRefreshFrame = frameCount%refreshEveryFrames === 1
    if (isRefreshFrame) {
      collectEmitters(night)
      assignSlots()
      const hasIndoorLamp = [...emitters.values()].some(emitter => emitter.isIndoor)
      windowGoal = night > nightThreshold && hasIndoorLamp ? 1 : 0
    }
    windowGlow.value += (windowGoal-windowGlow.value)*Math.min(1,dt*2)
    for (const slot of slots) fadeSlot(slot,dt)
  }

  // Changes one record's light and saves it. Returns the new light.
  const edit = (record,change) => {
    const current = getRecordLight(record) ?? {kind:'lamp',color:warmWhite,intensity:1,schedule:'off'}
    record.light = {...current,...change}
    frameCount = 0
    return record.light
  }

  return {update,edit,getLight:getRecordLight}
}
