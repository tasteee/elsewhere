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

export const createInteractUi = onPick => {
  const pip = createElement('div','interact-pip')
  const ripple = createElement('div','interact-ripple')
  const cluster = createElement('div','interact-cluster')
  const caption = createElement('div','interact-caption')
  const actions = createElement('div','interact-actions')
  cluster.setAttribute('role','group')
  cluster.setAttribute('aria-label','Nearby actions')
  cluster.inert = true
  pip.hidden = true
  ripple.hidden = true
  cluster.append(caption,actions)
  document.body.append(pip,ripple,cluster)
  let signature = ''

  const setActions = (key,options,name = '') => {
    const isVisible = options.length > 0
    cluster.inert = !isVisible
    cluster.classList.toggle('isVisible',isVisible)
    if (!isVisible) {
      signature = ''
      return
    }
    const nextSignature = key+'|'+name+'|'+getSignature(options)
    if (signature === nextSignature) return
    signature = nextSignature
    caption.textContent = name
    caption.hidden = !name
    actions.replaceChildren()
    for (const option of options.slice(0,3).reverse()) {
      const isPrimary = option === options[0] && !option.requiredState
      const pick = picked => onPick(key,picked.id)
      actions.append(buildAction(option,isPrimary,pick))
    }
  }

  const place = (element,x,y,isVisible) => {
    element.hidden = !isVisible
    if (!isVisible) return
    element.style.left = x+'px'
    element.style.top = y+'px'
  }

  const showPip = (x,y,isVisible) => place(pip,x,y,isVisible)
  const showRipple = (x,y,share,isVisible) => {
    place(ripple,x,y,isVisible)
    if (!isVisible) return
    ripple.style.scale = String(.35+share*1.4)
    ripple.style.opacity = String(.7*(1-share))
  }

  return {setActions,showPip,showRipple}
}
