import * as T from 'three/webgpu'
import {getInteractions,getDoorInteractions,applyLightOption} from './interactions.js'
import {createInteractUi} from './interact-ui.js'

const objectReach = 1.8
const doorReach = 2.8
const showRange = 6.5
const scanRadius = 10
const scanInterval = .12
const maxMarkers = 6
const arriveMargin = .5
const walkTimeLimit = 8
const stallLimit = .7
const markerLift = .35

const getEdgeDistance = (box,feet) => {
  const gapX = Math.max(box.min.x-feet.x,0,feet.x-box.max.x)
  const gapZ = Math.max(box.min.z-feet.z,0,feet.z-box.max.z)
  return Math.hypot(gapX,gapZ)
}

const createRing = scene => {
  const geometry = new T.RingGeometry(.94,1,64)
  const material = new T.MeshBasicMaterial({
    color:'#ffffff',transparent:true,opacity:0,depthWrite:false,
    toneMapped:false,fog:false
  })
  const ring = new T.Mesh(geometry,material)
  ring.rotation.x = -Math.PI/2
  ring.renderOrder = 6
  ring.visible = false
  scene.add(ring)
  return ring
}

// Everything about using the world: what is nearby, which thing is
// in focus, the markers and cards over them, tap-to-walk, and
// carrying out an action. The game supplies the actions that touch
// the player (sitting, the wardrobe).
export const createInteraction = game => {
  const ring = createRing(game.scene)
  const projected = new T.Vector3()
  let targets = []
  let focusKey = null
  let pinnedKey = null
  let walk = null
  let scanTimer = 0
  let ringShare = 0
  let ringGoal = null
  let clock = 0

  const getContext = () => ({lights:game.lights,night:game.getNight()})

  const describeRecord = record => {
    const object = game.objects.get(record.uid)
    if (!object?.visible) return null
    const options = getInteractions(record,getContext())
    if (options.length === 0) return null
    const box = new T.Box3().setFromObject(object)
    const feet = game.avatar.position
    const isOtherFloor = Math.abs(box.min.y-feet.y) > 2.2
    if (isOtherFloor) return null
    const center = box.getCenter(new T.Vector3())
    const size = box.getSize(new T.Vector3())
    return {
      key:record.uid,kind:'object',record,options,
      name:record.asset.name,reach:objectReach,
      center,top:box.max.y,radius:Math.max(size.x,size.z)/2+.3,
      distance:getEdgeDistance(box,feet),box
    }
  }

  const describeDoor = entry => {
    const feet = game.avatar.position
    const isOtherFloor = Math.abs(entry.info.y-feet.y) > 1.8
    if (isOtherFloor) return null
    const isGarage = entry.port.kind === 'garage'
    const center = new T.Vector3(entry.x,entry.info.y,entry.z)
    return {
      key:`door:${entry.port.id}`,kind:'door',entry,
      options:getDoorInteractions(entry),
      name:isGarage ? 'Garage door' : 'Door',reach:doorReach,
      center,top:entry.info.y+2.3,radius:1.1,
      distance:Math.hypot(entry.x-feet.x,entry.z-feet.z),box:null
    }
  }

  const perform = (target,option) => {
    pinnedKey = null
    navigator.vibrate?.(8)
    scanTimer = 0
    if (option.id === 'wardrobe') return game.actions.openWardrobe()
    if (option.id === 'sit') return game.actions.startSeat(target.record,'sit')
    if (option.id === 'lie') return game.actions.startSeat(target.record,'lie')
    if (option.id === 'door') return game.getHouses().toggleDoor(target.entry)
    applyLightOption(target.record,option.id,game.lights)
    game.save()
  }

  const chooseFocus = () => {
    const pinned = targets.find(target => target.key === pinnedKey)
    const isPinnedValid = pinned && pinned.distance <= pinned.reach+.3
    if (isPinnedValid) return pinned.key
    pinnedKey = null
    const inReach = targets.filter(target => target.distance <= target.reach)
    const nearest = inReach[0] ?? null
    const current = inReach.find(target => target.key === focusKey)
    const isCurrentClose = current && nearest && current.distance <= nearest.distance+.6
    if (isCurrentClose) return current.key
    return nearest?.key ?? null
  }

  const scan = () => {
    const feet = game.avatar.position
    const found = []
    for (const record of game.getRecords()) {
      const dx = record.x-feet.x
      const dz = record.z-feet.z
      const isNear = dx*dx+dz*dz <= scanRadius*scanRadius
      if (!isNear) continue
      const target = describeRecord(record)
      if (target && target.distance <= showRange) found.push(target)
    }
    for (const entry of game.getHouses().getDoors()) {
      const target = describeDoor(entry)
      if (target && target.distance <= showRange) found.push(target)
    }
    found.sort((first,second) => first.distance-second.distance)
    targets = found.slice(0,maxMarkers)
    focusKey = chooseFocus()
  }

  const getState = target => {
    if (target.key === focusKey) return 'focus'
    const isNear = target.distance <= target.reach
    return isNear ? 'near' : 'far'
  }

  const toScreen = target => {
    projected.set(target.center.x,target.top+markerLift,target.center.z)
    projected.project(game.camera)
    const isBehind = projected.z > 1
    const x = (projected.x*.5+.5)*innerWidth
    const y = (-projected.y*.5+.5)*innerHeight
    const margin = 36
    const isOffscreen = x < margin || x > innerWidth-margin || y < margin+40 || y > innerHeight-margin
    if (isBehind || isOffscreen) return null
    return {x,y}
  }

  const buildItems = () => {
    const items = []
    targets.forEach((target,index) => {
      const screen = toScreen(target)
      if (!screen) return
      items.push({
        key:target.key,name:target.name,options:target.options,
        x:screen.x,y:screen.y,state:getState(target),
        order:target.key === focusKey ? 100 : 50-index
      })
    })
    return items
  }

  const findTarget = key => targets.find(target => target.key === key) ?? null

  const updateRing = dt => {
    const focus = findTarget(focusKey)
    const goal = walk?.target ?? focus
    const reduces = matchMedia('(prefers-reduced-motion: reduce)').matches
    const pulse = reduces ? 0 : Math.sin(clock*3.2)*.12
    const wanted = goal ? .55+pulse : 0
    const ease = 1-Math.exp(-dt*12)
    ringShare += (wanted-ringShare)*ease
    ring.material.opacity = ringShare
    ring.visible = ringShare > .01
    if (goal) ringGoal = goal
    if (!ringGoal) return
    ring.position.set(ringGoal.center.x,(ringGoal.box?.min.y ?? ringGoal.center.y)+.04,ringGoal.center.z)
    ring.scale.set(ringGoal.radius,ringGoal.radius,1)
  }

  const hide = () => {
    ui.hide()
    ring.visible = false
    targets = []
    focusKey = null
    pinnedKey = null
    ringShare = 0
  }

  const update = dt => {
    clock += dt
    const isActive = game.isEnabled()
    if (!isActive) return hide()
    scanTimer -= dt
    if (scanTimer <= 0) {
      scanTimer = scanInterval
      scan()
    }
    ui.render(buildItems())
    updateRing(dt)
  }

  const activate = target => {
    const isInReach = target.distance <= target.reach
    const hasOneAction = target.options.length === 1
    if (!isInReach) return startWalk(target)
    if (hasOneAction) return perform(target,target.options[0])
    pinnedKey = target.key
    focusKey = target.key
  }

  const startWalk = target => {
    walk = {target,elapsed:0,stall:0,last:target.distance}
    pinnedKey = null
  }

  const cancelWalk = () => { walk = null }

  const refreshTarget = target => {
    const fresh = target.kind === 'door' ? describeDoor(target.entry) : describeRecord(target.record)
    return fresh
  }

  // Steering for tap-to-walk. Returns a stick-like direction, or
  // null when there is nowhere to go.
  const getWalkInput = dt => {
    if (!walk) return null
    const target = refreshTarget(walk.target)
    if (!target) {
      walk = null
      return null
    }
    walk.target = target
    const arrivesAt = Math.max(.4,target.reach-arriveMargin)
    if (target.distance <= arrivesAt) {
      walk = null
      activate(target)
      return null
    }
    walk.elapsed += dt
    const progress = walk.last-target.distance
    const isSlow = progress < dt*.5
    walk.stall = isSlow ? walk.stall+dt : 0
    walk.last = target.distance
    const isStuck = walk.stall > stallLimit || walk.elapsed > walkTimeLimit
    if (isStuck) {
      walk = null
      game.toast('Can’t get there from here')
      return null
    }
    const feet = game.avatar.position
    const worldAngle = Math.atan2(target.center.x-feet.x,target.center.z-feet.z)
    const stickAngle = worldAngle-game.getYaw()
    return {x:Math.sin(stickAngle),z:Math.cos(stickAngle)}
  }

  const pickDoorHit = event => {
    const pointer = new T.Vector2(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2)
    const raycaster = new T.Raycaster()
    raycaster.setFromCamera(pointer,game.camera)
    return game.getHouses().pickDoor(raycaster)
  }

  // A tap on the world. Walks to far things and uses near ones.
  const tap = event => {
    const objectHit = game.pickObjectHit(event)
    const doorHit = pickDoorHit(event)
    const objectDistance = objectHit?.distance ?? Infinity
    const doorDistance = doorHit?.distance ?? Infinity
    const isDoorCloser = doorDistance < objectDistance
    const record = objectHit?.record
    const recordTarget = record ? describeRecord(record) : null
    const target = isDoorCloser ? describeDoor(doorHit.entry) : recordTarget
    if (!target) return
    activate(target)
  }

  const activateKey = key => {
    const known = findTarget(key)
    if (known) activate(known)
  }

  const pickOption = (key,option) => {
    const target = findTarget(key)
    if (target) perform(target,option)
  }

  const performPrimary = () => {
    const focus = findTarget(focusKey)
    const isReady = focus && focus.distance <= focus.reach
    if (!isReady) return false
    perform(focus,focus.options[0])
    return true
  }

  const ui = createInteractUi({onActivate:activateKey,onPick:pickOption})

  return {update,tap,performPrimary,getWalkInput,cancelWalk,hide}
}
