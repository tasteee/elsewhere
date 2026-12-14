const icons = {
  'light-on':'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>',
  'light-off':'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/><path d="m4 4 16 16"/>',
  'sit':'<path d="M7 3v10h10M7 13v8M17 13v8M7 8h5"/>',
  'lie':'<path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/>',
  'door-open':'<path d="M5 21V4l9 2v13l-9 2ZM14 8h4v13M3 21h18"/>',
  'door-close':'<path d="M6 21V4h12v17M4 21h16"/><circle cx="15" cy="12.5" r=".8"/>'
}

const radius = 118

const createIcon = name => {
  const wrapper = document.createElement('span')
  wrapper.className = 'wheel-icon'
  wrapper.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] ?? ''}</svg>`
  return wrapper
}

const getAngle = (index,count) => {
  const isPair = count === 2
  const start = isPair ? Math.PI : -Math.PI/2
  return start+index*Math.PI*2/count
}

// A ring of choices around the item that was tapped.
export const createWheel = () => {
  const root = document.createElement('div')
  root.className = 'wheel'
  root.hidden = true
  root.setAttribute('role','dialog')

  const hub = document.createElement('div')
  hub.className = 'wheel-hub'
  const title = document.createElement('div')
  title.className = 'wheel-title'
  root.append(hub,title)
  document.body.append(root)

  let isOpen = false

  const buildHub = (image,initial,iconName) => {
    hub.replaceChildren()
    if (iconName) return hub.append(createIcon(iconName))
    const fallback = document.createElement('b')
    fallback.textContent = initial
    if (!image) return hub.append(fallback)
    const picture = document.createElement('img')
    picture.draggable = false
    picture.src = image
    picture.alt = ''
    picture.onerror = () => picture.replaceWith(fallback)
    hub.append(picture)
  }

  const buildOption = (option,index,count,onPick) => {
    const angle = getAngle(index,count)
    const button = document.createElement('button')
    button.className = 'wheel-option'
    button.dataset.option = option.id
    button.style.setProperty('--x',`${Math.cos(angle)*radius}px`)
    button.style.setProperty('--y',`${Math.sin(angle)*radius}px`)
    button.style.setProperty('--delay',`${index*40}ms`)
    const label = document.createElement('span')
    label.className = 'wheel-label'
    label.textContent = option.label
    button.append(createIcon(option.icon),label)
    button.onclick = event => {
      event.stopPropagation()
      close()
      onPick(option)
    }
    return button
  }

  const close = () => {
    if (!isOpen) return
    isOpen = false
    root.hidden = true
    removeEventListener('keydown',handleKey)
  }

  function handleKey(event) {
    const isEscape = event.key === 'Escape'
    if (isEscape) close()
  }

  const open = (details) => {
    close()
    isOpen = true
    buildHub(details.image,details.initial,details.hubIcon)
    title.textContent = details.title
    for (const old of root.querySelectorAll('.wheel-option')) old.remove()
    details.options.forEach((option,index) => {
      root.append(buildOption(option,index,details.options.length,details.onPick))
    })
    root.hidden = false
    addEventListener('keydown',handleKey)
  }

  root.onclick = close
  return {open,close,isOpen:() => isOpen}
}
