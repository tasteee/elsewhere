import {createGizmo} from './gizmo.js'
import {createFilters,groupColorways} from './catalog.js'
import {drawIcon} from './icons.js'
import * as T from 'three/webgpu'
import {createLightStudio} from './light-studio.js'
import {createFurnishSearch} from './furnish-search.js'
import {height,land} from './landscape.js'

const get = id => document.getElementById(id)
const turn = Math.PI/12
const clamp = T.MathUtils.clamp

const getTransform = record => {
  const {x,z,r=0,lift=0,scale=1,storey=0} = record
  return {x,z,r,lift,scale,storey}
}

export const createBuilder = game => {
  const applyTransform = (object,record) => {
    const level = game.floorAt(record.x,record.z,record.storey || 0) ?? height(record.x,record.z)
    const y = level+(record.lift || 0)
    object.position.set(record.x,y,record.z)
    object.rotation.y = record.r || 0
    object.scale.setScalar(record.scale || 1)
    object.updateMatrixWorld()
  }

  const camera = game.camera
  const objects = game.objects
  const panel = get('panel')
  const items = get('items')
  const ray = new T.Raycaster()
  const gizmo = createGizmo(game)
  const pointer = new T.Vector2()
  const placementGrid = new T.GridHelper(3,3,0xfdf6cd,0xf9fff1)
  placementGrid.material.transparent = true
  placementGrid.material.opacity = .24
  placementGrid.material.depthWrite = false
  placementGrid.visible = false
  game.scene.add(placementGrid)
  let isGridEnabled = true
  const setGridEnabled = enabled => {isGridEnabled = enabled}
  let hiddenObject = null
  let hasShownPlaceHint = false
  let current = null
  let drag = null
  let limit = 40
  let catalog = game.starter
  let colorways = new Map()
  let categoryChip = ''
  let requested = false
  let isBusy = false
  let preview = null

  const setBusy = value => {
    isBusy = value
    game.history.setBlocked(value)
  }

  const getHit = event => {
    const x = event.clientX/innerWidth*2-1
    const y = 1-event.clientY/innerHeight*2
    pointer.set(x,y)
    ray.setFromCamera(pointer,camera)
    const floors = game.floors().filter(mesh=>mesh.userData.floor===game.level())
    const floor = ray.intersectObjects(floors,false)[0]
    if (floor) return floor
    const hit = ray.intersectObject(game.ground,false)[0]
    return hit
  }

  const getSpot = (hit,grabOffset) => {
    if (!hit) return null
    const storey = game.level()
    const indoor = hit.object!==game.ground
    const snap = indoor ? 4 : 1
    const rawX = hit.point.x+(grabOffset?.x ?? 0)
    const rawZ = hit.point.z+(grabOffset?.z ?? 0)
    const x = Math.round(rawX*snap)/snap
    const z = Math.round(rawZ*snap)/snap
    const unsupported = storey && game.floorAt(x,z,storey)===undefined
    if (unsupported) return null
    const valid = land(x,z)
    if (!valid) return null
    return {x,z,storey}
  }

  const feedback = get('transformFeedback')
  const clearFeedback = () => {feedback.hidden = true}
  const showFeedback = (event,change) => {
    if (change.lift === undefined && change.scale === undefined) return
    const lift = change.lift ?? 0
    const sign = lift > 0 ? '+' : ''
    const scale = Math.round((change.scale ?? 1)*100)
    feedback.textContent = change.lift === undefined ? scale+'%' : sign+lift.toFixed(2)+' m'
    feedback.style.left = Math.min(innerWidth-55,Math.max(55,event.clientX))+'px'
    feedback.style.top = Math.max(62,event.clientY-24)+'px'
    feedback.hidden = false
  }

  const isUnavailable = () => isBusy || game.history.getIsRestoring() || game.isPaused?.()

  const buildSwatches = (container,group,active,onPick) => {
    container.replaceChildren()
    if (!group) return
    for (const finish of group.finishes) {
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('aria-label',finish.label)
      button.setAttribute('aria-pressed',String(active.id === finish.asset.id))
      button.title = finish.label
      button.style.setProperty('--swatch',finish.color)
      button.onclick = () => onPick(finish.asset)
      container.append(button)
    }
  }

  const showSelection = record => {
    clearFeedback()
    current = record
    const isSelected = Boolean(record)
    panel.classList.toggle('isSelected',isSelected)
    if (isSelected) searchDock.close()
    lightStudio.select(record)
    const object = record ? objects.get(record.uid) : null
    gizmo.show(object)
    if (!record) return
    const group = colorways.get(record.asset.id)
    get('objectName').textContent = group?.name ?? record.asset.name
    const canReset = Boolean(record.lift) || (record.scale ?? 1) !== 1
    get('resetItem').hidden = !canReset
    const pick = asset => changeAsset(record,asset)
    buildSwatches(get('selectionSwatches'),group,record.asset,pick)
    gizmo.update()
  }

  const update = () => {
    const isShowing = !game.isPaused?.() && !panel.hidden && Boolean(current) && !drag?.started
    gizmo.setVisible(isShowing && !lightStudio.isEditingOrigin())
    placementGrid.visible = Boolean(drag?.spot) && isGridEnabled && !game.isPaused?.()
    lightStudio.update()
    if (!isShowing || drag) return
    gizmo.update()
  }

  const selectIfVisible = record => {
    if (panel.hidden) return
    const isCurrentFloor = !record || (record.storey ?? 0) === game.level()
    if (isCurrentFloor) showSelection(record)
  }

  const remember = (undo,redo) => {
    game.history.record({undo,redo})
    game.save()
  }

  const restoreLight = (record,light) => {
    if (light) record.light = structuredClone(light)
    if (!light) delete record.light
    if (record === current) lightStudio.sync()
    game.save()
  }

  const rememberLight = (record,before) => {
    const after = record.light
    const hasChanged = JSON.stringify(before) !== JSON.stringify(after)
    if (!hasChanged) return
    remember(() => restoreLight(record,before),() => restoreLight(record,after))
  }

  const lightStudio = createLightStudio({
    lights:game.lights,camera,objects,isUnavailable,remember:rememberLight,previewNight:game.previewNight
  })

  const restoreTransform = (record,change) => {
    const object = objects.get(record.uid)
    if (!object) return
    Object.assign(record,change)
    delete object.userData.pickBounds
    applyTransform(object,record)
    selectIfVisible(record)
    game.save()
  }

  const edit = change => {
    if (!current || isUnavailable()) return
    const record = current
    const before = getTransform(record)
    const after = {...before,...change}
    restoreTransform(record,after)
    remember(() => restoreTransform(record,before),() => restoreTransform(record,after))
  }

  const rotate = direction => {
    if (!current) return
    const r = (current.r || 0)+direction*turn
    edit({r})
  }

  const detach = record => {
    const object = objects.get(record.uid)
    if (!object) return
    game.scenery.remove(object)
    objects.delete(record.uid)
    game.removeRecord(record)
    if (current === record) showSelection(null)
    game.save()
  }

  const attach = async record => {
    try {
      await game.add(record)
      game.appendRecord(record)
      selectIfVisible(record)
      game.save()
    } catch (error) {
      game.toast('Could not restore model')
      throw error
    }
  }

  const rememberPlacement = record => remember(() => detach(record),() => attach(record))

  const remove = () => {
    if (!current || isUnavailable()) return
    const record = current
    detach(record)
    remember(() => attach(record),() => detach(record))
  }

  const replaceAsset = async (record,asset) => {
    const old = objects.get(record.uid)
    const before = record.asset
    record.asset = asset
    try {
      await game.add(record)
    } catch (error) {
      record.asset = before
      throw error
    }
    if (old) game.scenery.remove(old)
    selectIfVisible(record)
    game.save()
  }

  const changeAsset = async (record,asset) => {
    if (isUnavailable() || asset.id === record.asset.id) return
    const before = record.asset
    setBusy(true)
    try {
      await replaceAsset(record,asset)
      remember(() => replaceAsset(record,before),() => replaceAsset(record,asset))
    } catch (error) {
      console.warn(error)
      game.toast('Could not load this color')
    } finally {
      setBusy(false)
    }
  }

  const place = async (asset,spot) => {
    if (isUnavailable()) return
    const uid = game.uid()
    const record = {uid,asset,...spot,lift:0,r:0,expanded:true,highlands:true}
    setBusy(true)
    try {
      await game.add(record)
      game.appendRecord(record)
      rememberPlacement(record)
      const visible = !panel.hidden
      if (visible) showSelection(record)
    } catch (error) {
      console.warn(error)
      showSelection(null)
      game.toast('This model could not load')
    } finally {
      setBusy(false)
    }
  }

  const getObjectHit = hit => {
    const candidates = []
    for (const object of objects.values()) {
      if (!object.visible) continue
      const box = object.userData.pickBounds
      const intersects = !box || ray.ray.intersectsBox(box)
      if (intersects) candidates.push(object)
    }
    const result = ray.intersectObjects(candidates,true)[0]
    const hidden = !result || result.distance > (hit?.distance ?? Infinity)+.1
    if (hidden) return null
    let object = result.object
    let record = null
    object.traverseAncestors(parent => {
      const owner = parent.userData.record
      if (owner) record = owner
    })
    if (!record) return null
    return {record,distance:result.distance,point:result.point}
  }

  const getObject = hit => {
    const found = getObjectHit(hit)
    return found?.record ?? null
  }

  // The record under a tap and how far along the ray it was.
  const pickObjectHit = event => {
    const ground = getHit(event)
    return getObjectHit(ground)
  }

  const pickObject = event => {
    const ground = getHit(event)
    const record = getObject(ground)
    return record
  }

  const tap = event => {
    if (isUnavailable()) return
    const record = pickObject(event)
    if (panel.hidden && record) return game.inspect(record)
    if (panel.hidden) return
    if (!lightStudio.isEditingOrigin()) showSelection(record)
  }

  const dropAtCenter = asset => {
    const x = innerWidth/2
    const y = Math.min(innerHeight/2,panel.getBoundingClientRect().top-12)
    const hit = getHit({clientX:x,clientY:y})
    const spot = getSpot(hit)
    if (!spot) return game.toast('Move the camera over dry ground or a floor')
    place(asset,spot)
  }

  const clearPreview = () => {
    if (preview) game.scene.remove(preview)
    preview = null
    placementGrid.visible = false
    if (hiddenObject) {
      hiddenObject.visible = true
      game.refreshShadows()
    }
    hiddenObject = null
    gizmo.show(null)
    document.body.classList.remove('placing')
  }

  const loadPreview = async session => {
    try {
      const model = await game.getModel(session.asset)
      const stale = session !== drag
      if (stale) return
      model.traverse(part => {
        if (!part.isMesh) return
        part.castShadow = false
        part.renderOrder = 12
      })
      preview = model
      preview.visible = false
      game.scene.add(preview)
      if (session.spot) {
        applyTransform(preview,session.spot)
        preview.visible = true
      }
    } catch (error) {
      console.warn('Preview unavailable',error)
    }
  }

  const startDrag = (event,asset,record) => {
    if (drag || isUnavailable()) return
    const button = event.currentTarget
    button.setPointerCapture(event.pointerId)
    const boundary = panel.getBoundingClientRect().top
    drag = {asset,record,button,boundary,id:event.pointerId,x:event.clientX,y:event.clientY,started:false}
  }

  const updateDrag = event => {
    const active = drag?.id === event.pointerId
    if (!active) return
    const dx = event.clientX-drag.x
    const dy = event.clientY-drag.y
    const delta = Math.hypot(dx,dy)
    const isBrowsing = !drag.record && event.clientY >= drag.boundary && Math.abs(dx) > Math.abs(dy)
    if (isBrowsing && delta > 7) drag.browsed = true
    const small = !drag.started && (delta < 7 || isBrowsing)
    if (small) return
    if (!drag.started) {
      drag.started = true
      document.body.classList.add('placing')
      if (drag.record) {
        hiddenObject = objects.get(drag.record.uid)
        hiddenObject.visible = false
        game.refreshShadows()
      }
      loadPreview(drag)
    }
    const inside = event.clientY < drag.boundary && event.clientY > 0
    const hit = inside ? getHit(event) : null
    const spot = getSpot(hit,drag.grabOffset)
    const lift = drag.record?.lift || 0
    const r = drag.record?.r || 0
    const scale = drag.record?.scale || 1
    drag.spot = spot ? {...spot,lift,r,scale} : null
    gizmo.show(null)
    if (preview) preview.visible = false
    placementGrid.visible = Boolean(spot) && isGridEnabled
    if (!spot) return
    const level = game.floorAt(spot.x,spot.z,spot.storey) ?? height(spot.x,spot.z)
    placementGrid.position.set(spot.x,level+.06,spot.z)
    placementGrid.scale.setScalar(hit.object === game.ground ? 1 : .25)
    if (!preview) return
    applyTransform(preview,drag.spot)
    preview.visible = true
  }

  const finishDrag = event => {
    const active = drag?.id === event.pointerId
    if (!active) return
    updateDrag(event)
    const session = drag
    drag = null
    clearPreview()
    if (!session.started && session.browsed) return
    if (!session.started && !session.record) return dropAtCenter(session.asset)
    if (!session.started && session.record) return showSelection(session.record)
    if (!session.spot) return showSelection(current)
    const hasMoved = session.record && (session.spot.x !== session.record.x || session.spot.z !== session.record.z)
    if (session.record && !hasMoved) return showSelection(current)
    if (session.record) return edit(session.spot)
    showSelection(null)
    place(session.asset,session.spot)
  }

  const cancelDrag = event => {
    const active = drag?.id === event.pointerId
    if (!active) return
    drag = null
    clearPreview()
    showSelection(current)
  }

  const bindDrag = (button,getAsset) => {
    button.onpointerdown = event => {
      if (event.button !== 0) return
      startDrag(event,getAsset(),null)
    }
    button.onpointermove = updateDrag
    button.onpointerup = finishDrag
    button.onpointercancel = cancelDrag
    button.onlostpointercapture = cancelDrag
    button.ondragstart = event => event.preventDefault()
  }

  const createCard = (asset,group) => {
    const button = document.createElement('button')
    button.className = 'item'
    button.type = 'button'
    button.setAttribute('aria-label',group?.name ?? asset.name)

    const icon = document.createElement('b')
    icon.textContent = asset.icon || '◇'
    icon.setAttribute('aria-hidden','true')
    if (asset.thumbnail) {
      const image = document.createElement('img')
      image.loading = 'lazy'
      image.draggable = false
      image.alt = ''
      image.onerror = () => image.replaceWith(icon)
      image.src = new URL(asset.thumbnail,game.getBase(asset))
      button.append(image)
    }
    if (!asset.thumbnail) button.append(icon)
    if (group) {
      const dots = document.createElement('span')
      dots.className = 'tile-finishes'
      dots.setAttribute('aria-hidden','true')
      for (const finish of group.finishes.slice(0,3)) {
        const dot = document.createElement('i')
        dot.style.backgroundColor = finish.color
        dots.append(dot)
      }
      button.append(dots)
    }

    bindDrag(button,() => asset)
    button.onclick = event => {
      if (event.detail === 0) dropAtCenter(asset)
    }
    return button
  }

  const getChipAssets = () => {
    if (categoryChip === 'Seating') {
      return catalog.filter(asset => asset.category === 'furniture' && /\b(sofa|couch|seat|chair|bench|stool|loveseat|recliner|ottoman)\b/i.test(asset.name))
    }
    if (categoryChip === 'Lighting') return catalog.filter(asset => asset.category === 'lighting')
    if (categoryChip === 'Decor') return catalog.filter(asset => asset.category === 'decoration')
    if (categoryChip === 'Vehicles') return catalog.filter(asset => asset.category === 'vehicles')
    if (categoryChip === 'Outdoor') return catalog.filter(asset => ['vegetation','terrain','natural-objects'].includes(asset.category) || /outdoor|patio|garden/i.test(asset.name))
    return catalog
  }

  const drawItems = () => {
    const query = get('search').value ?? ''
    const matches = filters.find(getChipAssets(),query)
    get('search').placeholder = 'Search '+catalog.length.toLocaleString()+' models'
    const found = []
    const seen = new Set()
    for (const asset of matches) {
      const group = colorways.get(asset.id)
      if (group && seen.has(group)) continue
      if (group) seen.add(group)
      found.push({asset,group})
    }
    const cards = found.slice(0,limit).map(item => createCard(item.asset,item.group))
    items.replaceChildren(...cards)
    if (!found.length) items.textContent = 'No matches'
    if (found.length <= limit) return
    const more = document.createElement('button')
    more.textContent = 'More'
    more.onclick = () => {
      limit += 40
      drawItems()
    }
    items.append(more)
  }

  const loadCatalog = async () => {
    requested = true
    try {
      const response = await fetch('./catalog.json')
      if (!response.ok) throw Error('Catalog unavailable')
      const data = await response.json()
      catalog = [...game.starter,...data.assets]
      colorways = groupColorways(catalog)
      filters.configure(catalog)
      if (current) showSelection(current)
      if (!drag) drawItems()
    } catch (error) {
      requested = false
      console.warn(error)
      game.toast('Starter items only · Catalog unavailable')
    }
  }

  const toggle = () => {
    const opening = panel.hidden
    if (gesture) stopGesture({pointerId:gesture.id})
    drag = null
    clearPreview()
    showSelection(null)
    panel.hidden = !opening
    document.body.classList.toggle('building',opening)
    if (!opening) {
      searchDock.close()
      return
    }
    if (!hasShownPlaceHint) game.toast('Drag a model up onto the island to place it')
    hasShownPlaceHint = true
    drawItems()
    if (!requested) loadCatalog()
  }

  let gesture = null

  const stopGesture = event => {
    const active = gesture?.id === event.pointerId
    if (!active) return
    const previous = gesture
    gesture = null
    clearFeedback()
    if (previous.type === 'move') return cancelDrag(event)
    const object = current && objects.get(current.uid)
    if (object) applyTransform(object,current)
    showSelection(current)
  }

  const beginGesture = event => {
    const canEdit = event.button === 0 && !panel.hidden && !drag && !gesture && !lightStudio.isEditingOrigin() && !isUnavailable()
    if (!canEdit) return
    const id = event.currentTarget.id
    const isHandle = ['lift','resize','rotateHandle'].includes(id)
    const control = id === 'rotateHandle' ? 'turn' : id
    if (isHandle && current) {
      event.stopImmediatePropagation()
      event.currentTarget.setPointerCapture(event.pointerId)
      const radial = control === 'turn' ? gizmo.getRotation(event) : null
      gesture = {type:control,id:event.pointerId,x:event.clientX,y:event.clientY,steps:0,lastAngle:radial?.angle,angle:0}
      return
    }
    if (event.currentTarget !== game.surface) return
    const hit = getHit(event)
    const record = getObject(hit)
    if (!record) return
    event.stopImmediatePropagation()
    game.cancelCamera?.()
    showSelection(record)
    startDrag(event,record.asset,record)
    if (!drag) return
    if (hit) drag.grabOffset = {x:record.x-hit.point.x,z:record.z-hit.point.z}
    gesture = {type:'move',id:event.pointerId}
  }

  const moveGesture = event => {
    const active = gesture?.id === event.pointerId
    if (!active) return
    event.stopImmediatePropagation()
    if (gesture.type === 'move') return updateDrag(event)
    const dx = event.clientX-gesture.x
    const dy = gesture.y-event.clientY
    const object = objects.get(current.uid)
    const change = getDragChange(dx,dy,event)
    gesture.change = change
    const preview = {...current,...change}
    applyTransform(object,preview)
    showFeedback(event,change)
    gizmo.show(object)
  }

  const getDragChange = (dx,dy,event) => {
    const isLift = gesture.type==='lift'
    if (isLift) {
      const height = (current.lift || 0)+dy/48
      const lift = clamp(Math.round(height*20)/20,-4,40)
      return {lift}
    }
    const isResize = gesture.type==='resize'
    if (isResize) {
      const size = (current.scale || 1)*2**((dx+dy)/170)
      const scale = clamp(Math.round(size*100)/100,.2,3)
      return {scale}
    }
    const radial = gizmo.getRotation(event)
    const previous = gesture.lastAngle ?? radial?.angle ?? 0
    const delta = (radial?.angle ?? previous)-previous
    gesture.lastAngle = radial?.angle ?? previous
    gesture.angle += Math.atan2(Math.sin(delta),Math.cos(delta))
    const steps = Math.round(gesture.angle/turn)
    const isFree = radial?.isFree ?? false
    const hasTick = steps !== gesture.steps && !isFree
    if (hasTick) navigator.vibrate?.(6)
    gesture.steps = steps
    const amount = isFree ? gesture.angle : steps*turn
    const r = (current.r || 0)+amount
    return {r}
  }

  const endGesture = event => {
    const active = gesture?.id === event.pointerId
    if (!active) return
    event.stopImmediatePropagation()
    const action = gesture
    gesture = null
    clearFeedback()
    if (action.type === 'move') return finishDrag(event)
    const isTurn = action.type==='turn'
    const hasTurned = isTurn && action.change && action.change.r !== (current.r || 0)
    if (hasTurned) return edit(action.change)
    if (isTurn && action.change) return
    if (isTurn) return rotate(1)
    if (!action.change) return
    const isLift = action.type==='lift'
    const previous = isLift ? current.lift ?? 0 : current.scale ?? 1
    const next = isLift ? action.change.lift : action.change.scale
    const hasChanged = previous!==next
    if (hasChanged) edit(action.change)
  }

  for (const surface of [game.surface,get('lift'),get('resize'),get('rotateHandle')]) {
    surface.addEventListener('pointerdown',beginGesture,true)
    surface.addEventListener('pointermove',moveGesture,true)
    surface.addEventListener('pointerup',endGesture,true)
    surface.addEventListener('pointercancel',stopGesture,true)
    surface.addEventListener('lostpointercapture',stopGesture,true)
  }

  const getSelection = () => {
    if (!current) return null
    const object = objects.get(current.uid)
    return object
  }

  const filters = createFilters(() => {
    limit = 40
    showSelection(null)
    drawItems()
    items.scrollLeft = 0
  })
  get('duplicateItem').onclick = async () => {
    if (!current || isUnavailable()) return
    const record = structuredClone(current)
    record.uid = game.uid()
    const proposedX = record.x+.75
    const hasFloor = game.floorAt(proposedX,record.z,record.storey ?? 0) !== undefined
    const canOffset = record.storey ? hasFloor : land(proposedX,record.z)
    if (canOffset) record.x = proposedX
    setBusy(true)
    try {
      await game.add(record)
      game.appendRecord(record)
      rememberPlacement(record)
      selectIfVisible(record)
    } catch (error) {
      console.warn(error)
      game.toast('Could not duplicate model')
    } finally {
      setBusy(false)
    }
  }
  get('resetItem').onclick = () => edit({lift:0,scale:1})
  get('remove').onclick = remove
  const searchToggle = get('searchToggle')
  drawIcon(searchToggle,'Search')
  const searchDock = createFurnishSearch()
  const chips = get('categoryChips')
  for (const label of ['All','Seating','Lighting','Decor','Vehicles','Outdoor']) {
    const chip = document.createElement('button')
    chip.textContent = label
    chip.setAttribute('aria-pressed',String(label === 'All'))
    chip.onclick = () => {
      categoryChip = label === 'All' ? '' : label
      for (const other of chips.children) other.setAttribute('aria-pressed',String(other === chip))
      limit = 40
      drawItems()
      items.scrollLeft = 0
    }
    chips.append(chip)
  }
  get('search').oninput = () => {
    limit = 40
    drawItems()
    items.scrollLeft = 0
  }
  const deselect = () => showSelection(null)
  get('backItem').onclick = deselect
  get('doneItem').onclick = deselect

  const cancelGesture = () => {
    if (!gesture && drag) cancelDrag({pointerId:drag.id})
    if (!gesture) return
    const pointer = {pointerId:gesture.id}
    stopGesture(pointer)
  }

  return {cancelGesture,getSelection,tap,toggle,update,rotate,deselect,pickObject,pickObjectHit,selectObject:showSelection,setGridEnabled}
}
