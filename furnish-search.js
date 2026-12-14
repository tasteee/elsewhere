import './zest/elements/z-input.js'

const get = id => document.getElementById(id)

export const createFurnishSearch = () => {
  const viewport = get('furnishViewport')
  const panel = get('panel')
  const row = get('catalogSearch')
  const toggle = get('searchToggle')
  const input = get('search')
  const done = get('searchDone')
  const facets = get('facets')
  const filter = get('filters')
  const visual = window.visualViewport
  let restingHeight = visual?.height ?? innerHeight
  let isKeyboardOpen = false

  const updateViewport = () => {
    const height = visual?.height ?? innerHeight
    const hasFocus = document.activeElement === input
    const isSearching = !row.hidden && !panel.hidden && !panel.classList.contains('isSelected')
    const tracksKeyboard = isSearching && (hasFocus || isKeyboardOpen)
    const keyboardDrop = restingHeight-height
    const isZoomed = (visual?.scale ?? 1) > 1.05
    isKeyboardOpen = tracksKeyboard && !isZoomed && keyboardDrop > 120
    if (!hasFocus && !isKeyboardOpen) restingHeight = height

    panel.classList.toggle('isKeyboardOpen',isKeyboardOpen)
    if (!isKeyboardOpen) {
      viewport.removeAttribute('style')
      return
    }
    viewport.style.top = (visual?.offsetTop ?? 0)+'px'
    viewport.style.left = (visual?.offsetLeft ?? 0)+'px'
    viewport.style.height = height+'px'
    viewport.style.width = (visual?.width ?? innerWidth)+'px'
  }

  const close = (restoreFocus = false) => {
    if (row.hidden) return
    input.blur()
    row.hidden = true
    facets.hidden = true
    filter.setAttribute('aria-expanded','false')
    toggle.hidden = false
    toggle.setAttribute('aria-expanded','false')
    updateViewport()
    if (restoreFocus) toggle.focus({preventScroll:true})
  }

  const open = () => {
    if (!row.hidden) return
    restingHeight = visual?.height ?? innerHeight
    row.hidden = false
    toggle.hidden = true
    toggle.setAttribute('aria-expanded','true')
    input.focus({preventScroll:true})
    updateViewport()
  }

  toggle.onclick = open
  done.onclick = () => close(true)
  row.addEventListener('keydown',event => {
    const isDismiss = event.key === 'Escape' || event.key === 'Enter'
    if (!isDismiss) return
    event.preventDefault()
    event.stopPropagation()
    close(true)
  })
  row.addEventListener('focusin',updateViewport)
  visual?.addEventListener('resize',updateViewport)
  visual?.addEventListener('scroll',updateViewport)
  if (!visual) addEventListener('resize',updateViewport)

  return {close}
}
