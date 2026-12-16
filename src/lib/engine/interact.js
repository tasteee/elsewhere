import * as T from 'three/webgpu'
import { getLocalBox } from './motion.js'
import { getInteractableSpec, getDoorSpec, lieFromSeat } from './interactions.js'
import { attachRimHighlight } from './fresnelRim.js'

const scanInterval = 0.05
const gazeReach = 3.8
const noActions = []
const seatedActions = [lieFromSeat]
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const centerNdc = new T.Vector2(0, 0)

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
    const duration = isFabric ? 0.11 : 0.045
    const gain = audio.createGain()
    const tone = audio.createOscillator()
    const filter = audio.createBiquadFilter()
    const now = audio.currentTime
    filter.type = isFocus ? 'highpass' : 'lowpass'
    filter.frequency.value = isFocus ? 650 : isFabric ? 260 : 2200
    tone.type = isFabric ? 'sine' : 'triangle'
    tone.frequency.setValueAtTime(isFabric ? 142 : isFocus ? 950 : 510, now)
    tone.frequency.exponentialRampToValueAtTime(isFabric ? 56 : 210, now + duration)
    gain.gain.setValueAtTime(isFocus ? 0.019 : 0.065, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
    tone.connect(filter).connect(gain).connect(audio.destination)
    tone.start(now)
    tone.stop(now + duration)
  }

  window.addEventListener('pointerdown', unlock, { once: true })
  window.addEventListener('keydown', unlock, { once: true })
  return play
}

export const createInteraction = game => {
  const registry = new Map()
  const decor = new WeakMap()
  const propsWithRims = new Set()
  const gazeRay = new T.Raycaster()
  const hitPoint = new T.Vector3()
  const sound = createSound()
  const isBlocked = (from, to) => game.getHouses().isLightBlocked(from, to, true)

  let active = null
  let selectedIndex = 0
  let selectedStep = 0
  let scanTimer = 0
  let generation = 0

  const setLight = (record, schedule) => {
    game.lights.edit(record, { schedule })
    game.save()
  }

  const register = (root, spec, record, door, box) => {
    const target = {
      root,
      id: spec.id,
      spec,
      record,
      door,
      box,
      options: [],
      generation,
      hasLight: spec.actions.some(action => action.id === 'light-on'),
      context: {
        isLit: false,
        isOpen: false,
        startSeat: stance =>
          game.actions.startSeat(
            record,
            stance,
            spec.seatCount,
            box,
            spec.actions.some(action => action.id === 'lie')
          ),
        openWardrobe: game.actions.openWardrobe,
        toggleDoor: () => game.getHouses().toggleDoor(door),
        setLight: schedule => setLight(record, schedule)
      }
    }
    const rimOptions = door ? { pulseAmplitude: 0 } : undefined
    target.rim = attachRimHighlight(root, rimOptions)
    const otherLeaf = door?.leaves[1]
    if (otherLeaf) target.otherRim = attachRimHighlight(otherLeaf, rimOptions)
    registry.set(spec.id, target)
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
    const spec = getInteractableSpec(record, light)
    if (!spec) {
      decor.set(root, record.light)
      return null
    }
    const box = getLocalBox(root)
    if (box.isEmpty()) return null
    existing?.rim.disposeRim()
    propsWithRims.delete(existing)
    const target = register(root, spec, record, null, box)
    target.lightKind = light?.kind
    return target
  }

  const getDoorTarget = entry => {
    const id = 'door:' + entry.port.id
    const existing = registry.get(id)
    if (existing?.door === entry) return existing
    existing?.rim?.disposeRim()
    existing?.otherRim?.disposeRim()
    propsWithRims.delete(existing)
    return register(entry.mesh, getDoorSpec(entry), null, entry, null)
  }

  const refreshOptions = target => {
    const context = target.context
    context.isOpen = target.door?.open ?? false
    const isLit = target.hasLight && game.lights.isLit(target.record, game.getNight())
    context.isLit = Boolean(isLit)
    target.options.length = 0
    for (const action of target.spec.actions) {
      if (action.isAvailable(context)) target.options.push(action)
    }
  }

  const scanGaze = () => {
    generation += 1
    const eyePos = game.camera.position
    gazeRay.setFromCamera(centerNdc, game.camera)
    gazeRay.near = 0.05
    gazeRay.far = gazeReach

    const candidates = []
    for (const record of game.getRecords()) {
      const dx = eyePos.x - record.x
      const dz = eyePos.z - record.z
      const target = getRecordTarget(record)
      if (!target) continue
      target.generation = generation
      if (dx * dx + dz * dz > 64) continue
      if (!target.root.visible || target.root.userData.suppressed) continue
      const bounds = target.root.userData.pickBounds
      if (!bounds || gazeRay.ray.intersectsBox(bounds)) {
        candidates.push(target.root)
      }
    }
    for (const door of game.getHouses().getDoors()) {
      const doorTarget = getDoorTarget(door)
      if (doorTarget) doorTarget.generation = generation
    }
    for (const [id, target] of registry) {
      if (target.generation === generation) continue
      target.rim?.disposeRim()
      target.otherRim?.disposeRim()
      propsWithRims.delete(target)
      registry.delete(id)
    }

    const objectHit = candidates.length ? gazeRay.intersectObjects(candidates, true)[0] : null
    const doorHit = game.getHouses().pickDoor(gazeRay)
    const doorDist = doorHit && doorHit.distance <= gazeReach ? doorHit.distance : Infinity
    const objDist = objectHit && objectHit.distance <= gazeReach ? objectHit.distance : Infinity

    let chosen = null
    let point = null

    if (doorDist < objDist && doorHit) {
      chosen = getDoorTarget(doorHit.entry)
      point = doorHit.point
    } else if (objectHit && objDist <= gazeReach) {
      let record = null
      objectHit.object.traverseAncestors(parent => {
        if (parent.userData.record) record = parent.userData.record
      })
      if (record) {
        chosen = getRecordTarget(record)
        point = objectHit.point
      }
    }

    if (!chosen || !point) return null
    if (isBlocked(eyePos, hitPoint.copy(point))) return null
    refreshOptions(chosen)
    if (chosen.options.length === 0) return null
    return chosen
  }

  const perform = (target, option) => {
    navigator.vibrate?.(8)
    sound(option.id)
    scanTimer = 0
    option.execute(target.context)
  }

  const pickOption = (id, actionId) => {
    if (!game.isEnabled()) return false
    const seat = game.getSeat()
    if (
      seat?.record.uid === id &&
      seat.stance === 'sit' &&
      seat.canLie &&
      actionId === 'lie' &&
      !seat.transition
    ) {
      const target = registry.get(id)
      if (!target) return false
      perform(target, lieFromSeat)
      return true
    }
    if (seat || active?.id !== id) return false
    refreshOptions(active)
    const option = active.options.find(action => action.id === actionId)
    if (!option) return false
    perform(active, option)
    return true
  }

  const ui = game.createUi(pickOption)

  const syncUi = () => {
    const seat = game.getSeat()
    if (active) {
      if (selectedIndex >= active.options.length) {
        selectedIndex = 0
        selectedStep = 0
      }
      ui.setActions(active.id, active.options, active.spec.displayName, selectedIndex, selectedStep)
      return
    }
    const canLie = seat?.stance === 'sit' && !seat.transition && seat.canLie
    ui.setActions(seat?.record.uid, canLie ? seatedActions : noActions, '', 0, 0)
  }

  const cycleOption = delta => {
    if (!game.isEnabled() || game.getSeat() || !active) return false
    const count = active.options.length
    if (count <= 1) return false
    const stepDir = delta > 0 ? 1 : -1
    selectedStep += stepDir
    selectedIndex = ((selectedStep % count) + count) % count
    sound('focus')
    syncUi()
    return true
  }

  const performPrimary = () => {
    const seat = game.getSeat()
    if (seat) {
      const id = seat.record.uid
      return pickOption(id, 'lie')
    }
    if (!active || active.options.length === 0) return false
    const option = active.options[selectedIndex] ?? active.options[0]
    if (!option) return false
    return pickOption(active.id, option.id)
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
    active = null
    selectedIndex = 0
    selectedStep = 0
    for (const target of propsWithRims) {
      if (fadeSeconds > 0) {
        const isVisible = target.rim.updateRim(false, fadeSeconds)
        target.otherRim?.updateRim(false, fadeSeconds)
        if (!isVisible) propsWithRims.delete(target)
        continue
      }
      target.rim.clearRim()
      target.otherRim?.clearRim()
      propsWithRims.delete(target)
    }
    ui.showPip(0, 0, false)
  }

  const hide = (fadeSeconds = 0) => {
    clearFocus(fadeSeconds)
    ui.setActions(null, noActions, '', 0)
    ui.showRipple(0, 0, 1, false)
    scanTimer = 0
  }

  const update = dt => {
    if (!game.isEnabled()) {
      const fade = game.isPhoto() ? dt : 0
      hide(fade)
      game.lookAt(null, dt)
      return
    }
    const seat = game.getSeat()
    scanTimer -= dt
    if (!seat && scanTimer <= 0) {
      scanTimer = scanInterval
      const next = scanGaze()
      if (next !== active) {
        selectedIndex = 0
        selectedStep = 0
        if (next) acquire(next)
      }
      active = next
    } else if (seat) {
      active = null
      selectedIndex = 0
      selectedStep = 0
    }

    for (const target of propsWithRims) {
      const isFocused = target === active
      const isVisible = target.rim.updateRim(isFocused, dt)
      target.otherRim?.updateRim(isFocused, dt)
      if (!isVisible && !isFocused) propsWithRims.delete(target)
    }

    game.lookAt(null, dt)
    ui.showPip(0, 0, false)
    ui.showRipple(0, 0, 1, false)
    syncUi()
  }

  return {
    update,
    tap: () => false,
    performPrimary,
    cycleOption,
    getWalkInput: () => null,
    cancelWalk: () => {},
    hide
  }
}
