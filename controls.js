export const stick = {x:0,z:0}
export const orbit = {yaw:-.78,pitch:.78}

export const bindPad = pad => {
  const thumb = pad.querySelector('span')
  let active = null

  const move = event => {
    const isActive = event.pointerId === active
    if (!isActive) return
    const rect = pad.getBoundingClientRect()
    const x = event.clientX - rect.left - rect.width/2
    const z = event.clientY - rect.top - rect.height/2
    const length = Math.hypot(x,z)
    const radius = Math.max(length,rect.width*.28)
    const isCentered = length < 5
    stick.x = isCentered ? 0 : x/radius
    stick.z = isCentered ? 0 : z/radius
    const left = stick.x*rect.width*.25
    const top = stick.z*rect.width*.25
    thumb.style.transform = `translate(${left}px,${top}px)`
  }

  const reset = () => {
    active = null
    stick.x = 0
    stick.z = 0
    thumb.style.transform = ''
  }

  pad.onpointerdown = event => {
    const isBusy = active !== null
    if (isBusy) return
    active = event.pointerId
    pad.setPointerCapture(active)
    move(event)
  }
  pad.onpointermove = move
  pad.onlostpointercapture = reset
  window.addEventListener('blur',reset)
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

export const bindOrbit = (surface, hover, tap, isEditing) => {
  let start = null
  let target = null

  const update = dt => {
    if (!target) return
    const tiltWeight = 1 - Math.exp(-dt * 21)
    const turnWeight = 1 - Math.exp(-dt * 14)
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
    if (start) return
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
    start.isDrag = true
    const pixels = getTurnPixels(start, event)
    const yaw = start.yaw-pixels*5/innerWidth
    const elevation = start.pitch+dy*2/innerHeight
    const editing = isEditing()
    const minimum = editing ? .53 : -.21
    const maximum = editing ? 1.32 : 1.51
    const pitch = Math.max(minimum,Math.min(maximum,elevation))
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
