/**
 * Behavior shared by every horizontal strip (see DESIGN.md, "Horizontal rails"):
 * edge fades only where more content is hidden, click-and-drag with a short
 * coast for mouse users, and the wheel scrolling sideways. Touch scrolling
 * stays native.
 *
 * Works on a scrolling element, a z-scroll-area (its viewport scrolls),
 * or a z-tabs bar (its shadow tablist scrolls, with arrow buttons hidden).
 */

const fadeWidth = 16
const dragThreshold = 5
const velocityWindowMs = 50
const frameMs = 1000 / 60
const decayPerFrame = 0.92
const stopSpeed = 0.2

const shadowScrollers: Record<string, string> = {
  'z-scroll-area': '[part~="viewport"]',
  'z-tabs': '[part~="header"]'
}

export const rail = (node: HTMLElement) => {
  let scroller = node
  let maskTarget = node
  let injectedStyle: HTMLStyleElement | null = null
  let press: { id: number; x: number; y: number; scroll: number; isDragging: boolean } | null = null
  let samples: { x: number; time: number }[] = []
  let coast = 0
  let resizeObserver: ResizeObserver | null = null
  let mutationObserver: MutationObserver | null = null
  let isDestroyed = false

  const limit = () => scroller.scrollWidth - scroller.clientWidth

  // Cursor and selection styles hang off this attribute (styles/hud.css).
  const mark = (state: string) => {
    if (state) node.dataset.rail = state
    else delete node.dataset.rail
  }

  const paint = () => {
    const hasLeft = scroller.scrollLeft > 1
    const hasRight = scroller.scrollLeft < limit() - 1
    const left = hasLeft ? `transparent, black ${fadeWidth}px` : 'black, black'
    const right = hasRight ? `black calc(100% - ${fadeWidth}px), transparent` : 'black, black'
    const mask = hasLeft || hasRight ? `linear-gradient(to right, ${left}, ${right})` : ''
    if (maskTarget.style.maskImage !== mask) maskTarget.style.maskImage = mask
    mark(press?.isDragging ? 'dragging' : limit() > 1 ? 'scrollable' : '')
  }

  const stopCoast = () => {
    cancelAnimationFrame(coast)
    coast = 0
    scroller.style.scrollSnapType = ''
  }

  const startCoast = (speed: number) => {
    let last = performance.now()
    let position = scroller.scrollLeft
    scroller.style.scrollSnapType = 'none'
    const step = (now: number) => {
      const frames = Math.min(3, (now - last) / frameMs)
      last = now
      position = Math.max(0, Math.min(limit(), position + speed * frames))
      scroller.scrollLeft = position
      speed *= decayPerFrame ** frames
      const isAtEnd = position <= 0 || position >= limit()
      if (Math.abs(speed) < stopSpeed || isAtEnd) stopCoast()
      else coast = requestAnimationFrame(step)
    }
    coast = requestAnimationFrame(step)
  }

  // A drag release must not also click whatever is under the pointer.
  const swallowClick = () => {
    const swallow = (event: Event) => {
      event.stopPropagation()
      event.preventDefault()
    }
    window.addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }))
  }

  const handleDown = (event: PointerEvent) => {
    stopCoast()
    if (event.pointerType !== 'mouse' || event.button !== 0 || limit() <= 1) return
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, scroll: scroller.scrollLeft, isDragging: false }
    samples = [{ x: event.clientX, time: event.timeStamp }]
  }

  const handleMove = (event: PointerEvent) => {
    if (press?.id !== event.pointerId) return
    const dx = event.clientX - press.x
    const dy = event.clientY - press.y
    if (!press.isDragging) {
      // Mostly vertical movement belongs to the item, such as lifting a catalog card.
      if (Math.abs(dy) > dragThreshold && Math.abs(dy) >= Math.abs(dx)) press = null
      else if (Math.abs(dx) > dragThreshold) {
        press.isDragging = true
        scroller.setPointerCapture(event.pointerId)
        // Snap points would fight a 1:1 drag.
        scroller.style.scrollSnapType = 'none'
        mark('dragging')
      }
      if (!press?.isDragging) return
    }
    event.preventDefault()
    scroller.scrollLeft = press.scroll - dx
    samples.push({ x: event.clientX, time: event.timeStamp })
    samples = samples.filter(sample => event.timeStamp - sample.time <= velocityWindowMs)
  }

  const handleEnd = (event: PointerEvent) => {
    if (press?.id !== event.pointerId) return
    const wasDragging = press.isDragging
    press = null
    paint()
    if (!wasDragging) return
    scroller.style.scrollSnapType = ''
    if (event.type !== 'pointerup') return
    swallowClick()
    const oldest = samples.find(sample => event.timeStamp - sample.time <= velocityWindowMs)
    if (!oldest) return
    const elapsed = Math.max(frameMs, event.timeStamp - oldest.time)
    const speed = ((oldest.x - event.clientX) / elapsed) * frameMs
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!isStill && Math.abs(speed) >= stopSpeed) startCoast(speed)
  }

  const handleWheel = (event: WheelEvent) => {
    stopCoast()
    if (event.ctrlKey || limit() <= 1) return
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
    const canMove = event.deltaY > 0 ? scroller.scrollLeft < limit() - 1 : scroller.scrollLeft > 1
    // At either end, let a vertically scrolling panel around the rail take over.
    if (!canMove && hasVerticalParent()) return
    // Keep the wheel from also zooming the camera behind the panel.
    event.preventDefault()
    event.stopPropagation()
    scroller.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 24 : 1)
  }

  // Walks through shadow roots: a z-scroll-area scrolls inside its own.
  const parentOf = (element: Element): Element | null =>
    element.assignedSlot ?? element.parentElement ?? (element.getRootNode() as ShadowRoot).host ?? null

  const hasVerticalParent = () => {
    for (let parent = parentOf(node); parent; parent = parentOf(parent)) {
      const isScrollable = /auto|scroll/.test(getComputedStyle(parent).overflowY)
      if (isScrollable && parent.scrollHeight > parent.clientHeight + 1) return true
    }
    return false
  }

  const preventGhost = (event: Event) => event.preventDefault()

  const attach = async () => {
    const partSelector = shadowScrollers[node.localName]
    if (partSelector) {
      await customElements.whenDefined(node.localName)
      for (let tries = 0; tries < 20 && !node.shadowRoot?.querySelector(partSelector); tries += 1) {
        await new Promise(requestAnimationFrame)
      }
      scroller = node.shadowRoot?.querySelector<HTMLElement>(partSelector) ?? node
      if (node.localName === 'z-tabs' && node.shadowRoot) {
        maskTarget = scroller
        injectedStyle = document.createElement('style')
        injectedStyle.dataset.rail = ''
        injectedStyle.textContent = '.scroll-btn{display:none!important}.list{touch-action:pan-x;overscroll-behavior:contain}'
        node.shadowRoot.append(injectedStyle)
      }
    }
    if (isDestroyed) {
      injectedStyle?.remove()
      return
    }
    scroller.addEventListener('scroll', paint, { passive: true })
    node.addEventListener('pointerdown', handleDown)
    node.addEventListener('pointermove', handleMove)
    node.addEventListener('pointerup', handleEnd)
    node.addEventListener('pointercancel', handleEnd)
    node.addEventListener('wheel', handleWheel, { passive: false })
    node.addEventListener('dragstart', preventGhost)
    window.addEventListener('pointerup', handleEnd)
    resizeObserver = new ResizeObserver(paint)
    resizeObserver.observe(scroller)
    const observeChildren = () => {
      for (const child of node.children) resizeObserver?.observe(child)
      if (scroller !== node) {
        for (const child of scroller.children) resizeObserver?.observe(child)
      }
    }
    observeChildren()
    mutationObserver = new MutationObserver(() => {
      observeChildren()
      paint()
    })
    mutationObserver.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] })
    if (scroller !== node) {
      mutationObserver.observe(scroller, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] })
    }
    paint()
  }

  attach()

  return {
    destroy() {
      isDestroyed = true
      stopCoast()
      resizeObserver?.disconnect()
      mutationObserver?.disconnect()
      injectedStyle?.remove()
      maskTarget.style.maskImage = ''
      scroller.removeEventListener('scroll', paint)
      node.removeEventListener('pointerdown', handleDown)
      node.removeEventListener('pointermove', handleMove)
      node.removeEventListener('pointerup', handleEnd)
      node.removeEventListener('pointercancel', handleEnd)
      node.removeEventListener('wheel', handleWheel)
      node.removeEventListener('dragstart', preventGhost)
      window.removeEventListener('pointerup', handleEnd)
    }
  }
}
