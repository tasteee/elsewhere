import {createGizmo} from './gizmo.js'
import {createFilters} from './catalog.js'
import * as T from 'three/webgpu'
import {createAnchorEditor} from './lighting/anchor-editor.js'
import {height,land} from './landscape.js'
import {lightColors,lightSchedules,lightKinds,lightKindIds} from './lights.js'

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
  const tools = get('sizing')
  const items = get('items')
  const ray = new T.Raycaster()
  const gizmo = createGizmo(game)
  const pointer = new T.Vector2()
  const anchor = new T.Vector3()
  const history = []
  const ghostMaterial = new T.MeshBasicMaterial({
    color:0x9cffe2,transparent:true,opacity:.39,depthWrite:false,toneMapped:false
  })
  let hiddenObject = null
  let hold = null
  let hasShownPlaceHint = false
  let hasShownEditHint = false
  let current = null
  let isMovingByTap = false
  let isInspecting = false
  let chosen = null
  let drag = null
  let limit = 40
  let catalog = game.starter
  let requested = false
  let isBusy = false
  let preview = null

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

  // One slim bar above the model strip. It names what is
  // selected (or about to be placed) and holds the few actions.
  const setUndoEnabled = isEnabled => {
    get('undo').disabled = !isEnabled
    get('undoItem').disabled = !isEnabled
  }

  const showBar = options => {
    const isVisible = Boolean(options)
    tools.hidden = !isVisible
    if (!isVisible) return
    get('objectName').textContent = options.title
    get('status').textContent = options.hint
    get('status').hidden = options.canEdit ? !isInspecting : !options.hint
    get('moveItem').parentElement.hidden = !options.canEdit
    const canEdit = options.canEdit
    get('remove').hidden = !canEdit
    get('undoItem').hidden = !canEdit
    get('duplicateItem').hidden = !canEdit
    if (!canEdit) get('lightMode').hidden = true
    if (!canEdit) get('lightRow').hidden = true
  }

  const showDimensions = record => {
    const percent = Math.round((record.scale || 1)*100)
    const lift = (record.lift || 0).toFixed(2)
    get('status').textContent = lift+' m · '+percent+'%'
  }

  const scheduleLabels = {off:'Light: Off',night:'Light: Night',always:'Light: Always'}

  const showLightControls = record => {
    const light = record ? game.lights.getLight(record) : null
    const schedule = light?.schedule ?? 'off'
    const isLit = schedule !== 'off'
    get('lightMode').hidden = !record
    get('lightRow').hidden = !isLit
    get('lightMode').textContent = scheduleLabels[schedule]
    if (!light) return
    const colorMatch = lightColors.find(item => item.color === light.color)

    get('lightColor').textContent = colorMatch?.name ?? 'Custom'
    get('lightKind').textContent = (lightKinds[light.kind] ?? lightKinds.lamp).label
    if (document.activeElement !== get('lightStrength')) get('lightStrength').value = light.intensity
    if (document.activeElement !== get('lightGlow')) get('lightGlow').value = light.glow ?? (light.kind === 'screen' || light.kind === 'ring' ? .32 : .8)
    get('lightCustom').value = light.color
    get('resetAnchor').disabled = !light.anchor
  }

  const changeLight = change => {
    if (!current) return
    const previousLight = current.light ? {...current.light} : null
    game.lights.edit(current,change)
    remember({type:'light',record:current,previousLight})
    showLightControls(current)
  }

  const cycleLightMode = () => {
    const light = game.lights.getLight(current)
    const schedule = light?.schedule ?? 'off'
    const index = lightSchedules.indexOf(schedule)
    const next = lightSchedules[(index+1)%lightSchedules.length]
    changeLight({schedule:next})
  }

  const cycleLightKind = () => {
    const light = game.lights.getLight(current)
    const index = lightKindIds.indexOf(light.kind)
    const next = lightKindIds[(index+1)%lightKindIds.length]
    const isScreen = next === 'screen'
    const wasScreen = light.kind === 'screen'
    const screenColor = '#a9c8ff'
    const warmColor = '#ffc98f'
    const colorChange = isScreen ? {color:screenColor} : wasScreen ? {color:warmColor} : {}
    changeLight({kind:next,...colorChange})
  }

  const cycleLightColor = () => {
    const light = game.lights.getLight(current)
    const index = lightColors.findIndex(item => item.color === light.color)
    const next = lightColors[(index+1)%lightColors.length]
    changeLight({color:next.color})
  }

  const getLight = () => current ? game.lights.getLight(current) : null
  let isEditingAnchor = false
  let isNightPreview = false

  const setNightPreview = enabled => {
    isNightPreview = enabled
    get('nightPreview').setAttribute('aria-pressed',String(enabled))
    game.previewNight(enabled)
  }

  const setEditingAnchor = enabled => {
    isEditingAnchor = enabled
    get('editAnchor').setAttribute('aria-pressed',String(enabled))
  }

  const editor = createAnchorEditor({
    camera,marker:get('lightAnchorHandle'),
    getObject:() => current ? objects.get(current.uid) : null,
    getLight,
    isOpen:() => isEditingAnchor && !panel.hidden && !get('lightRow').hidden,
    preview:anchor => game.lights.edit(current,{anchor}),
    commit:anchor => changeLight({anchor})
  })

  const bindLightInput = (id,property,readValue) => {
    const control = get(id)
    let original = null
    control.oninput = () => {
      if (!current) return
      if (!original) original = {record:current,light:current.light}
      game.lights.edit(current,{[property]:readValue(control.value)})
    }
    const commit = () => {
      if (!original) return
      const record = original.record
      const previousLight = original.light
      original = null
      remember({type:'light',record,previousLight})
      showLightControls(current)
    }
    control.onchange = commit
    control.onblur = commit
  }

  get('lightMode').onclick = cycleLightMode
  get('lightColor').onclick = cycleLightColor
  get('lightKind').onclick = cycleLightKind
  get('editAnchor').onclick = () => setEditingAnchor(!isEditingAnchor)
  get('resetAnchor').onclick = () => changeLight({anchor:undefined})
  get('nightPreview').onclick = () => setNightPreview(!isNightPreview)
  bindLightInput('lightStrength','intensity',Number)
  bindLightInput('lightGlow','glow',Number)
  bindLightInput('lightCustom','color',String)

  const setMovingByTap = isMoving => {
    isMovingByTap = isMoving
    get('moveItem').setAttribute('aria-pressed',String(isMoving))
  }

  const showSelection = record => {
    setMovingByTap(false)
    isInspecting = false
    get('inspectItem').setAttribute('aria-expanded','false')
    if (record !== current) {
      editor.cancel()
      setEditingAnchor(false)
      if (isNightPreview) setNightPreview(false)
    }
    current = record
    chosen = null
    panel.classList.toggle('isSelected',Boolean(record))
    const hint = ''
    const title = record?.asset.name || 'Island object'
    showBar(record ? {title,hint,canEdit:true} : null)
    showLightControls(record)
    gizmo.show(null)
    for (const button of items.children) button.classList.remove('active')
    if (!record) return
    const object = objects.get(record.uid)
    gizmo.show(object)
    gizmo.update()
    showDimensions(record)
    const isFirstEdit = !hasShownEditHint
    hasShownEditHint = true
    if (isFirstEdit) game.toast('Hold to move · drag the ring to turn · arrows lift and resize')
  }

  const update = () => {
    editor.update()
    if (!current || drag) return
    gizmo.update()
  }

  const remember = action => {
    history.push(action)
    setUndoEnabled(true)
    game.save()
  }

  const edit = change => {
    if (!current) return
    const before = getTransform(current)
    const object = objects.get(current.uid)
    current.lift ??= 0
    Object.assign(current,change)
    delete object.userData.pickBounds
    applyTransform(object,current)
    remember({type:'edit',record:current,before})
    showSelection(current)
  }

  const rotate = direction => {
    if (!current) return
    const r = (current.r || 0)+direction*turn
    edit({r})
  }

  const detach = record => {
    const object = objects.get(record.uid)
    game.scenery.remove(object)
    objects.delete(record.uid)
    game.removeRecord(record)
    showSelection(null)
  }

  const remove = () => {
    if (!current) return
    const record = current
    detach(record)
    remember({type:'remove',record})
    game.toast('Deleted · Tap Undo to restore')
  }

  const undo = async () => {
    if (isBusy) return
    const action = history.pop()
    if (!action) return
    const {record,type,before} = action
    const wasAdded = type === 'add'
    const wasEdited = type === 'edit'
    const wasRemoved = type === 'remove'
    const wasLightEdit = type === 'light'
    if (wasAdded) detach(record)
    if (wasEdited) {
      Object.assign(record,before)
      delete objects.get(record.uid).userData.pickBounds
      applyTransform(objects.get(record.uid),record)
      showSelection(record)
    }
    if (wasLightEdit) {
      if (action.previousLight) record.light = action.previousLight
      if (!action.previousLight) delete record.light
      showSelection(record)
    }
    if (wasRemoved) {
      isBusy = true
      try {
        await game.add(record)
        game.appendRecord(record)
        showSelection(record)
      } catch (error) {
        console.warn(error)
        history.push(action)
        game.toast('Could not restore model')
      } finally {
        isBusy = false
      }
    }
    setUndoEnabled(history.length > 0)
    game.save()
  }

  const place = async (asset,spot) => {
    if (isBusy) return
    const uid = game.uid()
    const record = {uid,asset,...spot,lift:0,r:0,expanded:true,highlands:true}
    isBusy = true
    try {
      await game.add(record)
      game.appendRecord(record)
      remember({type:'add',record})
      const visible = !panel.hidden
      if (visible) showSelection(record)
    } catch (error) {
      console.warn(error)
      showSelection(null)
      game.toast('This model could not load')
    } finally {
      isBusy = false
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
    if (isBusy) return
    if (panel.hidden) {
      const record = pickObject(event)
      if (record) game.inspect(record)
      return
    }
    const hit = getHit(event)
    if (isMovingByTap && current) {
      const destination = getSpot(hit)
      if (!destination) return game.toast('Choose a floor or dry ground')
      return edit(destination)
    }
    if (!chosen) return showSelection(getObject(hit))
    const spot = getSpot(hit)
    if (!spot) return game.toast('Choose dry land')
    place(chosen,spot)
  }

  const choose = (asset,button) => {
    showSelection(null)
    chosen = asset
    button.classList.add('active')
    showBar({title:asset.name,hint:'Tap the ground to place',canEdit:false})
  }

  const clearPreview = () => {
    if (preview) game.scene.remove(preview)
    preview = null
    if (hiddenObject) {
      hiddenObject.visible = true
      game.refreshShadows()
    }
    hiddenObject = null
    gizmo.preview(null)
    document.body.classList.remove('placing')
  }

  const loadPreview = async session => {
    try {
      const model = await game.getModel(session.asset)
      const stale = session !== drag
      if (stale) return
      model.traverse(part => {
        if (!part.isMesh) return
        part.material = ghostMaterial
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
    if (drag || isBusy) return
    const button = event.currentTarget
    button.setPointerCapture(event.pointerId)
    const boundary = panel.getBoundingClientRect().top
    drag = {asset,record,button,boundary,id:event.pointerId,x:event.clientX,y:event.clientY,started:false}
  }

  const updateDrag = event => {
    const active = drag?.id === event.pointerId
    if (!active) return
    const delta = Math.hypot(event.clientX-drag.x,event.clientY-drag.y)
    const small = delta < 7 && !drag.started && !drag.isForced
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
    gizmo.preview(null)
    if (preview) preview.visible = false
    if (!spot) return
    const level = game.floorAt(spot.x,spot.z,spot.storey) ?? height(spot.x,spot.z)
    anchor.set(spot.x,level+lift,spot.z)
    gizmo.preview(anchor)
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
    if (!session.started && !session.record) return choose(session.asset,session.button)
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

  const bindDrag = (button,asset) => {
    button.onpointerdown = event => {
      startDrag(event,asset,null)
    }
    button.onpointermove = updateDrag
    button.onpointerup = finishDrag
    button.onpointercancel = cancelDrag
    button.onlostpointercapture = cancelDrag
    button.ondragstart = event => event.preventDefault()
  }

  const createCard = asset => {
    const button = document.createElement('button')
    button.className = 'item'
    const label = document.createElement('span')
    label.textContent = asset.name
    const icon = document.createElement('b')
    icon.textContent = asset.icon || '◇'
    if (asset.thumbnail) {
      const image = document.createElement('img')
      image.loading = 'lazy'
      image.draggable = false
      image.src = new URL(asset.thumbnail,game.getBase(asset))
      image.onerror = () => image.replaceWith(icon)
      button.append(image)
    }
    if (!asset.thumbnail) button.append(icon)
    button.append(label)
    bindDrag(button,asset)
    button.onclick = event => {
      const keyboard = event.detail === 0
      if (keyboard) choose(asset,button)
    }
    return button
  }

  const drawItems = () => {
    const query = get('search').value.toLowerCase()
    const matches = filters.find(catalog,query)
    get('search').placeholder = 'Search '+catalog.length.toLocaleString()+' models'
    const cards = matches.slice(0,limit).map(createCard)
    items.replaceChildren(...cards)
    const empty = !matches.length
    if (empty) items.textContent = 'No matches'
    const complete = matches.length <= limit
    if (complete) return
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
      filters.configure(catalog)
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
    get('hint').hidden = opening
    game.setBuilding(opening)
    if (!opening) return
    if (!hasShownPlaceHint) game.toast('Drag a model up onto the island to place it')
    hasShownPlaceHint = true
    drawItems()
    if (!requested) loadCatalog()
  }

  let gesture = null

  const stopGesture = event => {
    const isHolding = hold?.id === event.pointerId
    if (isHolding) clearHold()
    const active = gesture?.id === event.pointerId
    if (!active) return
    const previous = gesture
    gesture = null
    if (previous.type === 'move') return cancelDrag(event)
    const object = objects.get(current.uid)
    applyTransform(object,current)
    showSelection(current)
  }

  const holdDelay = 380
  const holdSlop = 8

  const clearHold = () => {
    if (!hold) return
    clearTimeout(hold.timer)
    hold = null
  }

  // A long press on a model picks it up. The finger then drags it
  // to a new spot. Short touches stay free for orbit, taps and
  // the ring, so nothing fights over the model.
  const startMove = () => {
    const pending = hold
    hold = null
    if (!pending || drag || gesture || isBusy) return
    const isOther = pending.record.uid !== current?.uid
    if (isOther) showSelection(pending.record)
    game.cancelCamera?.()
    const touch = {currentTarget:game.surface,pointerId:pending.id,clientX:pending.x,clientY:pending.y}
    startDrag(touch,pending.record.asset,pending.record)
    if (!drag) return
    drag.isForced = true
    const grabHit = getHit(touch)
    if (grabHit) drag.grabOffset = {x:pending.record.x-grabHit.point.x,z:pending.record.z-grabHit.point.z}
    gesture = {type:'move',id:pending.id,x:pending.x,y:pending.y,steps:0}
    updateDrag(touch)
    navigator.vibrate?.(14)
  }

  const beginGesture = event => {
    const available = current && !panel.hidden && !drag && !gesture && !isBusy
    const canHold = !panel.hidden && !drag && !gesture && !isBusy
    if (!available && !canHold) return
    const id = event.currentTarget.id
    const isHandle = id==='lift' || id==='resize'
    const control = available ? (isHandle ? {type:id} : gizmo.pick(event)) : null
    if (control) {
      clearHold()
      event.stopImmediatePropagation()
      event.currentTarget.setPointerCapture(event.pointerId)
      gesture = {
        type:control.type,direction:control.direction,
        id:event.pointerId,x:event.clientX,y:event.clientY,steps:0
      }
      return
    }
    const isCanvas = event.currentTarget === game.surface
    if (!isCanvas) return
    const record = getObject(getHit(event))
    clearHold()
    if (!record) return
    const timer = setTimeout(startMove,holdDelay)
    hold = {id:event.pointerId,x:event.clientX,y:event.clientY,record,timer}
  }

  const watchHold = event => {
    const isWatching = hold?.id === event.pointerId
    if (!isWatching) return
    const distance = Math.hypot(event.clientX-hold.x,event.clientY-hold.y)
    if (distance > holdSlop) clearHold()
  }

  const moveGesture = event => {
    watchHold(event)
    const active = gesture?.id === event.pointerId
    if (!active) return
    event.stopImmediatePropagation()
    if (gesture.type === 'move') return updateDrag(event)
    const dx = event.clientX-gesture.x
    const dy = gesture.y-event.clientY
    const object = objects.get(current.uid)
    const change = getDragChange(dx,dy)
    gesture.change = change
    const preview = {...current,...change}
    applyTransform(object,preview)
    showDimensions(preview)
    gizmo.show(object)
  }

  const getDragChange = (dx,dy) => {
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
    gesture.steps = Math.round(dx/18)
    const r = (current.r || 0)+gesture.steps*turn
    return {r}
  }

  const endGesture = event => {
    const isHolding = hold?.id === event.pointerId
    if (isHolding) clearHold()
    const active = gesture?.id === event.pointerId
    if (!active) return
    event.stopImmediatePropagation()
    const action = gesture
    gesture = null
    if (action.type === 'move') return finishDrag(event)
    const isTurn = action.type==='turn'
    if (isTurn) return rotate(action.steps || action.direction)
    if (!action.change) return
    const isLift = action.type==='lift'
    const previous = isLift ? current.lift ?? 0 : current.scale ?? 1
    const next = isLift ? action.change.lift : action.change.scale
    const hasChanged = previous!==next
    if (hasChanged) edit(action.change)
  }

  for (const surface of [game.surface,get('lift'),get('resize')]) {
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
    if (!current || isBusy) return
    const record = structuredClone(current)
    record.uid = game.uid()
    const proposedX = record.x+.75
    const hasFloor = game.floorAt(proposedX,record.z,record.storey ?? 0) !== undefined
    const canOffset = record.storey ? hasFloor : land(proposedX,record.z)
    if (canOffset) record.x = proposedX
    isBusy = true
    try {
      await game.add(record)
      game.appendRecord(record)
      remember({type:'add',record})
      showSelection(record)
    } catch (error) {
      console.warn(error)
      game.toast('Could not duplicate model')
    } finally {
      isBusy = false
    }
  }
  get('moveItem').onclick = () => {
    if (!current) return
    setMovingByTap(!isMovingByTap)
    if (isMovingByTap) game.toast('Tap where you want to move it')
  }
  get('rotateItem').onclick = () => rotate(1)
  get('inspectItem').onclick = () => {
    if (!current) return
    isInspecting = !isInspecting
    get('status').hidden = !isInspecting
    get('inspectItem').setAttribute('aria-expanded',String(isInspecting))
  }
  get('remove').onclick = remove
  get('undo').onclick = undo
  get('build').onclick = toggle
  get('search').oninput = () => {
    limit = 40
    drawItems()
    items.scrollLeft = 0
  }
  const deselect = () => showSelection(null)
  get('backItem').onclick = deselect
  get('undoItem').onclick = undo

  const cancelGesture = () => {
    clearHold()
    if (!gesture) return
    const pointer = {pointerId:gesture.id}
    stopGesture(pointer)
  }

  return {cancelGesture,getSelection,tap,toggle,update,rotate,deselect,pickObject,pickObjectHit,selectObject:showSelection}
}
