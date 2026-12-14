import * as T from 'three/webgpu'
import {getLocalBox} from './motion.js'
import {getInteractableSpec,getDoorSpec,lieFromSeat} from './interactions.js'
import {createInteractUi} from './interact-ui.js'
import {createFocusResolver} from './focusResolver.js'
import {attachRimHighlight} from './fresnelRim.js'

const scanInterval = .05
const noActions = []
const seatedActions = [lieFromSeat]
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

const createSound = () => {
  let audio = null

  const unlock = () => {
    const Audio = window.AudioContext ?? window.webkitAudioContext
    if (!Audio) return
    audio ??= new Audio()
    if (audio.state === 'suspended') audio.resume().catch(() => {})
  }

  const play = id => {
    if (audio?.state !== 'running') return
    const isFocus = id === 'focus'
    const isFabric = id === 'sit' || id === 'lie'
    const duration = isFabric ? .11 : .045
    const gain = audio.createGain()
    const tone = audio.createOscillator()
    const filter = audio.createBiquadFilter()
    const now = audio.currentTime
    filter.type = isFocus ? 'highpass' : 'lowpass'
    filter.frequency.value = isFocus ? 650 : isFabric ? 260 : 2200
    tone.type = isFabric ? 'sine' : 'triangle'
    tone.frequency.setValueAtTime(isFabric ? 142 : isFocus ? 950 : 510,now)
    tone.frequency.exponentialRampToValueAtTime(isFabric ? 56 : 210,now+duration)
    gain.gain.setValueAtTime(isFocus ? .019 : .065,now)
    gain.gain.exponentialRampToValueAtTime(.001,now+duration)
    tone.connect(filter).connect(gain).connect(audio.destination)
    tone.start(now)
    tone.stop(now+duration)
  }

  window.addEventListener('pointerdown',unlock,{once:true})
  window.addEventListener('keydown',unlock,{once:true})
  return play
}

export const createInteraction = game => {
  const resolver = createFocusResolver()
  const registry = new Map()
  const decor = new WeakMap()
  const candidates = []
  const propsWithRims = new Set()
  const forward = new T.Vector3()
  const anchor = new T.Vector3()
  const feetLocal = new T.Vector3()
  const approach = new T.Vector3()
  const eye = new T.Vector3()
  const nearbyAnchor = new T.Vector3()
  const projected = new T.Vector3()
  const tapPoint = new T.Vector3()
  const tapRay = new T.Raycaster()
  const pointer = new T.Vector2()
  const walkInput = {x:0,z:0}
  const sound = createSound()
  const frame = {
    avatarPosition:game.avatar.position,avatarForward:forward,camera:game.camera,
    candidates,isBlocked:(from,to) => game.getHouses().isLightBlocked(from,to,true),
    nowMs:0,forcedTargetId:null
  }
  let result = null
  let active = null
  let forced = null
  let walking = null
  let elapsed = 0
  let scanTimer = 0
  let generation = 0
  let rippleAge = Infinity

  const setLight = (record,schedule) => {
    game.lights.edit(record,{schedule})
    game.save()
  }

  const register = (root,spec,record,door,box) => {
    const anchorOffset = new T.Vector3()
    if (box) {
      box.getCenter(anchorOffset)
      anchorOffset.y = T.MathUtils.lerp(box.min.y,box.max.y,.6)
    }
    if (door) {
      anchorOffset.set(door.x,door.info.y+1.25,door.z)
      root.worldToLocal(anchorOffset)
    }
    const target = {
      root,id:spec.id,spec,record,door,box,anchorOffset,
      interactRadius:spec.interactRadius,distance:Infinity,
      options:[],isEnabled:false,generation,
      hasLight:spec.actions.some(action => action.id === 'light-on'),
      context:{
        isLit:false,isOpen:false,
        startSeat:stance => game.actions.startSeat(record,stance,spec.seatCount,box,spec.actions.some(action => action.id === 'lie')),
        openWardrobe:game.actions.openWardrobe,
        toggleDoor:() => game.getHouses().toggleDoor(door),
        setLight:schedule => setLight(record,schedule)
      }
    }
    const rimOptions = door ? {pulseAmplitude:0} : undefined
    target.rim = attachRimHighlight(root,rimOptions)
    const otherLeaf = door?.leaves[1]
    if (otherLeaf) target.otherRim = attachRimHighlight(otherLeaf,rimOptions)
    registry.set(spec.id,target)
    return target
  }

  const getRecordTarget = record => {
    const existing = registry.get(record.uid)
    const needsLightUpdate = record.light?.kind && record.light.kind !== existing?.lightKind
    const root = game.objects.get(record.uid)
    if (existing && !needsLightUpdate && existing.root === root) return existing
    if (!root) return null
    const isKnownDecor = decor.has(root) && decor.get(root) === record.light
    if (isKnownDecor) return null
    const light = game.lights.getLight(record)
    const spec = getInteractableSpec(record,light)
    if (!spec) {
      decor.set(root,record.light)
      return null
    }
    const box = getLocalBox(root)
    if (box.isEmpty()) return null
    existing?.rim.disposeRim()
    propsWithRims.delete(existing)
    const target = register(root,spec,record,null,box)
    target.lightKind = light?.kind
    return target
  }

  const getDoorTarget = entry => {
    const id = 'door:'+entry.port.id
    const existing = registry.get(id)
    if (existing?.door === entry) return existing
    existing?.rim?.disposeRim()
    existing?.otherRim?.disposeRim()
    propsWithRims.delete(existing)
    return register(entry.mesh,getDoorSpec(entry),null,entry,null)
  }

  const getAnchor = (target,output) => {
    const door = target.door
    if (door) return output.set(door.x,door.info.y+1.25,door.z)
    return target.root.localToWorld(output.copy(target.anchorOffset))
  }

  // Use the closest edge of the oriented footprint for reach.
  const measure = target => {
    const feet = game.avatar.position
    const door = target.door
    if (door) {
      approach.set(door.x,door.info.y,door.z)
      const isSameFloor = Math.abs(feet.y-door.info.y) < 1.25
      return isSameFloor ? Math.hypot(feet.x-door.x,feet.z-door.z) : Infinity
    }
    const box = target.box
    target.root.worldToLocal(feetLocal.copy(feet))
    box.clampPoint(feetLocal,approach)
    approach.y = box.min.y
    target.root.localToWorld(approach)
    const isSameFloor = Math.abs(feet.y-approach.y) < 1.25
    return isSameFloor ? Math.hypot(feet.x-approach.x,feet.z-approach.z) : Infinity
  }

  const refreshOptions = target => {
    target.distance = measure(target)
    const context = target.context
    context.isOpen = target.door?.open ?? false
    const isLit = target.hasLight && game.lights.isLit(target.record,game.getNight())
    context.isLit = Boolean(isLit)
    target.options.length = 0
    for (const action of target.spec.actions) {
      const isAvailable = action.isAvailable(context)
      if (isAvailable) target.options.push(action)
    }
  }

  const registerCandidate = target => {
    if (!target) return
    target.generation = generation
    target.isEnabled = target.root.visible && !target.root.userData.suppressed
    if (!target.isEnabled) return
    refreshOptions(target)
    if (target.door) {
      getAnchor(target,anchor)
      target.root.worldToLocal(target.anchorOffset.copy(anchor))
    }
    candidates.push(target)
  }

  const scan = () => {
    generation += 1
    candidates.length = 0
    const feet = game.avatar.position
    for (const record of game.getRecords()) {
      const dx = feet.x-record.x
      const dz = feet.z-record.z
      const isPotentiallyNear = dx*dx+dz*dz < 144
      const target = getRecordTarget(record)
      if (!target) continue
      target.generation = generation
      if (isPotentiallyNear) registerCandidate(target)
    }
    for (const door of game.getHouses().getDoors()) registerCandidate(getDoorTarget(door))
    for (const [id,target] of registry) {
      if (target.generation === generation) continue
      target.rim?.disposeRim()
      target.otherRim?.disposeRim()
      propsWithRims.delete(target)
      registry.delete(id)
    }
    const yaw = game.avatar.rotation.y
    forward.set(Math.sin(yaw),0,Math.cos(yaw))
    frame.nowMs = elapsed*1000
    frame.forcedTargetId = forced
    result = resolver.resolveFocus(frame)
  }

  const canReach = target => {
    const distance = measure(target)
    if (distance > target.interactRadius) return false
    eye.copy(game.avatar.position)
    eye.y += 1.1
    getAnchor(target,anchor)
    return !frame.isBlocked(eye,anchor)
  }

  const perform = (target,option) => {
    navigator.vibrate?.(8)
    sound(option.id)
    scanTimer = 0
    option.execute(target.context)
  }

  const activate = target => {
    refreshOptions(target)
    const canUse = target.options.length && canReach(target)
    if (!canUse) return false
    forced = target.id
    scanTimer = 0
    const hasImmediateAction = target.options.length === 1 && target.options[0].canTriggerFromRange
    if (hasImmediateAction) perform(target,target.options[0])
    return true
  }

  const cancelWalk = () => {
    walking = null
    forced = null
  }

  const getWalkInput = dt => {
    if (!walking) return null
    if (!game.isEnabled()) {
      cancelWalk()
      return null
    }
    const target = walking.target
    const hasObject = target.record ? game.objects.has(target.id) : game.getHouses().getDoors().includes(target.door)
    if (!hasObject) {
      cancelWalk()
      return null
    }
    const didArrive = activate(target)
    if (didArrive) {
      walking = null
      return null
    }
    const distance = measure(target)
    const feet = game.avatar.position
    const dx = approach.x-feet.x
    const dz = approach.z-feet.z
    const progress = walking.last-distance
    const isSlow = progress < dt*.25
    walking.stall = isSlow ? walking.stall+dt : 0
    walking.last = distance
    walking.age += dt
    const isStuck = walking.stall > .7 || walking.age > 8
    if (isStuck) {
      cancelWalk()
      game.toast('Can’t get there from here')
      return null
    }
    const angle = Math.atan2(dx,dz)-game.getYaw()
    const speed = Math.min(.65,Math.max(.2,(distance-target.interactRadius)*.5))
    walkInput.x = Math.sin(angle)*speed
    walkInput.z = Math.cos(angle)*speed
    return walkInput
  }

  const project = point => {
    projected.copy(point).project(game.camera)
    const isVisible = Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1 && Math.abs(projected.z) <= 1
    projected.x = (projected.x*.5+.5)*innerWidth
    projected.y = (.5-projected.y*.5)*innerHeight
    return isVisible
  }

  const tap = event => {
    if (!game.isEnabled() || game.getSeat()) return
    const objectHit = game.pickObjectHit(event)
    pointer.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2)
    tapRay.setFromCamera(pointer,game.camera)
    const doorHit = game.getHouses().pickDoor(tapRay)
    const isDoor = (doorHit?.distance ?? Infinity) < (objectHit?.distance ?? Infinity)
    const target = isDoor ? getDoorTarget(doorHit.entry) : objectHit && getRecordTarget(objectHit.record)
    if (!target) return
    cancelWalk()
    if (!reducedMotion.matches) {
      const hit = isDoor ? doorHit : objectHit
      tapPoint.copy(hit.point)
      rippleAge = 0
    }
    const used = activate(target)
    if (used) return true
    walking = {target,last:measure(target),age:0,stall:0}
    return true
  }

  const pickOption = (id,actionId) => {
    if (!game.isEnabled()) return false
    const seat = game.getSeat()
    if (seat?.record.uid === id && seat.stance === 'sit' && seat.canLie && actionId === 'lie' && !seat.transition) {
      const target = registry.get(id)
      if (!target) return false
      perform(target,lieFromSeat)
      return true
    }
    if (seat || active?.id !== id || !canReach(active)) return false
    refreshOptions(active)
    const option = active.options.find(action => action.id === actionId)
    if (!option) return false
    perform(active,option)
    return true
  }

  const ui = createInteractUi(pickOption)

  const performPrimary = () => {
    const seat = game.getSeat()
    const id = seat?.record.uid ?? active?.id
    const actionId = seat ? 'lie' : active?.options[0]?.id
    if (!id || !actionId) return false
    return pickOption(id,actionId)
  }

  const acquire = target => {
    if (!reducedMotion.matches) {
      target.rim.triggerPulse()
      target.otherRim?.triggerPulse()
    }
    propsWithRims.add(target)
    sound('focus')
  }

  const clearFocus = (fadeSeconds = 0) => {
    resolver.resetFocus()
    result = null
    active = null
    for (const target of propsWithRims) {
      if (fadeSeconds > 0) {
        const isVisible = target.rim.updateRim(false,fadeSeconds)
        target.otherRim?.updateRim(false,fadeSeconds)
        if (!isVisible) propsWithRims.delete(target)
        continue
      }
      target.rim.clearRim()
      target.otherRim?.clearRim()
      propsWithRims.delete(target)
    }
    ui.showPip(0,0,false)
  }

  const hide = (fadeSeconds = 0) => {
    clearFocus(fadeSeconds)
    ui.setActions(null,noActions)
    ui.showRipple(0,0,1,false)
    rippleAge = Infinity
    cancelWalk()
    scanTimer = 0
  }

  const update = dt => {
    elapsed += dt
    if (!game.isEnabled()) {
      const fade = game.isPhoto() ? dt : 0
      hide(fade)
      game.lookAt(null,dt)
      return
    }
    const seat = game.getSeat()
    scanTimer -= dt
    if (!seat && scanTimer <= 0) {
      scanTimer = scanInterval
      scan()
    }
    const next = seat ? null : result?.activeTarget ?? null
    if (next && next !== active) acquire(next)
    active = next
    for (const target of propsWithRims) {
      const isFocused = target === active
      const isVisible = target.rim.updateRim(isFocused,dt)
      target.otherRim?.updateRim(isFocused,dt)
      if (!isVisible && !isFocused) propsWithRims.delete(target)
    }
    if (active) {
      getAnchor(active,anchor)
      game.lookAt(anchor,dt)
      const isOnScreen = project(anchor)
      const isVisible = isOnScreen && !frame.isBlocked(game.camera.position,anchor)
      const activeX = projected.x
      const activeY = projected.y
      ui.showPip(activeX,activeY,isVisible)
      let name = ''
      for (const candidate of result.nearbyCandidates) {
        const isSimilar = isVisible && candidate !== active && candidate.spec.displayName === active.spec.displayName
        if (!isSimilar) continue
        getAnchor(candidate,nearbyAnchor)
        const isOnScreen = project(nearbyAnchor)
        const isOverlapping = Math.hypot(projected.x-activeX,projected.y-activeY) < 40
        if (!isOnScreen || !isOverlapping) continue
        name = active.spec.displayName
        break
      }
      ui.setActions(active.id,active.options,name)
    }
    if (!active) {
      game.lookAt(null,dt)
      ui.showPip(0,0,false)
      const canLie = seat?.stance === 'sit' && !seat.transition && seat.canLie
      ui.setActions(seat?.record.uid,canLie ? seatedActions : noActions)
    }
    rippleAge += dt
    const isRippling = rippleAge < .15 && project(tapPoint) && !frame.isBlocked(game.camera.position,tapPoint)
    ui.showRipple(projected.x,projected.y,rippleAge/.15,isRippling)
  }

  return {update,tap,performPrimary,getWalkInput,cancelWalk,hide}
}
