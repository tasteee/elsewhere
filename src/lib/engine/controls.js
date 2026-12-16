export const stick = {x:0,z:0}
export const orbit = {yaw:-.78,pitch:0}

export const bindPad = (pad,surface,isEnabled,onTap) => {
  const thumb = pad.querySelector('span')
  let active = null
  let startX = 0
  let startY = 0
  let hasMoved = false

  const move = event => {
    const isActive = event.pointerId === active
    if (!isActive) return
    const width = pad.offsetWidth
    const x = event.clientX-startX
    const z = event.clientY-startY
    const length = Math.hypot(x,z)
    const radius = Math.max(length,width*.28)
    const isCentered = length < 5
    if (!isCentered) hasMoved = true
    stick.x = isCentered ? 0 : x/radius
    stick.z = isCentered ? 0 : z/radius
    const left = stick.x*width*.25
    const top = stick.z*width*.25
    thumb.style.transform = `translate(${left}px,${top}px)`
  }

  const reset = () => {
    const pointer = active
    active = null
    const hasCapture = pointer !== null && surface.hasPointerCapture(pointer)
    if (hasCapture) surface.releasePointerCapture(pointer)
    stick.x = 0
    stick.z = 0
    thumb.style.transform = ''
    pad.classList.remove('isActive')
  }

  const begin = event => {
    const isTouch = event.pointerType === 'touch'
    const isInZone = event.clientX < innerWidth/2 && event.clientY > innerHeight/2
    if (!isTouch || !isInZone || active !== null || !isEnabled()) return
    active = event.pointerId
    hasMoved = false
    startX = event.clientX
    startY = event.clientY
    pad.style.left = startX+'px'
    pad.style.top = startY+'px'
    pad.classList.add('isActive')
    surface.setPointerCapture(active)
    event.stopImmediatePropagation()
  }

  const track = event => {
    if (event.pointerId !== active) return
    move(event)
    event.stopImmediatePropagation()
  }

  const finish = event => {
    if (event.pointerId !== active) return
    const isTap = !hasMoved && event.type === 'pointerup' && isEnabled()
    reset()
    if (isTap) onTap(event)
    event.stopImmediatePropagation()
  }

  surface.addEventListener('pointerdown',begin,true)
  surface.addEventListener('pointermove',track,true)
  surface.addEventListener('pointerup',finish,true)
  surface.addEventListener('pointercancel',finish,true)
  surface.addEventListener('lostpointercapture',finish,true)
  window.addEventListener('blur',reset)
  return {reset}

}

// Only sustained motion across the tilt can start a turn.
const getSidewaysTravel = (travel, stepX, stepY) => {
  const horizontal = travel + stepX
  const verticalCost = Math.abs(stepY) * 1.35
  const remaining = Math.abs(horizontal) - verticalCost
  const distance = Math.max(0, remaining)
  const signedDistance = Math.sign(horizontal) * distance
  return signedDistance
}

const updateTiltLock = (drag, event, stepX, stepY) => {
  drag.sideways = getSidewaysTravel(drag.sideways, stepX, stepY)
  const isTurning = Math.abs(drag.sideways) > 24
  if (!isTurning) return

  // Discard the drift so unlocking never catches up to it.
  drag.isTilting = false
  drag.hasDirection = true
  drag.turnOrigin = event.clientX - drag.turn
  drag.sampleX = event.clientX
  drag.sampleY = event.clientY
}

const sampleDirection = (drag, event) => {
  const across = Math.abs(event.clientX - drag.sampleX)
  const rise = Math.abs(event.clientY - drag.sampleY)
  const hasSample = Math.hypot(across, rise) >= 16
  if (!hasSample) return

  drag.hasDirection = true
  drag.isTilting = rise > across * 1.25
  drag.sideways = 0
  drag.sampleX = event.clientX
  drag.sampleY = event.clientY
}

const getTurnPixels = (drag, event) => {
  const stepX = event.clientX - drag.lastX
  const stepY = event.clientY - drag.lastY
  drag.lastX = event.clientX
  drag.lastY = event.clientY

  if (drag.isTilting) {
    updateTiltLock(drag, event, stepX, stepY)
    return drag.turn
  }

  sampleDirection(drag, event)
  const shouldHold = !drag.hasDirection || drag.isTilting
  if (shouldHold) return drag.turn

  const requested = event.clientX - drag.turnOrigin
  const offset = requested - drag.turn
  const isSteady = Math.abs(offset) <= 3
  if (isSteady) return drag.turn

  drag.turn = requested - Math.sign(offset) * 3
  return drag.turn
}

export const bindOrbit = (surface, hover, tap, isEditing, onDrag, canOrbit) => {
  let start = null
  let target = null

  const update = dt => {
    if (!target) return
    const editing = isEditing()
    const tiltWeight = 1 - Math.exp(-dt * (editing ? 21 : 26))
    const turnWeight = 1 - Math.exp(-dt * (editing ? 14 : 26))
    const yawGap = target.yaw-orbit.yaw
    const pitchGap = target.pitch-orbit.pitch
    orbit.yaw += yawGap * turnWeight
    orbit.pitch += pitchGap * tiltWeight
    const settled = Math.abs(yawGap)+Math.abs(pitchGap)<.0001
    if (!settled) return
    Object.assign(orbit,target)
    target = null
  }

  surface.onpointerdown = event => {
    if (start || event.button !== 0 || canOrbit?.() === false) return
    target = null
    event.currentTarget.setPointerCapture(event.pointerId)

    start = {
      ...orbit,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      turnOrigin: event.clientX,
      sampleX: event.clientX,
      sampleY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      turn: 0,
      sideways: 0,
      isTilting: false,
      hasDirection: false,
      isDrag: false
    }
  }

  surface.onpointermove = event => {
    if (!start) return hover(event)
    const isOther = event.pointerId !== start.id
    if (isOther) return
    const dx = event.clientX-start.x
    const dy = event.clientY-start.y
    const isTap = !start.isDrag && Math.hypot(dx,dy)<7
    if (isTap) return
    if (!start.isDrag) onDrag?.()
    start.isDrag = true
    const editing = isEditing()
    if (editing) {
      const pixels = getTurnPixels(start, event)
      const yaw = start.yaw-pixels*5/innerWidth
      const elevation = start.pitch+dy*2/innerHeight
      const pitch = Math.max(.53,Math.min(1.32,elevation))
      target = {yaw,pitch}
      return
    }
    const sensitivity = Math.PI / Math.max(360, Math.min(innerWidth, innerHeight))
    const yaw = start.yaw - dx * sensitivity
    const pitch = Math.max(-1.35, Math.min(1.35, start.pitch - dy * sensitivity))
    target = {yaw,pitch}
  }

  surface.onpointerup = event => {
    const isActive = start?.id === event.pointerId
    if (!isActive) return
    const shouldPlace = !start.isDrag
    start = null
    if (shouldPlace) tap(event)
  }
  const cancelDrag = event => {
    const isActive = start?.id === event.pointerId
    if (isActive) start = null
  }
  surface.onpointercancel = cancelDrag
  surface.onlostpointercapture = cancelDrag
  const resetOrbit = () => {
    start = null
    target = null
  }
  window.addEventListener('blur',resetOrbit)
  return {cancel:resetOrbit,update}
}
