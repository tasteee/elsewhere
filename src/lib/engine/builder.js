import { createGizmo } from './gizmo.js'
import { groupColorways } from './catalog.js'
import { createAnchorEditor } from './lighting/anchor-editor.js'
import * as T from 'three/webgpu'
import { height, land } from './landscape.js'

const get = id => document.getElementById(id)
const turn = Math.PI / 12
const clamp = T.MathUtils.clamp

const getTransform = record => {
  const { x, z, r = 0, lift = 0, scale = 1, storey = 0 } = record
  return { x, z, r, lift, scale, storey }
}

export const createBuilder = game => {
  const ui = game.ui
  const deleteBounds = new T.Box3()
  const deleteCenter = new T.Vector3()
  const deleteSize = new T.Vector3()
  const applyTransform = (object, record) => {
    game.vfx?.cancelMicroSquash(object)
    const level = game.floorAt(record.x, record.z, record.storey || 0) ?? height(record.x, record.z)
    const y = level + (record.lift || 0)
    object.position.set(record.x, y, record.z)
    object.rotation.y = record.r || 0
    object.scale.setScalar(record.scale || 1)
    object.updateMatrixWorld()
  }

  const camera = game.camera
  const objects = game.objects
  const ray = new T.Raycaster()
  const gizmo = createGizmo(game)
  const pointer = new T.Vector2()
  const placementGrid = new T.GridHelper(3, 3, 0xfdf6cd, 0xf9fff1)
  placementGrid.material.transparent = true
  placementGrid.material.opacity = 0.24
  placementGrid.material.depthWrite = false
  placementGrid.visible = false
  game.scene.add(placementGrid)

  let isOpen = false
  let isGridEnabled = true
  const setGridEnabled = enabled => {
    isGridEnabled = enabled
  }
  let hiddenObject = null
  let hasShownPlaceHint = false
  let current = null
  let drag = null
  let catalog = game.starter
  let colorways = new Map()
  let requested = false
  let isBusy = false
  let preview = null

  // Light Studio state
  let inspectorView = 'selection'
  let isNightPreview = false
  let pendingLight = null

  const getLight = () => (current ? game.lights.getLight(current) : null)

  const syncLightUi = () => {
    const light = getLight()
    if (!light) {
      ui.setLight(null, isNightPreview)
      return
    }
    const usesLowGlow = light.kind === 'screen' || light.kind === 'ring'
    const glow = light.glow ?? (usesLowGlow ? 0.32 : 0.8)
    ui.setLight(
      {
        schedule: light.schedule ?? 'off',
        color: light.color ?? '#ffd29d',
        intensity: light.intensity ?? 1,
        glow,
        kind: light.kind ?? 'lamp',
        hasAnchor: Boolean(light.anchor)
      },
      isNightPreview
    )
  }

  const setBusy = value => {
    isBusy = value
    game.history.setBlocked(value)
  }

  const isUnavailable = () => isBusy || game.history.getIsRestoring() || game.isPaused?.()

  const getPanelTop = () => get('panel')?.getBoundingClientRect().top ?? innerHeight * 0.72

  const getHit = event => {
    const x = (event.clientX / innerWidth) * 2 - 1
    const y = 1 - (event.clientY / innerHeight) * 2
    pointer.set(x, y)
    ray.setFromCamera(pointer, camera)
    const floors = game.floors().filter(mesh => mesh.userData.floor === game.level())
    const floor = ray.intersectObjects(floors, false)[0]
    if (floor) return floor
    return ray.intersectObject(game.ground, false)[0]
  }

  const getSpot = (hit, grabOffset) => {
    if (!hit) return null
    const storey = game.level()
    const indoor = hit.object !== game.ground
    const snap = indoor ? 4 : 1
    const rawX = hit.point.x + (grabOffset?.x ?? 0)
    const rawZ = hit.point.z + (grabOffset?.z ?? 0)
    const x = Math.round(rawX * snap) / snap
    const z = Math.round(rawZ * snap) / snap
    if (storey && game.floorAt(x, z, storey) === undefined) return null
    if (!land(x, z)) return null
    return { x, z, storey }
  }

  const clearFeedback = () => ui.setTelemetry({ visible: false, text: '', x: 0, y: 0 })
  const showFeedback = (event, change) => {
    if (change.lift === undefined && change.scale === undefined) return
    const lift = change.lift ?? 0
    const sign = lift > 0 ? '+' : ''
    const scale = Math.round((change.scale ?? 1) * 100)
    ui.setTelemetry({
      visible: true,
      text: change.lift === undefined ? scale + '%' : sign + lift.toFixed(2) + ' m',
      x: Math.min(innerWidth - 55, Math.max(55, event.clientX)),
      y: Math.max(62, event.clientY - 24)
    })
  }

  const remember = (undo, redo) => {
    game.history.record({ undo, redo })
    game.save()
  }

  const restoreLight = (record, light) => {
    if (light) record.light = structuredClone(light)
    if (!light) delete record.light
    if (record === current) syncLightUi()
    game.save()
  }

  const rememberLight = (record, before) => {
    const after = record.light
    if (JSON.stringify(before) === JSON.stringify(after)) return
    remember(
      () => restoreLight(record, before),
      () => restoreLight(record, after)
    )
  }

  const commitLightPreview = () => {
    if (!pendingLight) return
    const edit = pendingLight
    pendingLight = null
    rememberLight(edit.record, edit.before)
    syncLightUi()
  }

  const previewLight = (property, value) => {
    if (!current || isUnavailable()) return
    if (pendingLight?.property !== property) commitLightPreview()
    const light = getLight()
    if (!pendingLight && light[property] === value) return
    if (!pendingLight) pendingLight = { record: current, before: current.light, property }
    game.lights.edit(current, { [property]: value })
    syncLightUi()
  }

  const changeLight = (property, value) => {
    commitLightPreview()
    if (!current || isUnavailable()) return
    const light = getLight()
    if (light[property] === value) return
    const before = current.light
    game.lights.edit(current, { [property]: value })
    rememberLight(current, before)
    syncLightUi()
  }

  const setNightPreview = enabled => {
    if (isNightPreview === enabled) return
    isNightPreview = enabled
    game.previewNight(enabled)
    syncLightUi()
  }

  const anchorEditor = createAnchorEditor({
    camera,
    marker: get('lightAnchorHandle'),
    getObject: () => (current ? objects.get(current.uid) : null),
    getLight,
    isOpen: () => inspectorView === 'origin' && isOpen,
    preview: anchor => game.lights.edit(current, { anchor }),
    commit: anchor => changeLight('anchor', anchor)
  })

  const setInspectorView = next => {
    if (next !== 'selection' && (!current || isUnavailable())) return
    if (next === 'studio' && !getLight()) return
    if (inspectorView === 'origin') anchorEditor.cancel()
    commitLightPreview()
    inspectorView = next
    if (next === 'selection') setNightPreview(false)
    ui.setInspectorView(next)
    anchorEditor.update()
  }

  const resetAnchor = () => {
    anchorEditor.cancel()
    changeLight('anchor', undefined)
  }

  const showSelection = record => {
    clearFeedback()
    const changed = record !== current
    if (changed) {
      setInspectorView('selection')
      current = record
      setInspectorView('selection')
    }
    if (record) ui.closeSearch()
    const object = record ? objects.get(record.uid) : null
    gizmo.show(object)
    if (!record) {
      ui.setSelection(null, '', [], false)
      syncLightUi()
      return
    }
    const group = colorways.get(record.asset.id)
    const name = group?.name ?? record.asset.name
    const canReset = Boolean(record.lift) || (record.scale ?? 1) !== 1
    ui.setSelection(record, name, group?.finishes ?? [], canReset)
    syncLightUi()
    gizmo.update()
  }

  const update = () => {
    const isShowing = !game.isPaused?.() && isOpen && Boolean(current) && !drag?.started
    gizmo.setVisible(isShowing && inspectorView !== 'origin')
    placementGrid.visible = Boolean(drag?.spot) && isGridEnabled && !game.isPaused?.()
    anchorEditor.update()
    if (!isShowing || drag) return
    gizmo.update()
  }

  const selectIfVisible = record => {
    if (!isOpen) return
    const isCurrentFloor = !record || (record.storey ?? 0) === game.level()
    if (isCurrentFloor) showSelection(record)
  }

  const restoreTransform = (record, change) => {
    const object = objects.get(record.uid)
    if (!object) return
    Object.assign(record, change)
    delete object.userData.pickBounds
    applyTransform(object, record)
    selectIfVisible(record)
    game.save()
  }

  const edit = change => {
    if (!current || isUnavailable()) return
    const record = current
    const before = getTransform(record)
    const after = { ...before, ...change }
    restoreTransform(record, after)
    remember(
      () => restoreTransform(record, before),
      () => restoreTransform(record, after)
    )
  }

  const rotate = direction => {
    if (!current) return
    const r = (current.r || 0) + direction * turn
    edit({ r })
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

  const rememberPlacement = record =>
    remember(
      () => detach(record),
      () => attach(record)
    )

  const remove = () => {
    if (!current || isUnavailable()) return
    const record = current
    const removed = objects.get(record.uid)
    if (removed) {
      removed.updateWorldMatrix(true, true)
      deleteBounds.setFromObject(removed)
      if (!deleteBounds.isEmpty()) {
        deleteBounds.getCenter(deleteCenter)
        deleteBounds.getSize(deleteSize)
      }
      if (deleteBounds.isEmpty()) {
        deleteCenter.copy(removed.position)
        deleteCenter.y += 0.5
        deleteSize.set(0.8, 1, 0.8)
      }
      const radius = Math.max(deleteSize.x, deleteSize.z) * 0.5
      const baseY = deleteBounds.isEmpty() ? removed.position.y : deleteBounds.min.y
      game.vfx?.cancelMicroSquash(removed)
      game.vfx?.emitDeleteBurst(deleteCenter.x, deleteCenter.y, deleteCenter.z, baseY, radius)
    }
    detach(record)
    remember(
      () => attach(record),
      () => detach(record)
    )
  }

  const replaceAsset = async (record, asset) => {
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

  const changeAsset = async (record, asset) => {
    if (!record || isUnavailable() || asset.id === record.asset.id) return
    const before = record.asset
    setBusy(true)
    try {
      await replaceAsset(record, asset)
      remember(
        () => replaceAsset(record, before),
        () => replaceAsset(record, asset)
      )
    } catch (error) {
      console.warn(error)
      game.toast('Could not load this color')
    } finally {
      setBusy(false)
    }
  }

  const emitPlaceFeedback = record => {
    const placed = objects.get(record.uid)
    if (!placed) return
    game.vfx?.emitFurniturePlace(placed, record.scale || 1)
  }

  const place = async (asset, spot) => {
    if (isUnavailable()) return
    const uid = game.uid()
    const record = { uid, asset, ...spot, lift: 0, r: 0, expanded: true, highlands: true }
    setBusy(true)
    try {
      await game.add(record)
      game.appendRecord(record)
      rememberPlacement(record)
      emitPlaceFeedback(record)
      if (isOpen) showSelection(record)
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
      if (!box || ray.ray.intersectsBox(box)) candidates.push(object)
    }
    const result = ray.intersectObjects(candidates, true)[0]
    if (!result || result.distance > (hit?.distance ?? Infinity) + 0.1) return null
    let record = null
    result.object.traverseAncestors(parent => {
      const owner = parent.userData.record
      if (owner) record = owner
    })
    if (!record) return null
    return { record, distance: result.distance, point: result.point }
  }

  const getObject = hit => getObjectHit(hit)?.record ?? null
  const pickObjectHit = event => getObjectHit(getHit(event))
  const pickObject = event => getObject(getHit(event))

  const tap = event => {
    if (isUnavailable()) return
    const record = pickObject(event)
    if (!isOpen && record) return game.inspect(record)
    if (!isOpen) return
    if (inspectorView !== 'origin') showSelection(record)
  }

  const dropAtCenter = asset => {
    const x = innerWidth / 2
    const y = Math.min(innerHeight / 2, getPanelTop() - 12)
    const hit = getHit({ clientX: x, clientY: y })
    const spot = getSpot(hit)
    if (!spot) return game.toast('Move the camera over dry ground or a floor')
    place(asset, spot)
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
      if (session !== drag) return
      model.traverse(part => {
        if (!part.isMesh) return
        part.castShadow = false
        part.renderOrder = 12
      })
      preview = model
      preview.visible = false
      game.scene.add(preview)
      if (session.spot) {
        applyTransform(preview, session.spot)
        preview.visible = true
      }
    } catch (error) {
      console.warn('Preview unavailable', error)
    }
  }

  const startDrag = (event, asset, record) => {
    if (drag || isUnavailable()) return
    const button = event.currentTarget
    button?.setPointerCapture?.(event.pointerId)
    const boundary = getPanelTop()
    drag = {
      asset,
      record,
      button,
      boundary,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      started: false
    }
  }

  const updateDrag = event => {
    if (drag?.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    const delta = Math.hypot(dx, dy)
    const isBrowsing =
      !drag.record && event.clientY >= drag.boundary && Math.abs(dx) > Math.abs(dy)
    if (isBrowsing && delta > 7) drag.browsed = true
    if (!drag.started && (delta < 7 || isBrowsing)) return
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
    const spot = getSpot(hit, drag.grabOffset)
    const lift = drag.record?.lift || 0
    const r = drag.record?.r || 0
    const scale = drag.record?.scale || 1
    drag.spot = spot ? { ...spot, lift, r, scale } : null
    gizmo.show(null)
    if (preview) preview.visible = false
    placementGrid.visible = Boolean(spot) && isGridEnabled
    if (!spot) return
    const level = game.floorAt(spot.x, spot.z, spot.storey) ?? height(spot.x, spot.z)
    placementGrid.position.set(spot.x, level + 0.06, spot.z)
    placementGrid.scale.setScalar(hit.object === game.ground ? 1 : 0.25)
    if (!preview) return
    applyTransform(preview, drag.spot)
    preview.visible = true
  }

  const finishDrag = event => {
    if (drag?.id !== event.pointerId) return
    updateDrag(event)
    const session = drag
    drag = null
    clearPreview()
    if (!session.started && session.browsed) return
    if (!session.started && !session.record) return dropAtCenter(session.asset)
    if (!session.started && session.record) return showSelection(session.record)
    if (!session.spot) return showSelection(current)
    const hasMoved =
      session.record &&
      (session.spot.x !== session.record.x || session.spot.z !== session.record.z)
    if (session.record && !hasMoved) return showSelection(current)
    if (session.record) {
      const movedRecord = session.record
      edit(session.spot)
      emitPlaceFeedback(movedRecord)
      return
    }
    showSelection(null)
    place(session.asset, session.spot)
  }

  const cancelDrag = event => {
    if (drag?.id !== event.pointerId) return
    drag = null
    clearPreview()
    showSelection(current)
  }

  const loadCatalog = async () => {
    requested = true
    try {
      const response = await fetch('./catalog.json')
      if (!response.ok) throw Error('Catalog unavailable')
      const data = await response.json()
      catalog = [...game.starter, ...data.assets]
      colorways = groupColorways(catalog)
      ui.setCatalog(catalog)
      if (current) showSelection(current)
    } catch (error) {
      requested = false
      console.warn(error)
      game.toast('Starter items only · Catalog unavailable')
    }
  }

  let gesture = null

  const stopGesture = event => {
    if (gesture?.id !== event.pointerId) return
    const previous = gesture
    gesture = null
    clearFeedback()
    if (previous.type === 'move') return cancelDrag(event)
    const object = current && objects.get(current.uid)
    if (object) applyTransform(object, current)
    showSelection(current)
  }

  const toggle = () => {
    const opening = !isOpen
    if (gesture) stopGesture({ pointerId: gesture.id })
    drag = null
    clearPreview()
    showSelection(null)
    isOpen = opening
    ui.setOpen(opening)
    document.body.classList.toggle('building', opening)
    if (!opening) {
      ui.closeSearch()
      return
    }
    if (!hasShownPlaceHint) game.toast('Drag a model up onto the island to place it')
    hasShownPlaceHint = true
    if (!requested) loadCatalog()
  }

  const beginGesture = event => {
    const canEdit =
      event.button === 0 &&
      isOpen &&
      !drag &&
      !gesture &&
      inspectorView !== 'origin' &&
      !isUnavailable()
    if (!canEdit) return
    const id = event.currentTarget.id
    const isHandle = ['lift', 'resize', 'rotateHandle'].includes(id)
    const control = id === 'rotateHandle' ? 'turn' : id
    if (isHandle && current) {
      event.stopImmediatePropagation()
      event.currentTarget.setPointerCapture(event.pointerId)
      const radial = control === 'turn' ? gizmo.getRotation(event) : null
      gesture = {
        type: control,
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        steps: 0,
        lastAngle: radial?.angle,
        angle: 0
      }
      return
    }
    if (event.currentTarget !== game.surface) return
    const hit = getHit(event)
    const record = getObject(hit)
    if (!record) return
    event.stopImmediatePropagation()
    game.cancelCamera?.()
    showSelection(record)
    startDrag(event, record.asset, record)
    if (!drag) return
    if (hit) drag.grabOffset = { x: record.x - hit.point.x, z: record.z - hit.point.z }
    gesture = { type: 'move', id: event.pointerId }
  }

  const getDragChange = (dx, dy, event) => {
    if (gesture.type === 'lift') {
      const liftHeight = (current.lift || 0) + dy / 48
      return { lift: clamp(Math.round(liftHeight * 20) / 20, -4, 40) }
    }
    if (gesture.type === 'resize') {
      const size = (current.scale || 1) * 2 ** ((dx + dy) / 170)
      return { scale: clamp(Math.round(size * 100) / 100, 0.2, 3) }
    }
    const radial = gizmo.getRotation(event)
    const previous = gesture.lastAngle ?? radial?.angle ?? 0
    const delta = (radial?.angle ?? previous) - previous
    gesture.lastAngle = radial?.angle ?? previous
    gesture.angle += Math.atan2(Math.sin(delta), Math.cos(delta))
    const steps = Math.round(gesture.angle / turn)
    const isFree = radial?.isFree ?? false
    if (steps !== gesture.steps && !isFree) navigator.vibrate?.(6)
    gesture.steps = steps
    const amount = isFree ? gesture.angle : steps * turn
    return { r: (current.r || 0) + amount }
  }

  const moveGesture = event => {
    if (gesture?.id !== event.pointerId) return
    event.stopImmediatePropagation()
    if (gesture.type === 'move') return updateDrag(event)
    const dx = event.clientX - gesture.x
    const dy = gesture.y - event.clientY
    const object = objects.get(current.uid)
    const change = getDragChange(dx, dy, event)
    gesture.change = change
    applyTransform(object, { ...current, ...change })
    showFeedback(event, change)
    gizmo.show(object)
  }

  const endGesture = event => {
    if (gesture?.id !== event.pointerId) return
    event.stopImmediatePropagation()
    const action = gesture
    gesture = null
    clearFeedback()
    if (action.type === 'move') return finishDrag(event)
    const isTurn = action.type === 'turn'
    if (isTurn && action.change && action.change.r !== (current.r || 0)) return edit(action.change)
    if (isTurn && action.change) return
    if (isTurn) return rotate(1)
    if (!action.change) return
    const isLift = action.type === 'lift'
    const previous = isLift ? (current.lift ?? 0) : (current.scale ?? 1)
    const next = isLift ? action.change.lift : action.change.scale
    if (previous !== next) edit(action.change)
  }

  for (const surface of [game.surface, get('lift'), get('resize'), get('rotateHandle')].filter(Boolean)) {
    surface.addEventListener('pointerdown', beginGesture, true)
    surface.addEventListener('pointermove', moveGesture, true)
    surface.addEventListener('pointerup', endGesture, true)
    surface.addEventListener('pointercancel', stopGesture, true)
    surface.addEventListener('lostpointercapture', stopGesture, true)
  }

  const duplicate = async () => {
    if (!current || isUnavailable()) return
    const record = structuredClone(current)
    record.uid = game.uid()
    const proposedX = record.x + 0.75
    const hasFloor = game.floorAt(proposedX, record.z, record.storey ?? 0) !== undefined
    const canOffset = record.storey ? hasFloor : land(proposedX, record.z)
    if (canOffset) record.x = proposedX
    setBusy(true)
    try {
      await game.add(record)
      game.appendRecord(record)
      rememberPlacement(record)
      emitPlaceFeedback(record)
      selectIfVisible(record)
    } catch (error) {
      console.warn(error)
      game.toast('Could not duplicate model')
    } finally {
      setBusy(false)
    }
  }

  const resetTransform = () => edit({ lift: 0, scale: 1 })
  const deselect = () => showSelection(null)
  const getSelection = () => (current ? objects.get(current.uid) : null)

  const cancelGesture = () => {
    if (!gesture && drag) cancelDrag({ pointerId: drag.id })
    if (!gesture) return
    stopGesture({ pointerId: gesture.id })
  }

  // Seed initial starter catalog into reactive UI
  ui.setCatalog(catalog)

  return {
    cancelGesture,
    getSelection,
    tap,
    toggle,
    update,
    rotate,
    deselect,
    pickObject,
    pickObjectHit,
    selectObject: showSelection,
    setGridEnabled,
    startCatalogDrag: (event, asset) => startDrag(event, asset, null),
    updateCatalogDrag: updateDrag,
    finishCatalogDrag: finishDrag,
    cancelCatalogDrag: cancelDrag,
    dropAtCenter,
    duplicate,
    resetTransform,
    remove,
    changeCurrentAsset: asset => changeAsset(current, asset),
    previewLight,
    changeLight,
    commitLightPreview,
    setInspectorView,
    toggleNightPreview: () => setNightPreview(!isNightPreview),
    resetAnchor,
    isOpen: () => isOpen
  }
}
