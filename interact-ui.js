const icons = {
  'light-on':'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>',
  'light-off':'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/><path d="m4 4 16 16"/>',
  'sit':'<path d="M7 3v10h10M7 13v8M17 13v8M7 8h5"/>',
  'lie':'<path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/>',
  'door-open':'<path d="M5 21V4l9 2v13l-9 2ZM14 8h4v13M3 21h18"/>',
  'door-close':'<path d="M6 21V4h12v17M4 21h16"/><circle cx="15" cy="12.5" r=".8"/>',
  'hanger':'<path d="M12 7.5a2.2 2.2 0 1 1 2.2 2.2c-1.2.3-2.2 1-2.2 2.3v.5l8.2 5.6a1 1 0 0 1-.6 1.8H4.4a1 1 0 0 1-.6-1.8L12 12.5"/>'
}

const hasTouch = navigator.maxTouchPoints > 0

const createElement = (tag,className,text) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text) element.textContent = text
  return element
}

const createIcon = name => {
  const wrapper = createElement('span','interact-icon')
  wrapper.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] ?? ''}</svg>`
  return wrapper
}

const getSignature = options => options.map(option => `${option.id}:${option.label}`).join('|')

const buildAction = (option,isPrimary,onPick) => {
  const button = createElement('button','interact-action')
  button.classList.toggle('isPrimary',isPrimary)
  button.dataset.option = option.id
  const label = createElement('span','interact-label',option.label)
  button.append(createIcon(option.icon),label)
  const showsKey = isPrimary && !hasTouch
  if (showsKey) button.append(createElement('kbd','interact-key','E'))
  button.onclick = event => {
    event.stopPropagation()
    onPick(option)
  }
  return button
}

const buildAnchor = (item,handlers) => {
  const root = createElement('div','interact-anchor')
  const marker = createElement('button','interact-marker')
  marker.setAttribute('aria-label',item.name)
  marker.onclick = event => {
    event.stopPropagation()
    handlers.onActivate(item.key)
  }
  const card = createElement('div','interact-card')
  const caption = createElement('div','interact-caption',item.name)
  const actions = createElement('div','interact-actions')
  card.append(caption,actions)
  root.append(marker,card)
  return {root,marker,card,actions,signature:'',x:-1e4,y:-1e4,state:''}
}

const refreshActions = (entry,item,handlers) => {
  const signature = getSignature(item.options)
  if (signature === entry.signature) return
  entry.signature = signature
  entry.marker.replaceChildren(createIcon(item.options[0].icon))
  entry.actions.replaceChildren()
  item.options.forEach((option,index) => {
    const onPick = picked => handlers.onPick(item.key,picked)
    entry.actions.append(buildAction(option,index === 0,onPick))
  })
}

const placeAnchor = (entry,item) => {
  const hasMoved = Math.abs(entry.x-item.x) > .4 || Math.abs(entry.y-item.y) > .4
  if (!hasMoved) return
  entry.x = item.x
  entry.y = item.y
  entry.root.style.transform = `translate3d(${item.x.toFixed(1)}px,${item.y.toFixed(1)}px,0)`
}

// Floating markers for things that can be used. Only the focused
// one opens into a card with its actions.
export const createInteractUi = handlers => {
  const layer = createElement('div','interact-layer')
  document.body.append(layer)
  const entries = new Map()

  const removeMissing = visibleKeys => {
    for (const [key,entry] of entries) {
      if (visibleKeys.has(key)) continue
      entry.root.remove()
      entries.delete(key)
    }
  }

  const render = items => {
    const visibleKeys = new Set(items.map(item => item.key))
    removeMissing(visibleKeys)
    for (const item of items) {
      let entry = entries.get(item.key)
      if (!entry) {
        entry = buildAnchor(item,handlers)
        entries.set(item.key,entry)
        layer.append(entry.root)
      }
      refreshActions(entry,item,handlers)
      placeAnchor(entry,item)
      if (entry.state !== item.state) {
        entry.state = item.state
        entry.root.classList.toggle('isFar',item.state === 'far')
        entry.root.classList.toggle('isNear',item.state === 'near')
        entry.root.classList.toggle('isFocused',item.state === 'focus')
      }
      entry.root.style.zIndex = String(item.order)
    }
  }

  const hide = () => render([])

  return {render,hide}
}
