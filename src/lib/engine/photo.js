import * as T from 'three/webgpu'
import {weatherPresets} from './weather.js'

const storageKey = 'elsewhere-camera-bookmarks-v1'
const filters = {natural:'Natural',warm:'Warm',cool:'Cool',mono:'Monochrome'}
const cssFilters = {natural:'none',warm:'sepia(.18) saturate(1.12)',cool:'hue-rotate(9deg) saturate(.9)',mono:'grayscale(1)'}

const readBookmarks = () => {
  try {
    const items = JSON.parse(localStorage.getItem(storageKey))
    return Array.isArray(items) ? items.filter(item => item.name && Array.isArray(item.offset) && Array.isArray(item.target)) : []
  } catch (error) {
    console.warn('Camera bookmarks unavailable',error)
    return []
  }
}

const add = (parent,tag,text) => {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  parent.append(node)
  return node
}

const button = (parent,label,action) => {
  const control = add(parent,'button',label)
  control.type = 'button'
  control.onclick = action
  return control
}

const slider = (panel,label,min,max,step,value,update) => {
  const row = add(panel,'label',label)
  const input = add(row,'input')
  input.type = 'range'
  Object.assign(input,{min,max,step,value})
  input.oninput = () => update(Number(input.value))
  return input
}

const select = (panel,label,items,update) => {
  const row = add(panel,'label',label)
  const control = add(row,'select')
  control.setAttribute('aria-label',label)
  for (const [id,title] of Object.entries(items)) {
    const option = add(control,'option',title)
    option.value = id
  }
  control.onchange = () => update(control.value)
  return control
}

export const createPhotoMode = options => {
  const camera = options.camera
  const surface = options.renderer.domElement
  const panel = add(document.body,'section')
  panel.className = 'photo-panel glass'
  panel.hidden = true
  panel.setAttribute('aria-label','Photo controls')
  const guides = add(document.body,'div')
  guides.className = 'photo-guides'
  guides.hidden = true
  const target = new T.Vector3()
  const offset = new T.Spherical()
  const delta = new T.Vector3()
  let original = null
  let gesture = null
  let shot = false
  let bookmarks = readBookmarks()
  const values = {exposure:1,focus:0,hour:12,weather:'current',filter:'natural'}

  const adjust = () => {
    options.setEffects({exposure:values.exposure,focus:values.focus})
    surface.style.filter = cssFilters[values.filter]
  }

  const exit = () => {
    if (!original) return
    camera.fov = original.fov
    camera.zoom = original.zoom
    camera.position.copy(original.position)
    camera.quaternion.copy(original.rotation)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    surface.style.filter = original.filter
    options.sky.setPreviewTime(null)
    options.weather.setPreview(null)
    options.setEffects(null)
    original = null
    gesture = null
    shot = false
    panel.hidden = true
    guides.hidden = true
    document.body.classList.remove('in-photo')
  }

  const actions = add(panel,'div')
  actions.className = 'photo-actions'
  button(actions,'Exit photo',exit)
  button(actions,'Take photo',() => { shot = true })
  button(actions,'Grid',() => { guides.hidden = !guides.hidden })
  const controls = add(panel,'details')
  add(controls,'summary','Camera settings')
  const fov = slider(controls,'Field of view',20,80,1,43,value => {
    camera.fov = value
    camera.updateProjectionMatrix()
  })
  const distance = slider(controls,'Orbit distance',1.5,180,.5,20,value => { offset.radius = value })
  const exposure = slider(controls,'Exposure',.45,1.8,.01,1,value => {
    values.exposure = value
    adjust()
  })
  const focus = options.canFocus ? slider(controls,'Focus distance',0,75,.5,0,value => {
    values.focus = value
    adjust()
  }) : null
  const clock = slider(controls,'Time',0,24,.05,12,value => {
    values.hour = value
    options.sky.setPreviewTime(value)
  })
  const weatherLabels = {current:'Current',...Object.fromEntries(Object.entries(weatherPresets).map(([id,item]) => [id,item.label]))}
  const conditions = select(controls,'Weather',weatherLabels,value => {
    values.weather = value
    options.weather.setPreview(value === 'current' ? null : value)
  })
  const filter = select(controls,'Filter',filters,value => {
    values.filter = value
    adjust()
  })
  button(controls,'Apply time and weather',() => {
    options.sky.setTime(values.hour)
    if (values.weather !== 'current') options.weather.setMode(values.weather)
  })

  const status = add(controls,'output')
  const list = select(controls,'Bookmarks',{},name => {
    const marker = bookmarks.find(item => item.name === name)
    if (!marker) return
    target.fromArray(marker.target)
    offset.setFromVector3(delta.fromArray(marker.offset))
    camera.fov = marker.fov
    fov.value = marker.fov
    camera.updateProjectionMatrix()
    values.hour = marker.hour
    clock.value = marker.hour
    options.sky.setPreviewTime(marker.hour)
    distance.value = offset.radius
    values.exposure = marker.exposure ?? 1
    values.focus = marker.focus ?? 0
    values.weather = marker.weather ?? 'current'
    values.filter = marker.filter ?? 'natural'
    exposure.value = values.exposure
    if (focus) focus.value = values.focus
    conditions.value = values.weather
    filter.value = values.filter
    options.weather.setPreview(values.weather === 'current' ? null : values.weather)
    adjust()
  })
  const refresh = () => {
    list.replaceChildren()
    add(list,'option','Choose…').value = ''
    for (const item of bookmarks) add(list,'option',item.name).value = item.name
  }
  refresh()

  const name = add(controls,'input')
  name.maxLength = 45
  name.placeholder = 'Bookmark name'
  name.setAttribute('aria-label','Bookmark name')
  button(controls,'Save bookmark',() => {
    const title = name.value.trim()
    if (!title) {
      status.textContent = 'Enter a bookmark name'
      return
    }
    delta.setFromSpherical(offset)
    const marker = {name:title,target:target.toArray(),offset:delta.toArray(),fov:camera.fov,...values}
    bookmarks = [...bookmarks.filter(item => item.name !== title),marker].slice(-30)
    try {
      localStorage.setItem(storageKey,JSON.stringify(bookmarks))
      refresh()
      list.value = title
      status.textContent = 'Saved'
    } catch (error) {
      console.warn(error)
      status.textContent = 'Could not save bookmark'
    }
  })

  const open = point => {
    if (original) return
    original = {fov:camera.fov,zoom:camera.zoom,position:camera.position.clone(),rotation:camera.quaternion.clone(),filter:surface.style.filter}
    target.copy(point)
    offset.setFromVector3(delta.copy(camera.position).sub(target))
    values.hour = options.sky.getTime()
    values.focus = 0
    values.exposure = 1
    values.weather = 'current'
    values.filter = 'natural'
    fov.value = camera.fov
    distance.value = offset.radius
    exposure.value = 1
    if (focus) focus.value = 0
    clock.value = values.hour
    conditions.value = 'current'
    filter.value = 'natural'
    options.sky.setPreviewTime(values.hour)
    adjust()
    document.body.classList.add('in-photo')
    panel.hidden = false
  }

  const update = () => {
    if (!original) return
    offset.makeSafe()
    camera.position.copy(target).add(delta.setFromSpherical(offset))
    camera.lookAt(target)
    camera.updateMatrixWorld()
  }

  const saveShot = () => {
    if (!shot) return
    shot = false
    const image = document.createElement('canvas')
    image.width = surface.width
    image.height = surface.height
    const context = image.getContext('2d')
    context.filter = cssFilters[values.filter]
    context.drawImage(surface,0,0)
    image.toBlob(blob => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'elsewhere-photo.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url),1000)
    },'image/png')
  }

  surface.addEventListener('pointerdown',event => {
    if (!original) return
    event.stopImmediatePropagation()
    gesture = {x:event.clientX,y:event.clientY,id:event.pointerId}
    surface.setPointerCapture(event.pointerId)
  },true)
  surface.addEventListener('pointermove',event => {
    if (!original || gesture?.id !== event.pointerId) return
    event.stopImmediatePropagation()
    offset.theta -= (event.clientX-gesture.x)*.007
    offset.phi -= (event.clientY-gesture.y)*.007
    gesture.x = event.clientX
    gesture.y = event.clientY
  },true)
  surface.addEventListener('wheel',event => {
    if (!original) return
    event.preventDefault()
    const goal = offset.radius*Math.exp(event.deltaY*.0012)
    offset.radius = T.MathUtils.clamp(goal,1.5,180)
    distance.value = offset.radius
  },{passive:false})
  addEventListener('keydown',event => {
    if (!original || event.key !== 'Escape') return
    exit()
  })

  return {open,update,saveShot,isOpen:() => Boolean(original)}
}
