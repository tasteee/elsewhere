import { createGizmo } from './gizmo.js'
import { groupColorways } from './catalog.js'
import { createAnchorEditor } from './lighting/anchor-editor.js'
import {
  applyItemStyle,
  clearSlotHighlight,
  deletePaletteEntry,
  getObjectStyleSlots,
  getSlotIdFromMesh,
  highlightStyleSlot,
  pushRecentColor,
  readRecentColors,
  readSavedPalettes,
  savePaletteEntry
} from './itemStyle.js'
import * as T from 'three/webgpu'
import { height, land } from './landscape.js'
import { getLocalBox, isConnectable, snapToSockets } from './sockets.js'
import { isOpeningAsset } from './openings.js'
import { createWallObject, getWallSize, isWallAsset } from './wallPanels.js'

const get = id => document.getElementById(id)
const turn = Math.PI / 12
const clamp = T.MathUtils.clamp

// `host` and `hostOffset` tie a door or window to the wall item it cuts (docs/wall-openings.md).
const getTransform = record => {
  const { x, z, r = 0, lift = 0, scale = 1, storey = 0, host, hostOffset } = record
  return { x, z, r, lift, scale, storey, host, hostOffset }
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

  // Snap density: 1 = the default grid, 2 = half-size cells, 4, 8 … (cycle with G).
  const snapLevels = [1, 2, 4, 8]
  let snapDensity = 1
  const setSnapDensity = density => {
    snapDensity = density
    placementGrid.geometry.dispose()
    // Keep the placement patch the same size; just draw finer lines inside it.
    placementGrid.geometry = new T.GridHelper(3, 3 * density, 0xfdf6cd, 0xf9fff1).geometry
    ui.setSnap(density)
  }
  const cycleSnap = () => {
    const next = snapLevels[(snapLevels.indexOf(snapDensity) + 1) % snapLevels.length]
    setSnapDensity(next)
    return next
  }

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

  // Light Studio & Style Studio state
  let inspectorView = 'selection'
  let isNightPreview = false
  let isNeutralPreview = false
  let pendingLight = null
  let pendingStyle = null
  let activeStyleSlot = ''
  let styleClipboard = null
  let recentColors = readRecentColors()
  let savedPalettes = readSavedPalettes()

  const getLight = () => (current ? game.lights.getLight(current) : null)

  const syncStyleUi = () => {
    const object = current ? objects.get(current.uid) : null
    if (!current || !object) {
      ui.setStyle?.(null)
      return
    }
    const slots = getObjectStyleSlots(object)
    if (!activeStyleSlot || !slots.some(s => s.id === activeStyleSlot)) {
      activeStyleSlot = slots[0]?.id ?? ''
    }
    const style = current.style ?? {}
    ui.setStyle?.({
      slots: slots.map(s => {
        const ov = style.slots?.[s.id]
        return {
          id: s.id,
          label: s.label,
          color: ov?.color ?? s.originalColor,
          originalColor: s.originalColor,
          finish: ov?.finish ?? s.originalFinish,
          originalFinish: s.originalFinish,
          pattern: ov?.pattern ?? 'none',
          patternScale: ov?.patternScale ?? 1,
          patternRotation: ov?.patternRotation ?? 0,
          supportsPattern: s.supportsPattern,
          isOverridden: Boolean(ov && Object.keys(ov).length > 0)
        }
      }),
      activeSlotId: activeStyleSlot,
      hasAnyOverride: Boolean(style.slots && Object.keys(style.slots).length > 0),
      canPaste: Boolean(styleClipboard),
      isNeutralPreview,
      recentColors,
      savedPalettes
    })
  }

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

  const reach = 16
  const isFirstPerson = () => game.isFirstPerson?.() ?? false

  const isShown = el => Boolean(el) && !el.hidden && el.getClientRects().length > 0

  // Wide screens browse the catalog in a side panel; narrow ones in a bottom dock.
  const usesSidePanel = () => isShown(get('catalogPanel'))

  const isOverSideUi = event =>
    ['catalogPanel', 'itemPanel'].some(id => {
      const el = get(id)
      if (!isShown(el)) return false
      const box = el.getBoundingClientRect()
      return (
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom
      )
    })

  const getPanelTop = () => {
    const panel = get('panel')
    if (!isShown(panel)) return innerHeight
    return panel.getBoundingClientRect().top
  }

  const getHit = event => {
    const x = (event.clientX / innerWidth) * 2 - 1
    const y = 1 - (event.clientY / innerHeight) * 2
    pointer.set(x, y)
    ray.setFromCamera(pointer, camera)
    if (isFirstPerson()) {
      // Walking around: place on whatever floor or ground the crosshair meets, within reach.
      const hit = ray.intersectObjects([...game.floors(), game.ground], false)[0]
      return hit && hit.distance <= reach ? hit : undefined
    }
    const floors = game.floors().filter(mesh => mesh.userData.floor === game.level())
    const floor = ray.intersectObjects(floors, false)[0]
    if (floor) return floor
    return ray.intersectObject(game.ground, false)[0]
  }

  // One grid for catalog placement, Furnish drags and Play pickups (carry.ts). Alt = fine
  // placement (5 cm), otherwise the density cycled with G; indoor floors use quarter cells.
  const snapToGrid = (value, isIndoor, isFine = false) => {
    const cells = isFine ? 20 : (isIndoor ? 4 : 1) * snapDensity
    return Math.round(value * cells) / cells
  }

  // A Play pickup shows the same grid under the carried item while it moves.
  let carryGrid = null
  const showCarryGrid = spot => {
    carryGrid = spot
    if (!spot) return
    placementGrid.position.set(spot.x, spot.surfaceY + 0.06, spot.z)
    placementGrid.scale.setScalar(spot.isIndoor ? 0.25 : 1)
  }

  const getSpot = (hit, grabOffset, isFine = false) => {
    if (!hit) return null
    const storey = isFirstPerson()
      ? hit.object === game.ground
        ? 0
        : (hit.object.userData.floor ?? 0)
      : game.level()
    const indoor = hit.object !== game.ground
    const x = snapToGrid(hit.point.x + (grabOffset?.x ?? 0), indoor, isFine)
    const z = snapToGrid(hit.point.z + (grabOffset?.z ?? 0), indoor, isFine)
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

  const setNeutralPreview = enabled => {
    if (isNeutralPreview === enabled) return
    isNeutralPreview = enabled
    game.previewNeutral?.(enabled)
    syncStyleUi()
  }

  const restoreStyle = (record, style) => {
    if (style && style.slots && Object.keys(style.slots).length > 0) {
      record.style = structuredClone(style)
    } else {
      delete record.style
    }
    const obj = objects.get(record.uid)
    if (obj) applyItemStyle(obj, record.style, game.usesEnvironment !== false)
    if (record === current) syncStyleUi()
    game.save()
  }

  const rememberStyle = (record, before) => {
    const after = record.style ? structuredClone(record.style) : null
    if (JSON.stringify(before) === JSON.stringify(after)) return
    remember(
      () => restoreStyle(record, before),
      () => restoreStyle(record, after)
    )
  }

  const commitStylePreview = () => {
    if (!pendingStyle) return
    const edit = pendingStyle
    pendingStyle = null
    rememberStyle(edit.record, edit.before)
    syncStyleUi()
  }

  const applySlotPatch = (record, slotId, patch) => {
    if (!record.style) record.style = { slots: {} }
    if (!record.style.slots) record.style.slots = {}
    const nextSlot = { ...(record.style.slots[slotId] ?? {}), ...patch }
    for (const k of Object.keys(nextSlot)) {
      if (nextSlot[k] === undefined || nextSlot[k] === null) delete nextSlot[k]
    }
    if (Object.keys(nextSlot).length === 0) delete record.style.slots[slotId]
    else record.style.slots[slotId] = nextSlot
    if (Object.keys(record.style.slots).length === 0) delete record.style
    const obj = objects.get(record.uid)
    if (obj) applyItemStyle(obj, record.style, game.usesEnvironment !== false)
  }

  const previewStyleSlot = (slotId, patch) => {
    if (!current || isUnavailable()) return
    const targetId = slotId || activeStyleSlot
    if (!targetId) return
    if (!pendingStyle || pendingStyle.record !== current || pendingStyle.slotId !== targetId) {
      commitStylePreview()
      pendingStyle = {
        record: current,
        slotId: targetId,
        before: current.style ? structuredClone(current.style) : null
      }
    }
    applySlotPatch(current, targetId, patch)
    syncStyleUi()
  }

  const changeStyleSlot = (slotId, patch) => {
    commitStylePreview()
    if (!current || isUnavailable()) return
    const targetId = slotId || activeStyleSlot
    if (!targetId) return
    const before = current.style ? structuredClone(current.style) : null
    applySlotPatch(current, targetId, patch)
    if (patch.color) recentColors = pushRecentColor(patch.color)
    rememberStyle(current, before)
    syncStyleUi()
  }

  const resetStyleSlot = slotId => {
    commitStylePreview()
    if (!current || isUnavailable()) return
    const targetId = slotId || activeStyleSlot
    if (!targetId || !current.style?.slots?.[targetId]) return
    const before = structuredClone(current.style)
    delete current.style.slots[targetId]
    if (Object.keys(current.style.slots).length === 0) delete current.style
    const obj = objects.get(current.uid)
    if (obj) applyItemStyle(obj, current.style, game.usesEnvironment !== false)
    rememberStyle(current, before)
    syncStyleUi()
  }

  const resetAllStyle = () => {
    commitStylePreview()
    if (!current || isUnavailable() || !current.style) return
    const before = structuredClone(current.style)
    delete current.style
    const obj = objects.get(current.uid)
    if (obj) applyItemStyle(obj, null, game.usesEnvironment !== false)
    rememberStyle(current, before)
    syncStyleUi()
  }

  const selectStyleSlot = slotId => {
    commitStylePreview()
    activeStyleSlot = slotId
    const obj = current ? objects.get(current.uid) : null
    if (obj && inspectorView === 'style') {
      highlightStyleSlot(obj, slotId)
      setTimeout(() => {
        if (inspectorView === 'style') clearSlotHighlight()
      }, 420)
    }
    syncStyleUi()
  }

  const copyStyle = () => {
    if (!current) return
    styleClipboard = current.style ? structuredClone(current.style) : { slots: {} }
    game.toast('Copied style')
    syncStyleUi()
  }

  const pasteStyle = () => {
    if (!current || !styleClipboard || isUnavailable()) return
    commitStylePreview()
    const before = current.style ? structuredClone(current.style) : null
    const obj = objects.get(current.uid)
    const slots = getObjectStyleSlots(obj)
    const pasted = { slots: {} }
    const clipValues = Object.values(styleClipboard.slots ?? {})
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i]
      const src = styleClipboard.slots?.[s.id] ?? clipValues[i % Math.max(1, clipValues.length)]
      if (src) pasted.slots[s.id] = structuredClone(src)
    }
    if (Object.keys(pasted.slots).length > 0) current.style = pasted
    else delete current.style
    if (obj) applyItemStyle(obj, current.style, game.usesEnvironment !== false)
    rememberStyle(current, before)
    syncStyleUi()
    game.toast('Pasted style')
  }

  const saveStylePalette = name => {
    if (!current) return
    const style = current.style ?? { slots: {} }
    savedPalettes = savePaletteEntry(name, style)
    syncStyleUi()
    game.toast('Saved palette')
  }

  const applyStylePalette = palette => {
    if (!current || !palette?.style || isUnavailable()) return
    styleClipboard = structuredClone(palette.style)
    pasteStyle()
  }

  const removeStylePalette = id => {
    savedPalettes = deletePaletteEntry(id)
    syncStyleUi()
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
    commitStylePreview()
    clearSlotHighlight()
    inspectorView = next
    if (next === 'selection') {
      setNightPreview(false)
      setNeutralPreview(false)
    }
    if (next !== 'style') setNeutralPreview(false)
    ui.setInspectorView(next)
    syncStyleUi()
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
    syncStyleUi()
    gizmo.update()
  }

  // ---- Q/E turn and R/F raise a model coming out of the catalog, as they do a selected item:
  // a tap steps, holding keeps going ----

  const ghostKeys = { q: [-1, 0], e: [1, 0], r: [0, 1], f: [0, -1] }
  const ghostLiftStep = 0.2
  const ghostTurnSpeed = 1.9
  const ghostLiftSpeed = 2.4
  const ghostHoldDelay = 0.22
  const heldGhostKeys = new Map()
  let lastGhostFrame = performance.now()

  // The model being placed: an armed stamp or a drag out of the catalog.
  const getGhost = () => stamp ?? (drag?.started && !drag.record ? drag : null)

  const nudgeGhost = (spin, rise) => {
    const ghost = getGhost()
    if (!ghost) return
    ghost.r += spin
    ghost.lift = clamp(ghost.lift + rise, -4, 40)
    if (ghost === stamp) updateStamp()
    else if (drag.lastEvent) updateDrag(drag.lastEvent)
  }

  const holdGhostKeys = () => {
    const now = performance.now()
    const dt = Math.min(0.1, (now - lastGhostFrame) / 1000)
    lastGhostFrame = now
    if (!getGhost()) return heldGhostKeys.clear()
    let spin = 0
    let rise = 0
    for (const [key, age] of heldGhostKeys) {
      heldGhostKeys.set(key, age + dt)
      if (age + dt < ghostHoldDelay) continue
      spin += ghostKeys[key][0] * ghostTurnSpeed * dt
      rise += ghostKeys[key][1] * ghostLiftSpeed * dt
    }
    if (spin || rise) nudgeGhost(spin, rise)
  }

  const update = () => {
    holdGhostKeys()
    if (stamp && !drag && !gesture && isFirstPerson()) {
      // The camera moves as you walk, so re-aim the preview at the crosshair every frame.
      stamp.last = getCrosshair()
      updateStamp()
    }
    const isShowing = !game.isPaused?.() && isOpen && Boolean(current) && !drag?.started
    gizmo.setVisible(isShowing && inspectorView === 'selection')
    const activeSpot = drag?.spot ?? stamp?.spot
    const hasGrid = (Boolean(activeSpot) && !activeSpot.host) || Boolean(carryGrid)
    placementGrid.visible = hasGrid && isGridEnabled && !game.isPaused?.()
    anchorEditor.update()
    if (!isShowing || drag) return
    gizmo.update()
  }

  const selectIfVisible = record => {
    if (!isOpen) return
    const isCurrentFloor = !record || (record.storey ?? 0) === game.level()
    if (isCurrentFloor) showSelection(record)
  }

  // Moves the doors and windows attached to a wall item along with it.
  const followHost = wall => {
    const wallObject = objects.get(wall.uid)
    if (!wallObject) return
    wallObject.updateMatrixWorld(true)
    for (const object of objects.values()) {
      const record = object.userData.record
      if (record?.host !== wall.uid || !record.hostOffset) continue
      const { u, v, d, flip } = record.hostOffset
      const point = wallObject.localToWorld(new T.Vector3(u, v, d))
      const storey = wall.storey || 0
      const level = game.floorAt(point.x, point.z, storey) ?? height(point.x, point.z)
      Object.assign(record, {
        x: point.x,
        z: point.z,
        storey,
        lift: point.y - level,
        r: wallObject.rotation.y + (flip ? Math.PI : 0)
      })
      delete object.userData.pickBounds
      applyTransform(object, record)
    }
  }

  // After an attached opening is lifted, scaled or nudged, keep it on its wall if it still lies
  // flat in it, otherwise let it go.
  const rehost = record => {
    const wallObject = objects.get(record.host)
    const object = objects.get(record.uid)
    const wall = wallObject?.userData.record
    const release = () => {
      delete record.host
      delete record.hostOffset
    }
    if (!wallObject || !object || !wall) return release()
    wallObject.updateMatrixWorld(true)
    const local = wallObject.worldToLocal(object.position.clone())
    const turnGap = (record.r || 0) - (wall.r || 0)
    const size = getWallSize(wall)
    const isOnWall =
      Math.abs(Math.sin(turnGap)) < 0.01 &&
      Math.abs(local.z - (record.hostOffset?.d ?? 0)) < 0.05 &&
      Math.abs(local.x) <= size.width / 2 + 0.5 &&
      local.y > -0.5 &&
      local.y < size.height + 0.5
    if (!isOnWall) return release()
    record.hostOffset = { u: local.x, v: local.y, d: local.z, flip: Math.cos(turnGap) < 0 }
  }

  // After a Play pickup moves items: walls bring their doors and windows along, and a moved
  // door or window stays on its wall only if it still lies flat in it.
  const settleCarried = records => {
    for (const record of records) if (isWallAsset(record.asset)) followHost(record)
    for (const record of records) if (record.host) rehost(record)
    game.walls?.setGhost(null)
    game.walls?.sync()
  }

  // Each frame of a Play pickup (carry.ts): carried walls bring their doors and windows along,
  // and a lone carried door or window snaps onto a wall it is aimed at, with its hole shown,
  // exactly as when it comes out of the catalog. Returns that wall spot, or null.
  const carryFrame = (items, aimX, aimY, isFine) => {
    for (const { record } of items) if (isWallAsset(record.asset)) followHost(record)
    const only = items.length === 1 ? items[0] : null
    let spot = null
    if (only && isOpeningAsset(only.record.asset) && !isFine) {
      pointer.set(aimX, aimY)
      ray.setFromCamera(pointer, camera)
      const extra = { r: only.r, scale: only.record.scale || 1 }
      spot = snapToPanel(only.record.asset, getLocalBox(only.object), extra, only.record.uid, null)
      if (spot) spot.surfaceY = game.floorAt(spot.x, spot.z, spot.storey) ?? height(spot.x, spot.z)
    }
    game.walls?.setGhost(spot?.host, only?.object, only?.record.asset)
    game.walls?.sync()
    return spot
  }

  // A cancelled pickup: put attached openings back with their wall and drop the ghost hole.
  const endCarry = records => {
    for (const record of records) if (isWallAsset(record.asset)) followHost(record)
    game.walls?.setGhost(null)
    game.walls?.sync()
  }

  const restoreTransform = (record, change) => {
    const object = objects.get(record.uid)
    if (!object) return
    Object.assign(record, change)
    delete object.userData.pickBounds
    applyTransform(object, record)
    if (isWallAsset(record.asset)) followHost(record)
    selectIfVisible(record)
    game.save()
  }

  const edit = change => {
    if (!current || isUnavailable()) return
    const record = current
    const before = getTransform(record)
    const after = { ...before, ...change }
    restoreTransform(record, after)
    if (record.host && !('host' in change)) {
      rehost(record)
      after.host = record.host
      after.hostOffset = record.hostOffset
    }
    remember(
      () => restoreTransform(record, before),
      () => restoreTransform(record, after)
    )
  }

  const restoreWall = (record, wall) => {
    if (wall) record.wall = { ...wall }
    else delete record.wall
    selectIfVisible(record)
    game.save()
  }

  // Resizes the selected wall item; its holes are recut to fit.
  const editWall = change => {
    if (!current || !isWallAsset(current.asset) || isUnavailable()) return
    const record = current
    const before = record.wall ? { ...record.wall } : null
    const size = getWallSize(record)
    const after = {
      width: clamp(change.width ?? size.width, 0.3, 6),
      height: clamp(change.height ?? size.height, 0.1, 6)
    }
    if (after.width === size.width && after.height === size.height) return
    restoreWall(record, after)
    remember(
      () => restoreWall(record, before),
      () => restoreWall(record, after)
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

  const place = async (asset, spot, select = true) => {
    if (isUnavailable()) return
    const uid = game.uid()
    const record = {
      uid,
      asset,
      ...spot,
      lift: spot.lift ?? 0,
      r: spot.r ?? 0,
      expanded: true,
      highlands: true
    }
    setBusy(true)
    try {
      await game.add(record)
      game.appendRecord(record)
      rememberPlacement(record)
      emitPlaceFeedback(record)
      if (isOpen && select) showSelection(record)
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
    return { record, distance: result.distance, point: result.point, mesh: result.object }
  }

  const getObject = hit => getObjectHit(hit)?.record ?? null
  const pickObjectHit = event => getObjectHit(getHit(event))
  const pickObject = event => getObject(getHit(event))

  const tap = event => {
    if (stamp) return isUnavailable() ? undefined : placeStamp(event)
    if (isUnavailable()) return
    const objHit = pickObjectHit(event)
    const record = objHit?.record ?? null
    if (!isOpen && record) return game.inspect(record)
    if (!isOpen) return
    if (inspectorView === 'style' && record === current && objHit?.mesh) {
      const obj = objects.get(current.uid)
      const slotId = getSlotIdFromMesh(obj, objHit.mesh)
      if (slotId) selectStyleSlot(slotId)
      return
    }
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
    hideSocketMarker()
    if (preview) game.scene.remove(preview)
    preview = null
    placementGrid.visible = false
    if (hiddenObject) {
      hiddenObject.visible = true
      game.refreshShadows()
    }
    hiddenObject = null
    game.walls?.setGhost(null)
    game.walls?.sync()
    gizmo.show(null)
    document.body.classList.remove('placing')
  }

  const loadPreview = async session => {
    try {
      // A wall being moved keeps its own size in the preview.
      const isWall = session.record && isWallAsset(session.asset)
      const model = isWall ? createWallObject(session.record) : await game.getModel(session.asset)
      if (session !== drag) return
      model.traverse(part => {
        if (!part.isMesh) return
        part.castShadow = false
        part.renderOrder = 12
      })
      session.box = getLocalBox(model)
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

  // ---- Sockets: connectable pieces (walls, floors, rails, stairs…) snap face to face ----

  const socketMarker = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    new T.LineBasicMaterial({ color: 0x9cffb0, depthTest: false, transparent: true })
  )
  socketMarker.renderOrder = 14
  socketMarker.visible = false
  socketMarker.frustumCulled = false
  game.scene.add(socketMarker)

  const hideSocketMarker = () => {
    socketMarker.visible = false
  }

  const collectSocketTargets = (spot, ignoreUid) => {
    const targets = []
    for (const object of objects.values()) {
      const record = object.userData.record
      if (!record || record.uid === ignoreUid || !object.visible) continue
      if ((record.storey || 0) !== (spot.storey || 0)) continue
      if (!isConnectable(record.asset)) continue
      if (Math.hypot(record.x - spot.x, record.z - spot.z) > 10) continue
      const localBox = getLocalBox(object)
      if (!localBox) continue
      targets.push({
        x: record.x,
        z: record.z,
        r: record.r || 0,
        scale: record.scale || 1,
        box: localBox,
        baseY: object.position.y
      })
    }
    return targets
  }

  // Returns the spot, joined to a nearby piece when one is in range. Alt turns sockets off.
  const applySockets = (spot, asset, ghostBox, ignoreUid, isFine) => {
    hideSocketMarker()
    if (spot && !isFine && isOpeningAsset(asset)) {
      // Doors and windows seat themselves in the nearest wall, then slide along it on the grid.
      const wall = game.snapToWall?.(spot.x, spot.z, spot.storey || 0)
      if (!wall) return spot
      const flip = Math.abs(Math.sin(((spot.r || 0) - wall.yaw) / 2)) > Math.SQRT1_2
      return { ...spot, x: wall.x, z: wall.z, r: wall.yaw + (flip ? Math.PI : 0) }
    }
    if (!spot || isFine || !ghostBox || !isConnectable(asset)) return spot
    const hit = snapToSockets(spot, ghostBox, collectSocketTargets(spot, ignoreUid))
    if (!hit) return spot
    const scale = spot.scale || 1
    const level = game.floorAt(hit.x, hit.z, spot.storey || 0) ?? height(hit.x, hit.z)
    const ghostHeight = (ghostBox.max.y - ghostBox.min.y) * scale
    let lift = spot.lift
    // A thin piece (a floor tile) beside something taller sits flush with its top.
    if (ghostHeight <= 0.4 && hit.targetTop > level + 0.05) {
      const flush = hit.targetTop - level - ghostBox.max.y * scale
      if (flush >= 0 && flush <= 6) lift = flush
    }
    const y = level + lift
    const { x1, z1, x2, z2 } = hit.marker
    socketMarker.geometry.setFromPoints([
      new T.Vector3(x1, y + 0.03, z1),
      new T.Vector3(x2, y + 0.03, z2),
      new T.Vector3(x2, y + Math.max(0.1, ghostHeight), z2),
      new T.Vector3(x1, y + Math.max(0.1, ghostHeight), z1),
      new T.Vector3(x1, y + 0.03, z1)
    ])
    socketMarker.visible = true
    return { ...spot, x: hit.x, z: hit.z, r: hit.r, lift }
  }

  // ---- Wall items: a door or window dropped on one attaches to it and cuts it ----

  const wallRay = new T.Ray()
  const wallInverse = new T.Matrix4()
  const wallPoint = new T.Vector3()
  const wallStep = 0.1

  // Follows the pointer ray, so walls off the ground or floating in the air work too.
  const snapToPanel = (asset, box, extra, ignoreUid, hit) => {
    if (!box || box.isEmpty()) return null
    const groundDistance = hit?.distance ?? Infinity
    const maxDistance = isFirstPerson() ? reach : Infinity
    let best = null
    for (const object of objects.values()) {
      const wall = object.userData.record
      if (!object.visible || !isWallAsset(wall?.asset) || wall.uid === ignoreUid) continue
      object.updateMatrixWorld(true)
      wallRay.copy(ray.ray).applyMatrix4(wallInverse.copy(object.matrixWorld).invert())
      if (Math.abs(wallRay.direction.z) < 1e-4) continue
      const along = -wallRay.origin.z / wallRay.direction.z
      if (along <= 0) continue
      wallRay.at(along, wallPoint)
      const size = getWallSize(wall)
      const margin = 0.3
      const isOver =
        Math.abs(wallPoint.x) <= size.width / 2 + margin &&
        wallPoint.y >= -margin &&
        wallPoint.y <= size.height + margin
      if (!isOver) continue
      const distance = object.localToWorld(wallPoint.clone()).distanceTo(ray.ray.origin)
      if (distance > maxDistance || distance > groundDistance + 0.5) continue
      if (best && distance >= best.distance) continue
      best = { object, wall, size, distance, point: wallPoint.clone() }
    }
    if (!best) return null

    const { object, wall, size, point } = best
    const wallTurn = object.rotation.y
    // Keep whichever side the player had the opening facing.
    const flip = Math.cos((extra.r || 0) - wallTurn) < 0
    const f = flip ? -1 : 1
    const share = (extra.scale || 1) / (object.scale.x || 1)
    const halfWidth = ((box.max.x - box.min.x) / 2) * share
    const tall = (box.max.y - box.min.y) * share
    const snapTo = value => Math.round(value / wallStep) * wallStep
    const sideRoom = size.width / 2 - halfWidth
    const center = sideRoom >= 0 ? clamp(snapTo(point.x), -sideRoom, sideRoom) : 0
    const headRoom = size.height - tall
    const bottom =
      asset.opening === 'door' ? 0 : headRoom >= 0 ? clamp(snapTo(point.y - tall / 2), 0, headRoom) : 0
    // The opening's origin in the wall's local space, with its box centred in the wall.
    const u = center - f * ((box.min.x + box.max.x) / 2) * share
    const v = bottom - box.min.y * share
    const d = -f * ((box.min.z + box.max.z) / 2) * share
    const world = object.localToWorld(new T.Vector3(u, v, d))
    const storey = wall.storey || 0
    const level = game.floorAt(world.x, world.z, storey) ?? height(world.x, world.z)
    return {
      x: world.x,
      z: world.z,
      storey,
      r: wallTurn + (flip ? Math.PI : 0),
      lift: world.y - level,
      scale: extra.scale || 1,
      host: wall.uid,
      hostOffset: { u, v, d, flip }
    }
  }

  // Where a dragged or stamped model would go: on a wall item, joined to a nearby piece, or on
  // the grid. `extra` carries the lift, turn and scale it keeps.
  const resolveSpot = (hit, grabOffset, extra, asset, box, ignoreUid, isFine, isFineGrid) => {
    const isOpening = isOpeningAsset(asset)
    if (isOpening && !isFine) {
      const onWall = snapToPanel(asset, box, extra, ignoreUid, hit)
      if (onWall) {
        hideSocketMarker()
        return onWall
      }
    }
    const spot = getSpot(hit, grabOffset, isFineGrid)
    if (!spot) {
      hideSocketMarker()
      return null
    }
    const placed = applySockets({ ...spot, ...extra }, asset, box, ignoreUid, isFine)
    return isOpening ? { ...placed, host: undefined, hostOffset: undefined } : placed
  }

  const showSpot = (spot, hit, asset) => {
    const isOnWall = Boolean(spot?.host)
    placementGrid.visible = Boolean(spot) && !isOnWall && isGridEnabled
    if (spot && !isOnWall) {
      const level = game.floorAt(spot.x, spot.z, spot.storey) ?? height(spot.x, spot.z)
      placementGrid.position.set(spot.x, level + 0.06, spot.z)
      placementGrid.scale.setScalar(hit?.object === game.ground ? 1 : 0.25)
    }
    if (preview) {
      preview.visible = Boolean(spot)
      if (spot) applyTransform(preview, spot)
    }
    game.walls?.setGhost(spot?.host, preview, asset)
    game.walls?.sync()
  }

  // ---- Stamp mode: arm a catalog model, then click to place it again and again ----

  let stamp = null

  const updateStamp = () => {
    if (!stamp || drag || gesture) return
    const last = stamp.last
    const hit = last ? getHit(last) : null
    const extra = { lift: stamp.lift, r: stamp.r, scale: 1 }
    stamp.spot = last
      ? resolveSpot(hit, undefined, extra, stamp.asset, stamp.box, null, last.altKey, last.altKey)
      : null
    if (!last) hideSocketMarker()
    showSpot(stamp.spot, hit, stamp.asset)
  }

  const disarmStamp = () => {
    if (!stamp) return
    stamp = null
    clearPreview()
    ui.setArmed(null)
  }

  const armStamp = async asset => {
    if (isUnavailable()) return
    disarmStamp()
    showSelection(null)
    const session = { asset, r: 0, lift: 0, spot: null, last: null }
    stamp = session
    ui.setArmed(asset)
    document.body.classList.add('placing')
    try {
      const model = await game.getModel(asset)
      if (stamp !== session) return
      model.traverse(part => {
        if (!part.isMesh) return
        part.castShadow = false
        part.renderOrder = 12
      })
      session.box = getLocalBox(model)
      preview = model
      preview.visible = false
      game.scene.add(preview)
      updateStamp()
    } catch (error) {
      console.warn('Preview unavailable', error)
      if (stamp === session) disarmStamp()
      game.toast('This model could not load')
    }
  }

  let isAltDown = false
  const getCrosshair = () => ({ clientX: innerWidth / 2, clientY: innerHeight / 2, altKey: isAltDown })

  const placeStamp = event => {
    if (!stamp) return
    stamp.last = isFirstPerson()
      ? getCrosshair()
      : { clientX: event.clientX, clientY: event.clientY, altKey: event.altKey }
    updateStamp()
    if (!stamp.spot) return game.toast('Move over dry ground or a floor')
    place(stamp.asset, { ...stamp.spot }, false)
  }

  const startDrag = (event, asset, record) => {
    if (drag || isUnavailable()) return
    const wasArmed = !record && stamp?.asset.id === asset.id
    disarmStamp()
    const button = event.currentTarget
    button?.setPointerCapture?.(event.pointerId)
    const boundary = getPanelTop()
    drag = {
      wasArmed,
      asset,
      record,
      button,
      boundary,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      // Q/E and R/F change these while a catalog model is dragged out.
      r: record?.r || 0,
      lift: record?.lift || 0,
      started: false
    }
  }

  const updateDrag = event => {
    if (drag?.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    const delta = Math.hypot(dx, dy)
    const side = usesSidePanel()
    const overUi = side ? isOverSideUi(event) : event.clientY >= drag.boundary
    const isBrowsing = !drag.record && overUi && (side || Math.abs(dx) > Math.abs(dy))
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
    drag.lastEvent = event
    const inside = !overUi && event.clientY > 0
    const hit = inside ? getHit(event) : null
    const extra = { lift: drag.lift, r: drag.r, scale: drag.record?.scale || 1 }
    drag.spot = inside
      ? resolveSpot(hit, drag.grabOffset, extra, drag.asset, drag.box, drag.record?.uid, event.altKey, false)
      : null
    if (!inside) hideSocketMarker()
    gizmo.show(null)
    showSpot(drag.spot, hit, drag.asset)
  }

  const finishDrag = event => {
    if (drag?.id !== event.pointerId) return
    updateDrag(event)
    const session = drag
    drag = null
    clearPreview()
    if (!session.started && session.browsed) return
    if (!session.started && !session.record) {
      if (session.wasArmed) return
      // Mouse: arm the model and follow the cursor. Touch has no hover, so drop at center.
      if (matchMedia('(pointer: fine)').matches) return armStamp(session.asset)
      return dropAtCenter(session.asset)
    }
    if (!session.started && session.record) return showSelection(session.record)
    if (!session.spot) return showSelection(current)
    const hasMoved =
      session.record &&
      (session.spot.x !== session.record.x ||
        session.spot.z !== session.record.z ||
        (session.spot.lift ?? 0) !== (session.record.lift ?? 0) ||
        session.spot.host !== session.record.host)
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
      // Saved items keep a copy of their catalog entry; bring their opening tags up to date.
      const byId = new Map(data.assets.map(asset => [asset.id, asset]))
      for (const object of objects.values()) {
        const asset = object.userData.record?.asset
        const source = asset && byId.get(asset.id)
        if (!source || source === asset) continue
        if (source.opening) asset.opening = source.opening
        else delete asset.opening
        if (source.cut) asset.cut = source.cut
        else delete asset.cut
      }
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
    if (object && isWallAsset(current.asset)) followHost(current)
    showSelection(current)
  }

  const toggle = () => {
    const opening = !isOpen
    if (gesture) stopGesture({ pointerId: gesture.id })
    drag = null
    disarmStamp()
    clearPreview()
    showSelection(null)
    isOpen = opening
    ui.setOpen(opening)
    document.body.classList.toggle('building', opening)
    if (!opening) {
      ui.closeSearch()
      return
    }
    if (!hasShownPlaceHint) game.toast('Pick a model, aim the crosshair and click to place')
    hasShownPlaceHint = true
    if (!requested) loadCatalog()
  }

  const beginGesture = event => {
    const canEdit =
      event.button === 0 &&
      isOpen &&
      !stamp &&
      !drag &&
      !gesture &&
      inspectorView === 'selection' &&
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
    if (isWallAsset(current.asset)) followHost(current)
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

  game.surface.addEventListener('pointermove', event => {
    if (!stamp || drag || gesture || event.pointerType === 'touch' || isFirstPerson()) return
    stamp.last = { clientX: event.clientX, clientY: event.clientY, altKey: event.altKey }
    updateStamp()
  })
  game.surface.addEventListener('pointerleave', () => {
    if (!stamp) return
    stamp.last = null
    updateStamp()
  })
  game.surface.addEventListener('contextmenu', event => {
    if (!stamp) return
    event.preventDefault()
    disarmStamp()
  })

  window.addEventListener(
    'keydown',
    event => {
      isAltDown = event.altKey
      if (!isOpen) return
      const target = event.target
      if (target?.matches?.('input, select, textarea, [contenteditable], z-input')) return
      const key = event.key.toLowerCase()
      if (ghostKeys[key] && getGhost()) {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (event.repeat) return
        heldGhostKeys.set(key, 0)
        const [spin, rise] = ghostKeys[key]
        nudgeGhost(spin * turn, rise * ghostLiftStep)
        return
      }
      if (stamp) {
        if (key === 'escape') {
          event.preventDefault()
          event.stopImmediatePropagation()
          disarmStamp()
        } else if (key === 'g') {
          cycleSnap()
          updateStamp()
        }
        return
      }
      if (key === 'g') cycleSnap()
      if (current && (key === 'delete' || key === 'backspace')) {
        event.preventDefault()
        event.stopImmediatePropagation()
        remove()
      }
    },
    true
  )

  window.addEventListener('keyup', event => {
    isAltDown = event.altKey
    heldGhostKeys.delete(event.key.toLowerCase())
  })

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
      // A copied door or window stays on the wall only if the offset left it flat in it.
      if (record.host) rehost(record)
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
    armStamp,
    disarmStamp,
    cycleSnap,
    setSnapDensity,
    snapToGrid,
    showCarryGrid,
    settleCarried,
    carryFrame,
    endCarry,
    editCurrent: edit,
    editWall,
    duplicate,
    resetTransform,
    remove,
    changeCurrentAsset: asset => changeAsset(current, asset),
    previewLight,
    changeLight,
    commitLightPreview,
    setInspectorView,
    toggleNightPreview: () => setNightPreview(!isNightPreview),
    toggleNeutralPreview: () => setNeutralPreview(!isNeutralPreview),
    resetAnchor,
    selectStyleSlot,
    previewStyleSlot,
    changeStyleSlot,
    commitStylePreview,
    resetStyleSlot,
    resetAllStyle,
    copyStyle,
    pasteStyle,
    saveStylePalette,
    applyStylePalette,
    removeStylePalette,
    ensureCatalog: () => {
      if (!requested) loadCatalog()
    },
    isOpen: () => isOpen
  }
}
