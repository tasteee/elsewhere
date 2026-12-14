const getPair = fingers => {
  const [first,second] = fingers.values()
  const x = (first.clientX+second.clientX)/2
  const y = (first.clientY+second.clientY)/2
  const dx = first.clientX-second.clientX
  const dy = first.clientY-second.clientY
  const length = Math.hypot(dx,dy)
  const span = Math.max(12,length)
  const angle = Math.atan2(dy,dx)
  return {x,y,span,angle}
}

// Capture before a wall, object or orbit can consume the touch.
export const bindPinch = options => {
  const fingers = new Map()
  let isPinching = false
  let update = null
  let frame = 0

  const flush = () => {
    frame = 0
    if (!update) return
    const pair = getPair(fingers)
    update(pair)
  }

  const reset = () => {
    if (update) options.finish()
    cancelAnimationFrame(frame)
    frame = 0
    fingers.clear()
    isPinching = false
    update = null
  }

  const begin = event => {
    const isCanvasTouch = event.target===options.canvas && event.pointerType==='touch'
    if (!isCanvasTouch) return
    fingers.set(event.pointerId,event)
    const hasPair = fingers.size===2
    if (hasPair) {
      isPinching = true
      options.cancel()
      const pair = getPair(fingers)
      update = options.start(pair)
    }
    if (!isPinching) return
    options.canvas.setPointerCapture(event.pointerId)
    event.stopImmediatePropagation()
  }

  const move = event => {
    const tracked = fingers.has(event.pointerId)
    if (!tracked) return
    fingers.set(event.pointerId,event)
    if (!isPinching) return
    event.stopImmediatePropagation()
    const shouldQueue = update && !frame
    if (shouldQueue) frame = requestAnimationFrame(flush)
  }

  const end = event => {
    const tracked = fingers.has(event.pointerId)
    if (!tracked) return
    if (isPinching) event.stopImmediatePropagation()
    const shouldFinish = frame && event.type==='pointerup'
    cancelAnimationFrame(frame)
    frame = 0
    if (shouldFinish) flush()
    if (update) options.finish()
    fingers.delete(event.pointerId)
    update = null
    const isEmpty = fingers.size===0
    if (isEmpty) reset()
  }

  window.addEventListener('pointerdown',begin,true)
  window.addEventListener('pointermove',move,true)
  window.addEventListener('pointerup',end,true)
  window.addEventListener('pointercancel',end,true)
  window.addEventListener('lostpointercapture',end,true)
  window.addEventListener('blur',reset)
}

export const wideDistance = 54

export const startFollowZoom = (start,view) => {
  const startedOnMap = view.name==='map'
  const startedWide = view.distance>=wideDistance
  const push = Math.max(24,start.span*.2)
  // Leave room for two fingertips at the end of a full pinch.
  const finalGap = Math.max(40,start.span*.25)
  const threshold = Math.max(72,start.span-finalGap)
  const initial = view.distance
  let hasSwitched = false

  return pair => {
    if (hasSwitched) return
    const change = pair.span-start.span
    if (startedOnMap) {
      const shouldReturn = change>=push
      if (!shouldReturn) return
      hasSwitched = true
      view.select('wide')
      return
    }
    if (startedWide) {
      const pull = (-change-6)/(threshold-6)
      const progress = Math.min(1,Math.max(0,pull))
      view.pull(progress)
      const stretching = progress>0
      if (stretching) {
        view.zoom(wideDistance)
        return
      }
    }
    const isSmall = Math.abs(change)<5
    const requested = isSmall ? initial : initial*start.span/pair.span
    const distance = Math.min(wideDistance,Math.max(10,requested))
    view.zoom(distance)
  }
}
