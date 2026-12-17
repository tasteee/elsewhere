import * as T from 'three/webgpu'
import { height, land } from './landscape.js'
import { getLocalBox } from './motion.js'
import { orbit } from './controls.js'
import type { PlaySelection } from '../state/game.svelte'

const HOLD_DELAY_MS = 380
const HOLD_MOVE_TOLERANCE_PX = 8
const DRAG_COMMIT_PX = 12
const WALK_COMMIT_METERS = 0.45
const MAX_PICKUP_DISTANCE = 22
const MIN_CARRY_DISTANCE = 1.6
const MAX_CARRY_DISTANCE = 12
const FALLBACK_CARRY_DISTANCE = 6
const EDGE_TURN_ZONE = 0.12
const EDGE_TURN_SPEED = 2.1
const ROTATE_STEP = Math.PI / 12
const ROTATE_HOLD_SPEED = 1.9
const LIFT_STEP = 0.2
const LIFT_HOLD_SPEED = 2.4
const MIN_LIFT = -1.5
const MAX_LIFT = 12
const KEY_REPEAT_DELAY = 0.22

export interface CarryControllerOptions {
  scene: T.Scene
  camera: T.Camera
  surface: HTMLElement
  avatar: T.Object3D
  ground: T.Object3D
  objects: Map<string, T.Object3D>
  getFloors: () => T.Object3D[]
  floorAt: (x: number, z: number, storey: number) => number | undefined
  pickObjectHit: (event: PointerEvent) => { record: any; distance: number; point: T.Vector3 } | null
  isEnabled: () => boolean
  cancelCamera: () => void
  cancelInteraction: () => void
  onSuppressedChange: () => void
  onCommit: (items: Array<{ object: T.Object3D; record: any }>) => void
  cloneItems: (records: any[]) => Promise<Array<{ object: T.Object3D; record: any }>>
  removeItems: (items: Array<{ object: T.Object3D; record: any }>) => void
  onSelectionChange?: (selection: PlaySelection | null) => void
  emitRing?: (x: number, y: number, z: number, radius: number) => void
  // The placement grid shared with the catalog (builder.js): snapping, its guide and G to cycle.
  snapToGrid?: (value: number, isIndoor: boolean, isFine: boolean) => number
  showGrid?: (spot: { x: number; z: number; surfaceY: number; isIndoor: boolean } | null) => void
  cycleSnap?: () => void
}

interface PendingHold {
  pointerId: number
  startX: number
  startY: number
  clientX: number
  clientY: number
  record: any
  object: T.Object3D
  timer: ReturnType<typeof setTimeout>
}

interface ItemOrigin {
  x: number
  z: number
  r: number
  storey: number
  lift: number
  y: number
}

interface SelectedItem {
  record: any
  object: T.Object3D
  targetX: number
  targetZ: number
  targetStorey: number
  surfaceY: number
  rotation: number
  lift: number
  visualPos: T.Vector3
  ringRadius: number
  ringMesh: T.Mesh
  ringHitMesh: T.Mesh
  stemLine: T.Line
  stemPositions: Float32Array
  grabOrigin?: ItemOrigin
}

interface RingRotateSession {
  pointerId: number
  lastX: number
  origins: Map<SelectedItem, ItemOrigin>
}

interface GrabSession {
  pointerId: number
  anchor: SelectedItem
  pickupClientX: number
  pickupClientY: number
  pickupPlayerX: number
  pickupPlayerZ: number
  lastLookX: number
  lastLookY: number
  pointerX: number
  pointerY: number
  aimNdcX: number
  aimNdcY: number
  minDist: number
  maxDist: number
  hasMoved: boolean
  isCloneGrab: boolean
}

interface PendingShiftAction {
  pointerId: number
  startX: number
  startY: number
  clientX: number
  clientY: number
  startPlayerX: number
  startPlayerZ: number
  item: SelectedItem
}

const normalizeDegrees = (rad: number) => {
  const deg = Math.round(((rad * 180) / Math.PI) % 360)
  return deg < 0 ? deg + 360 : deg
}

export const createCarryController = (opts: CarryControllerOptions) => {
  const {
    scene,
    camera,
    surface,
    avatar,
    ground,
    objects,
    getFloors,
    floorAt,
    pickObjectHit,
    isEnabled,
    cancelCamera,
    cancelInteraction,
    onSuppressedChange,
    onCommit,
    cloneItems,
    removeItems,
    onSelectionChange,
    emitRing,
    snapToGrid,
    showGrid,
    cycleSnap
  } = opts
  let isFineHeld = false

  const ray = new T.Raycaster()
  const pointerNdc = new T.Vector2()
  const forwardDir = new T.Vector3()
  const projectedBase = new T.Vector3()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  // Shared geometry/materials for per-item selection rings and vertical plumb lines.
  const ringGeometry = new T.RingGeometry(0.86, 1, 40)
  ringGeometry.rotateX(-Math.PI / 2)
  const ringHitGeometry = new T.RingGeometry(0.65, 1.32, 32)
  ringHitGeometry.rotateX(-Math.PI / 2)
  const ringMaterial = new T.MeshBasicMaterial({
    color: '#fdf6cd',
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    toneMapped: false
  })
  const ringHoverMaterial = new T.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    toneMapped: false
  })
  const ringHitMaterial = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: T.DoubleSide
  })
  const stemMaterial = new T.LineBasicMaterial({
    color: '#fdf6cd',
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    toneMapped: false
  })

  let pendingHold: PendingHold | null = null
  let pendingShift: PendingShiftAction | null = null
  let isCloning = false
  const selectedItems: SelectedItem[] = []
  const selectedObjectsSet = new Set<T.Object3D>()
  let grab: GrabSession | null = null
  let ringRotate: RingRotateSession | null = null
  let hoveredRingItem: SelectedItem | null = null
  const heldKeys = new Map<string, number>()
  let dirtySave = false

  const findSelected = (uid: string) => selectedItems.find(item => item.record.uid === uid)

  const createItemGuides = (ringRadius: number) => {
    const ringMesh = new T.Mesh(ringGeometry, ringMaterial)
    ringMesh.scale.setScalar(ringRadius)
    ringMesh.renderOrder = 3
    scene.add(ringMesh)

    const ringHitMesh = new T.Mesh(ringHitGeometry, ringHitMaterial)
    ringHitMesh.scale.setScalar(ringRadius)
    scene.add(ringHitMesh)

    const stemPositions = new Float32Array(6)
    const stemGeometry = new T.BufferGeometry()
    stemGeometry.setAttribute('position', new T.BufferAttribute(stemPositions, 3))
    const stemLine = new T.Line(stemGeometry, stemMaterial)
    stemLine.visible = false
    stemLine.renderOrder = 3
    scene.add(stemLine)

    return { ringMesh, ringHitMesh, stemLine, stemPositions }
  }

  const disposeItemGuides = (item: SelectedItem) => {
    if (hoveredRingItem === item) hoveredRingItem = null
    scene.remove(item.ringMesh)
    scene.remove(item.ringHitMesh)
    scene.remove(item.stemLine)
    item.stemLine.geometry.dispose()
  }

  const pickSelectedRing = (clientX: number, clientY: number): SelectedItem | null => {
    if (selectedItems.length === 0) return null
    pointerNdc.set(
      (clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      1 - (clientY / Math.max(1, window.innerHeight)) * 2
    )
    ray.setFromCamera(pointerNdc, camera)
    const hitMeshes = selectedItems.map(item => item.ringHitMesh)
    const hit = ray.intersectObjects(hitMeshes, false)[0]
    if (!hit) return null
    return selectedItems.find(item => item.ringHitMesh === hit.object) ?? null
  }

  const setHoveredRing = (item: SelectedItem | null) => {
    if (hoveredRingItem === item) return
    if (hoveredRingItem) hoveredRingItem.ringMesh.material = ringMaterial
    hoveredRingItem = item
    if (hoveredRingItem) hoveredRingItem.ringMesh.material = ringHoverMaterial
    if (!grab && !ringRotate) setCursor(hoveredRingItem ? 'ew-resize' : '')
  }

  const emitSelection = () => {
    if (!onSelectionChange) return
    if (selectedItems.length === 0) {
      onSelectionChange(null)
      return
    }
    const primary = selectedItems[0]
    const asset = primary.record.asset
    const name =
      selectedItems.length === 1
        ? asset?.name || asset?.id || 'Item'
        : `${selectedItems.length} items`
    const hasAnyLift = selectedItems.some(item => Math.abs(item.lift) >= 0.01)
    const displayLift = hasAnyLift
      ? Math.round((selectedItems.reduce((sum, item) => sum + item.lift, 0) / selectedItems.length) * 100) / 100
      : 0
    onSelectionChange({
      uid: primary.record.uid,
      name,
      count: selectedItems.length,
      lift: displayLift,
      rotationDeg: normalizeDegrees(primary.rotation),
      isCarrying: Boolean(grab?.hasMoved)
    })
  }

  const clearPendingHold = () => {
    if (!pendingHold) return
    clearTimeout(pendingHold.timer)
    pendingHold = null
  }

  const setCursor = (value: string) => {
    surface.style.cursor = value
  }

  const measureRingRadius = (object: T.Object3D) => {
    const box = getLocalBox(object)
    if (box.isEmpty()) return 0.75
    const size = box.getSize(new T.Vector3()).multiplyScalar(object.scale.x)
    return T.MathUtils.clamp(Math.hypot(size.x, size.z) * 0.42, 0.45, 2.4)
  }

  const updateGuides = (item: SelectedItem) => {
    const groundY = item.surfaceY + 0.05
    item.ringMesh.position.set(item.targetX, groundY, item.targetZ)
    item.ringMesh.visible = true
    item.ringHitMesh.position.set(item.targetX, groundY, item.targetZ)
    item.ringHitMesh.updateMatrixWorld(true)

    const itemY = item.visualPos.y
    const showStem = Math.abs(itemY - groundY) > 0.08
    item.stemLine.visible = showStem
    if (showStem) {
      const pos = item.stemPositions
      pos[0] = item.visualPos.x
      pos[1] = groundY
      pos[2] = item.visualPos.z
      pos[3] = item.visualPos.x
      pos[4] = itemY
      pos[5] = item.visualPos.z
      item.stemLine.geometry.attributes.position.needsUpdate = true
    }
  }

  const syncItem = (item: SelectedItem, snapVisual: boolean) => {
    const { record, object } = item
    record.x = item.targetX
    record.z = item.targetZ
    record.storey = item.targetStorey
    record.r = item.rotation
    record.lift = item.lift
    if (snapVisual) {
      const y = item.surfaceY + item.lift
      item.visualPos.set(record.x, y, record.z)
      object.position.copy(item.visualPos)
    }
    object.rotation.y = item.rotation
    object.updateMatrixWorld(true)
    updateGuides(item)
  }

  const commitAll = () => {
    if (selectedItems.length === 0) return
    const snap = !grab?.hasMoved
    for (const item of selectedItems) syncItem(item, snap)
    onCommit(selectedItems.map(item => ({ object: item.object, record: item.record })))
    dirtySave = false
    emitSelection()
  }

  const getGroupCentroid = () => {
    let sumX = 0
    let sumZ = 0
    for (const item of selectedItems) {
      sumX += item.targetX
      sumZ += item.targetZ
    }
    const inv = 1 / Math.max(1, selectedItems.length)
    return { x: sumX * inv, z: sumZ * inv }
  }

  const resolveAimSpot = (ndcX: number, ndcY: number, minDist: number, maxDist: number) => {
    pointerNdc.set(ndcX, ndcY)
    ray.setFromCamera(pointerNdc, camera)

    const targets: T.Object3D[] = [...getFloors(), ground]
    const hit = ray.intersectObjects(targets, false)[0]

    let x = 0
    let z = 0
    let storey = 0
    const isIndoor = Boolean(hit && hit.object !== ground)

    if (hit) {
      const dx = hit.point.x - avatar.position.x
      const dz = hit.point.z - avatar.position.z
      const dist = Math.hypot(dx, dz)
      if (dist > maxDist) {
        const ratio = maxDist / dist
        x = avatar.position.x + dx * ratio
        z = avatar.position.z + dz * ratio
      } else if (dist < minDist && dist > 0.001) {
        const ratio = minDist / dist
        x = avatar.position.x + dx * ratio
        z = avatar.position.z + dz * ratio
      } else {
        x = hit.point.x
        z = hit.point.z
      }
      if (hit.object !== ground) {
        storey = Number(hit.object.userData.floor) || 0
      }
    } else {
      camera.getWorldDirection(forwardDir)
      forwardDir.y = 0
      if (forwardDir.lengthSq() < 0.0001) forwardDir.set(0, 0, -1)
      else forwardDir.normalize()
      x = avatar.position.x + forwardDir.x * FALLBACK_CARRY_DISTANCE
      z = avatar.position.z + forwardDir.z * FALLBACK_CARRY_DISTANCE
      storey = 0
    }

    if (snapToGrid) {
      x = snapToGrid(x, isIndoor, isFineHeld)
      z = snapToGrid(z, isIndoor, isFineHeld)
    }

    const indoorFloor = floorAt(x, z, storey)
    const isValid = storey > 0 ? indoorFloor !== undefined : indoorFloor !== undefined || land(x, z)
    const surfaceY = indoorFloor ?? height(x, z)
    return { x, z, storey: indoorFloor !== undefined ? storey : 0, surfaceY, isValid, isIndoor }
  }

  const startGrabOnItem = (
    anchor: SelectedItem,
    pointerId: number,
    clientX: number,
    clientY: number,
    isCloneGrab = false
  ) => {
    cancelCamera()
    cancelInteraction()
    // Project the anchor item's base onto the screen so the grab starts with zero jump.
    projectedBase.set(anchor.targetX, anchor.surfaceY, anchor.targetZ).project(camera)
    const isBaseInFront = projectedBase.z >= -1 && projectedBase.z <= 1
    const aimNdcX = isBaseInFront
      ? T.MathUtils.clamp(projectedBase.x, -0.88, 0.88)
      : (clientX / Math.max(1, window.innerWidth)) * 2 - 1
    const aimNdcY = isBaseInFront
      ? T.MathUtils.clamp(projectedBase.y, -0.88, 0.88)
      : 1 - (clientY / Math.max(1, window.innerHeight)) * 2
    const initialDist = Math.hypot(
      anchor.targetX - avatar.position.x,
      anchor.targetZ - avatar.position.z
    )

    for (const item of selectedItems) {
      item.grabOrigin = {
        x: item.targetX,
        z: item.targetZ,
        r: item.rotation,
        storey: item.targetStorey,
        lift: item.lift,
        y: item.object.position.y
      }
      item.object.userData.suppressed = true
    }

    grab = {
      pointerId,
      anchor,
      pickupClientX: clientX,
      pickupClientY: clientY,
      pickupPlayerX: avatar.position.x,
      pickupPlayerZ: avatar.position.z,
      lastLookX: clientX,
      lastLookY: clientY,
      pointerX: clientX,
      pointerY: clientY,
      aimNdcX,
      aimNdcY,
      minDist: Math.min(MIN_CARRY_DISTANCE, Math.max(0.6, initialDist)),
      maxDist: Math.max(MAX_CARRY_DISTANCE, initialDist),
      hasMoved: isCloneGrab,
      isCloneGrab
    }

    onSuppressedChange()
    setCursor('grabbing')
    emitSelection()
  }

  const endGrab = (shouldCommit: boolean) => {
    const activeGrab = grab
    if (!activeGrab) return
    const { hasMoved, anchor, isCloneGrab } = activeGrab
    grab = null
    setCursor('')
    showGrid?.(null)

    for (const item of selectedItems) {
      item.object.userData.suppressed = false
    }

    if (shouldCommit && hasMoved) {
      for (const item of selectedItems) {
        item.grabOrigin = undefined
        syncItem(item, true)
      }
      onSuppressedChange()
      onCommit(selectedItems.map(item => ({ object: item.object, record: item.record })))
      dirtySave = false
      navigator.vibrate?.(8)
      emitRing?.(anchor.targetX, anchor.surfaceY + 0.05, anchor.targetZ, anchor.ringRadius)
      emitSelection()
      return
    }

    if (!shouldCommit) {
      if (isCloneGrab) {
        const toRemove = selectedItems.map(item => ({ object: item.object, record: item.record }))
        for (const item of selectedItems) disposeItemGuides(item)
        selectedItems.length = 0
        selectedObjectsSet.clear()
        removeItems(toRemove)
        onSuppressedChange()
        emitSelection()
        return
      }
      for (const item of selectedItems) {
        const origin = item.grabOrigin
        item.grabOrigin = undefined
        if (!origin) continue
        item.targetX = origin.x
        item.targetZ = origin.z
        item.targetStorey = origin.storey
        item.rotation = origin.r
        item.lift = origin.lift
        item.surfaceY = origin.y - origin.lift
        syncItem(item, true)
      }
      onSuppressedChange()
      emitSelection()
      return
    }

    for (const item of selectedItems) {
      item.grabOrigin = undefined
      syncItem(item, true)
    }
    onSuppressedChange()
    emitSelection()
  }

  const beginCloneGrab = async (action: PendingShiftAction, clientX: number, clientY: number) => {
    if (isCloning || selectedItems.length === 0) return
    isCloning = true
    const anchorIndex = Math.max(0, selectedItems.indexOf(action.item))
    const sourceRecords = selectedItems.map(item => item.record)
    let pointerReleased = false
    const onEarlyUp = (event: PointerEvent) => {
      if (event.pointerId === action.pointerId) pointerReleased = true
    }
    window.addEventListener('pointerup', onEarlyUp, { once: true })
    window.addEventListener('pointercancel', onEarlyUp, { once: true })

    try {
      const clones = await cloneItems(sourceRecords)
      if (pointerReleased || !isEnabled() || clones.length === 0) {
        if (clones.length > 0) removeItems(clones)
        return
      }
      // Leave originals in place and transfer selection to the newly cloned items.
      for (const item of selectedItems) {
        item.object.userData.suppressed = false
        disposeItemGuides(item)
      }
      selectedItems.length = 0
      selectedObjectsSet.clear()

      for (const { record, object } of clones) {
        addSelectedItem(record, object)
      }
      const clonedAnchor = selectedItems[anchorIndex] ?? selectedItems[0]
      if (clonedAnchor) {
        startGrabOnItem(clonedAnchor, action.pointerId, clientX, clientY, true)
      }
    } catch (error) {
      console.error('Failed to clone selected items', error)
    } finally {
      window.removeEventListener('pointerup', onEarlyUp)
      window.removeEventListener('pointercancel', onEarlyUp)
      isCloning = false
    }
  }

  const addSelectedItem = (record: any, object: T.Object3D): SelectedItem => {
    const existing = findSelected(record.uid)
    if (existing) return existing
    const lift = Number(record.lift) || 0
    const baseY = object.position.y - lift
    const ringRadius = measureRingRadius(object)
    const { ringMesh, ringHitMesh, stemLine, stemPositions } = createItemGuides(ringRadius)

    const item: SelectedItem = {
      record,
      object,
      targetX: record.x,
      targetZ: record.z,
      targetStorey: record.storey || 0,
      surfaceY: baseY,
      rotation: record.r || 0,
      lift,
      visualPos: object.position.clone(),
      ringRadius,
      ringMesh,
      ringHitMesh,
      stemLine,
      stemPositions
    }
    selectedItems.push(item)
    selectedObjectsSet.add(object)
    updateGuides(item)
    navigator.vibrate?.(10)
    emitRing?.(record.x, baseY + 0.05, record.z, ringRadius)
    return item
  }

  const removeSelectedItem = (uid: string) => {
    const index = selectedItems.findIndex(item => item.record.uid === uid)
    if (index === -1) return
    const [item] = selectedItems.splice(index, 1)
    selectedObjectsSet.delete(item.object)
    item.object.userData.suppressed = false
    disposeItemGuides(item)
    onSuppressedChange()
    emitSelection()
  }

  const startRingRotate = (pointerId: number, clientX: number, ringItem: SelectedItem) => {
    cancelCamera()
    cancelInteraction()
    setHoveredRing(ringItem)
    const origins = new Map<SelectedItem, ItemOrigin>()
    for (const item of selectedItems) {
      origins.set(item, {
        x: item.targetX,
        z: item.targetZ,
        r: item.rotation,
        storey: item.targetStorey,
        lift: item.lift,
        y: item.object.position.y
      })
    }
    ringRotate = { pointerId, lastX: clientX, origins }
    setCursor('ew-resize')
  }

  const endRingRotate = (shouldCommit: boolean) => {
    const session = ringRotate
    if (!session) return
    ringRotate = null
    setHoveredRing(null)
    setCursor('')

    if (shouldCommit) {
      onSuppressedChange()
      commitAll()
      return
    }
    for (const [item, origin] of session.origins) {
      item.targetX = origin.x
      item.targetZ = origin.z
      item.targetStorey = origin.storey
      item.rotation = origin.r
      item.lift = origin.lift
      item.surfaceY = origin.y - origin.lift
      syncItem(item, true)
    }
    onSuppressedChange()
    emitSelection()
  }

  const deselect = () => {
    clearPendingHold()
    pendingShift = null
    heldKeys.clear()
    setHoveredRing(null)
    if (selectedItems.length === 0) return
    if (ringRotate) {
      endRingRotate(false)
    }
    if (grab) {
      endGrab(false)
    } else if (dirtySave) {
      commitAll()
    }
    for (const item of selectedItems) {
      item.object.userData.suppressed = false
      disposeItemGuides(item)
    }
    selectedItems.length = 0
    selectedObjectsSet.clear()
    setCursor('')
    onSuppressedChange()
    emitSelection()
  }

  const beginLongPressSelect = () => {
    const hold = pendingHold
    pendingHold = null
    if (!hold || !isEnabled()) return
    const currentObject = objects.get(hold.record.uid)
    if (!currentObject || !currentObject.visible) return
    if (selectedItems.length > 0 && !findSelected(hold.record.uid)) {
      deselect()
    }
    const item = addSelectedItem(hold.record, currentObject)
    startGrabOnItem(item, hold.pointerId, hold.clientX, hold.clientY)
  }

  const applyGroupRotation = (radians: number) => {
    if (selectedItems.length === 0) return
    if (selectedItems.length === 1) {
      const item = selectedItems[0]
      item.rotation += radians
      syncItem(item, !grab?.hasMoved)
      return
    }
    const center = getGroupCentroid()
    const cos = Math.cos(radians)
    const sin = Math.sin(radians)
    for (const item of selectedItems) {
      const relX = item.targetX - center.x
      const relZ = item.targetZ - center.z
      const nextX = center.x + relX * cos + relZ * sin
      const nextZ = center.z - relX * sin + relZ * cos
      const indoorFloor = floorAt(nextX, nextZ, item.targetStorey)
      const isValid =
        item.targetStorey > 0 ? indoorFloor !== undefined : indoorFloor !== undefined || land(nextX, nextZ)
      if (isValid) {
        item.targetX = nextX
        item.targetZ = nextZ
        item.surfaceY = indoorFloor ?? height(nextX, nextZ)
      }
      item.rotation += radians
      // Keep grabOrigin offsets consistent when rotating mid-carry.
      if (grab && item.grabOrigin) {
        item.grabOrigin.x = item.targetX
        item.grabOrigin.z = item.targetZ
      }
      syncItem(item, !grab?.hasMoved)
    }
  }

  const rotateBy = (radians: number, shouldSave = true) => {
    if (selectedItems.length === 0) return false
    applyGroupRotation(radians)
    onSuppressedChange()
    if (shouldSave) {
      onCommit(selectedItems.map(item => ({ object: item.object, record: item.record })))
      dirtySave = false
    } else {
      dirtySave = true
    }
    emitSelection()
    return true
  }

  const liftBy = (delta: number, shouldSave = true) => {
    if (selectedItems.length === 0) return false
    for (const item of selectedItems) {
      item.lift = T.MathUtils.clamp(item.lift + delta, MIN_LIFT, MAX_LIFT)
      syncItem(item, !grab?.hasMoved)
    }
    onSuppressedChange()
    if (shouldSave) {
      onCommit(selectedItems.map(item => ({ object: item.object, record: item.record })))
      dirtySave = false
    } else {
      dirtySave = true
    }
    emitSelection()
    return true
  }

  const resetLift = () => {
    if (selectedItems.length === 0) return false
    let changed = false
    for (const item of selectedItems) {
      if (Math.abs(item.lift) < 0.001) continue
      item.lift = 0
      syncItem(item, !grab?.hasMoved)
      changed = true
    }
    if (!changed) return false
    onSuppressedChange()
    onCommit(selectedItems.map(item => ({ object: item.object, record: item.record })))
    dirtySave = false
    emitSelection()
    return true
  }

  const cancel = () => {
    deselect()
  }

  // Quick-click on empty ground deselects; Shift+click misses do not wipe selection.
  const handleTap = (event: PointerEvent) => {
    if (selectedItems.length === 0 || grab || ringRotate) return false
    if (event.shiftKey) return true
    if (pickSelectedRing(event.clientX, event.clientY)) return true
    const hit = pickObjectHit(event)
    if (hit && findSelected(hit.record.uid)) return true
    deselect()
    return true
  }

  const onSurfacePointerDown = (event: PointerEvent) => {
    if (event.button === 2 && (grab || ringRotate)) {
      event.preventDefault()
      if (ringRotate) endRingRotate(false)
      else endGrab(false)
      return
    }
    if (event.button !== 0 || pendingHold || pendingShift || grab || ringRotate || isCloning || !isEnabled()) return

    // Dragging a selected item's ground ring rotates the item (or selected group) left/right.
    if (selectedItems.length > 0 && !event.shiftKey) {
      const ringItem = pickSelectedRing(event.clientX, event.clientY)
      if (ringItem) {
        startRingRotate(event.pointerId, event.clientX, ringItem)
        return
      }
    }

    const hit = pickObjectHit(event)

    // With at least one item selected:
    // - Shift+Click an unselected item adds it to the selection.
    // - Shift+Mousedown on an already-selected item (or its ring): drag or walk to clone the group, or quick-release to toggle off.
    if (selectedItems.length > 0 && event.shiftKey) {
      const existing =
        (hit && hit.distance <= MAX_PICKUP_DISTANCE ? findSelected(hit.record.uid) : null) ??
        pickSelectedRing(event.clientX, event.clientY)
      if (existing) {
        cancelCamera()
        cancelInteraction()
        pendingShift = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          clientX: event.clientX,
          clientY: event.clientY,
          startPlayerX: avatar.position.x,
          startPlayerZ: avatar.position.z,
          item: existing
        }
        return
      }
      if (hit && hit.distance <= MAX_PICKUP_DISTANCE) {
        const object = objects.get(hit.record.uid)
        if (object && object.visible) {
          cancelCamera()
          cancelInteraction()
          addSelectedItem(hit.record, object)
          emitSelection()
          return
        }
      }
      return
    }

    if (!hit || hit.distance > MAX_PICKUP_DISTANCE) return
    const object = objects.get(hit.record.uid)
    if (!object || !object.visible) return

    // Already selected: grab the whole selection immediately without long-press!
    const existing = findSelected(hit.record.uid)
    if (existing) {
      startGrabOnItem(existing, event.pointerId, event.clientX, event.clientY)
      return
    }

    pendingHold = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      clientX: event.clientX,
      clientY: event.clientY,
      record: hit.record,
      object,
      timer: setTimeout(beginLongPressSelect, HOLD_DELAY_MS)
    }
  }

  const onWindowPointerMove = (event: PointerEvent) => {
    isFineHeld = event.altKey
    if (pendingHold && event.pointerId === pendingHold.pointerId) {
      pendingHold.clientX = event.clientX
      pendingHold.clientY = event.clientY
      const moved = Math.hypot(
        event.clientX - pendingHold.startX,
        event.clientY - pendingHold.startY
      )
      if (moved > HOLD_MOVE_TOLERANCE_PX) clearPendingHold()
    }

    if (pendingShift && event.pointerId === pendingShift.pointerId) {
      pendingShift.clientX = event.clientX
      pendingShift.clientY = event.clientY
      const moved = Math.hypot(
        event.clientX - pendingShift.startX,
        event.clientY - pendingShift.startY
      )
      if (moved > 5) {
        const action = pendingShift
        pendingShift = null
        beginCloneGrab(action, event.clientX, event.clientY)
        return
      }
    }

    if (ringRotate && event.pointerId === ringRotate.pointerId) {
      const dx = event.clientX - ringRotate.lastX
      ringRotate.lastX = event.clientX
      const radians = (dx * Math.PI * 2) / Math.max(420, window.innerWidth * 0.55)
      if (Math.abs(radians) > 0.0001) {
        applyGroupRotation(radians)
        dirtySave = true
        emitSelection()
      }
      return
    }

    if (!grab && !pendingHold && !pendingShift && selectedItems.length > 0 && isEnabled()) {
      setHoveredRing(pickSelectedRing(event.clientX, event.clientY))
    }

    if (!grab || event.pointerId !== grab.pointerId) return
    grab.pointerX = event.clientX
    grab.pointerY = event.clientY

    const stepX = event.clientX - grab.lastLookX
    const stepY = event.clientY - grab.lastLookY
    grab.lastLookX = event.clientX
    grab.lastLookY = event.clientY

    const moved = Math.hypot(
      event.clientX - grab.pickupClientX,
      event.clientY - grab.pickupClientY
    )
    if (moved > DRAG_COMMIT_PX && !grab.hasMoved) {
      grab.hasMoved = true
      emitSelection()
    }

    if (grab.hasMoved) {
      const sensitivity = Math.PI / Math.max(360, Math.min(window.innerWidth, window.innerHeight))
      orbit.yaw -= stepX * sensitivity
      orbit.pitch = Math.max(-1.35, Math.min(1.35, orbit.pitch - stepY * sensitivity))
    }
  }

  const onWindowPointerUp = (event: PointerEvent) => {
    if (pendingHold && event.pointerId === pendingHold.pointerId) {
      clearPendingHold()
    }
    if (pendingShift && event.pointerId === pendingShift.pointerId) {
      const action = pendingShift
      pendingShift = null
      removeSelectedItem(action.item.record.uid)
    }
    if (ringRotate && event.pointerId === ringRotate.pointerId) {
      endRingRotate(true)
    }
    if (grab && event.pointerId === grab.pointerId) {
      endGrab(true)
    }
  }

  const onWindowPointerCancel = (event: PointerEvent) => {
    if (pendingHold && event.pointerId === pendingHold.pointerId) {
      clearPendingHold()
    }
    if (pendingShift && event.pointerId === pendingShift.pointerId) {
      pendingShift = null
    }
    if (ringRotate && event.pointerId === ringRotate.pointerId) {
      endRingRotate(false)
    }
    if (grab && event.pointerId === grab.pointerId) {
      endGrab(false)
    }
  }

  const onContextMenu = (event: MouseEvent) => {
    if (!grab && !ringRotate) return
    event.preventDefault()
    if (ringRotate) endRingRotate(false)
    else endGrab(false)
  }

  const onSurfaceWheel = (event: WheelEvent) => {
    if (selectedItems.length === 0 || !isEnabled()) return
    event.preventDefault()
    const direction = event.deltaY > 0 ? 1 : -1
    if (event.altKey) {
      liftBy(-direction * LIFT_STEP, true)
    } else {
      rotateBy(direction * ROTATE_STEP, true)
    }
  }

  const deleteSelected = () => {
    if (selectedItems.length === 0 || !isEnabled()) return
    // Drop any in-progress interaction without committing it; the items are going away.
    if (ringRotate) endRingRotate(false)
    if (grab) grab = null
    setCursor('')
    heldKeys.clear()
    const toRemove = selectedItems.map(item => ({ object: item.object, record: item.record }))
    for (const item of selectedItems) disposeItemGuides(item)
    selectedItems.length = 0
    selectedObjectsSet.clear()
    removeItems(toRemove)
    dirtySave = false
    onCommit([])
    onSuppressedChange()
    emitSelection()
  }

  const onWindowKeyDown = (event: KeyboardEvent) => {
    isFineHeld = event.altKey
    if (selectedItems.length === 0) return
    const target = event.target as HTMLElement | null
    if (target?.matches?.('input, select, textarea, [contenteditable], z-input')) return
    const key = event.key.toLowerCase()
    if (key === 'g' && grab?.hasMoved && cycleSnap) {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.repeat) cycleSnap()
      return
    }
    if (key === 'escape') {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (ringRotate) endRingRotate(false)
      else if (grab) endGrab(false)
      else deselect()
      return
    }
    if (key === 'delete' || key === 'backspace') {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.repeat) return
      deleteSelected()
      return
    }
    if (key === 'q' || key === 'e' || key === 'r' || key === 'f') {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.repeat) return
      heldKeys.set(key, 0)
      if (key === 'q') rotateBy(-ROTATE_STEP, false)
      else if (key === 'e') rotateBy(ROTATE_STEP, false)
      else if (key === 'r') liftBy(LIFT_STEP, false)
      else if (key === 'f') liftBy(-LIFT_STEP, false)
    }
  }

  const onWindowKeyUp = (event: KeyboardEvent) => {
    isFineHeld = event.altKey
    const key = event.key.toLowerCase()
    if (!heldKeys.has(key)) return
    heldKeys.delete(key)
    if (heldKeys.size === 0 && dirtySave && selectedItems.length > 0) {
      commitAll()
    }
  }

  const update = (dt: number) => {
    if (selectedItems.length === 0) return
    if (!isEnabled()) {
      deselect()
      return
    }

    // Smooth continuous rotation / height while holding Q/E or R/F.
    let rotDelta = 0
    let liftDelta = 0
    for (const [key, age] of heldKeys) {
      const nextAge = age + dt
      heldKeys.set(key, nextAge)
      if (nextAge < KEY_REPEAT_DELAY) continue
      if (key === 'q') rotDelta -= ROTATE_HOLD_SPEED * dt
      else if (key === 'e') rotDelta += ROTATE_HOLD_SPEED * dt
      else if (key === 'r') liftDelta += LIFT_HOLD_SPEED * dt
      else if (key === 'f') liftDelta -= LIFT_HOLD_SPEED * dt
    }
    if (rotDelta !== 0 || liftDelta !== 0) {
      dirtySave = true
      if (rotDelta !== 0) applyGroupRotation(rotDelta)
      if (liftDelta !== 0) {
        for (const item of selectedItems) {
          item.lift = T.MathUtils.clamp(item.lift + liftDelta, MIN_LIFT, MAX_LIFT)
          syncItem(item, !grab?.hasMoved)
        }
      }
      onSuppressedChange()
      emitSelection()
    }

    if (pendingShift) {
      const walked = Math.hypot(
        avatar.position.x - pendingShift.startPlayerX,
        avatar.position.z - pendingShift.startPlayerZ
      )
      if (walked > 0.25) {
        const action = pendingShift
        pendingShift = null
        beginCloneGrab(action, action.clientX, action.clientY)
        return
      }
    }

    if (!grab?.hasMoved) showGrid?.(null)
    if (!grab) {
      for (const item of selectedItems) updateGuides(item)
      return
    }

    if (!grab.hasMoved) {
      const walked = Math.hypot(
        avatar.position.x - grab.pickupPlayerX,
        avatar.position.z - grab.pickupPlayerZ
      )
      if (walked > WALK_COMMIT_METERS) {
        grab.hasMoved = true
        emitSelection()
      }
    }

    if (!grab.hasMoved) {
      for (const item of selectedItems) updateGuides(item)
      return
    }

    const edgePx = window.innerWidth * EDGE_TURN_ZONE
    if (grab.pointerX < edgePx) {
      const share = 1 - Math.max(0, grab.pointerX) / Math.max(1, edgePx)
      orbit.yaw += share * EDGE_TURN_SPEED * dt
    } else if (grab.pointerX > window.innerWidth - edgePx) {
      const share = 1 - Math.max(0, window.innerWidth - grab.pointerX) / Math.max(1, edgePx)
      orbit.yaw -= share * EDGE_TURN_SPEED * dt
    }

    const anchor = grab.anchor
    const anchorOrigin = anchor.grabOrigin
    const spot = resolveAimSpot(grab.aimNdcX, grab.aimNdcY, grab.minDist, grab.maxDist)
    if (spot.isValid && anchorOrigin) {
      const dx = spot.x - anchorOrigin.x
      const dz = spot.z - anchorOrigin.z

      // Verify all items in the group land on valid ground/floor before shifting.
      let allValid = true
      const nextPositions: Array<{ x: number; z: number; storey: number; surfaceY: number }> = []
      for (const item of selectedItems) {
        const origin = item.grabOrigin
        if (!origin) continue
        const nx = origin.x + dx
        const nz = origin.z + dz
        const targetStorey = item === anchor ? spot.storey : origin.storey
        const indoorFloor = floorAt(nx, nz, targetStorey)
        const isValid =
          targetStorey > 0 ? indoorFloor !== undefined : indoorFloor !== undefined || land(nx, nz)
        if (!isValid) {
          allValid = false
          break
        }
        nextPositions.push({
          x: nx,
          z: nz,
          storey: indoorFloor !== undefined ? targetStorey : 0,
          surfaceY: indoorFloor ?? height(nx, nz)
        })
      }

      if (allValid && nextPositions.length === selectedItems.length) {
        for (let i = 0; i < selectedItems.length; i++) {
          const item = selectedItems[i]
          const next = nextPositions[i]
          item.targetX = next.x
          item.targetZ = next.z
          item.targetStorey = next.storey
          item.surfaceY = next.surfaceY
        }
      }
    }

    const blend = reducedMotion.matches ? 1 : 1 - Math.exp(-dt * 18)
    for (const item of selectedItems) {
      const goalY = item.surfaceY + item.lift
      item.visualPos.x += (item.targetX - item.visualPos.x) * blend
      item.visualPos.y += (goalY - item.visualPos.y) * blend
      item.visualPos.z += (item.targetZ - item.visualPos.z) * blend
      item.object.position.copy(item.visualPos)
      item.object.rotation.y = item.rotation
      item.object.updateMatrixWorld(true)
      updateGuides(item)
    }
    showGrid?.({ x: anchor.targetX, z: anchor.targetZ, surfaceY: anchor.surfaceY, isIndoor: spot.isIndoor })
  }

  surface.addEventListener('pointerdown', onSurfacePointerDown)
  surface.addEventListener('contextmenu', onContextMenu)
  surface.addEventListener('wheel', onSurfaceWheel, { passive: false })
  window.addEventListener('keydown', onWindowKeyDown, true)
  window.addEventListener('keyup', onWindowKeyUp)
  window.addEventListener('pointermove', onWindowPointerMove)
  window.addEventListener('pointerup', onWindowPointerUp)
  window.addEventListener('pointercancel', onWindowPointerCancel)
  window.addEventListener('blur', deselect)

  const dispose = () => {
    deselect()
    surface.removeEventListener('pointerdown', onSurfacePointerDown)
    surface.removeEventListener('contextmenu', onContextMenu)
    surface.removeEventListener('wheel', onSurfaceWheel)
    window.removeEventListener('keydown', onWindowKeyDown, true)
    window.removeEventListener('keyup', onWindowKeyUp)
    window.removeEventListener('pointermove', onWindowPointerMove)
    window.removeEventListener('pointerup', onWindowPointerUp)
    window.removeEventListener('pointercancel', onWindowPointerCancel)
    window.removeEventListener('blur', deselect)
    ringGeometry.dispose()
    ringHitGeometry.dispose()
    ringMaterial.dispose()
    ringHoverMaterial.dispose()
    ringHitMaterial.dispose()
    stemMaterial.dispose()
  }

  return {
    update,
    handleTap,
    rotate: (dir = 1) => rotateBy(dir * ROTATE_STEP, true),
    lift: (delta: number) => liftBy(delta, true),
    resetLift,
    deselect,
    cancel,
    dispose,
    isCarrying: () => selectedItems.length > 0,
    getSelectedObjects: () => (selectedObjectsSet.size > 0 ? selectedObjectsSet : null)
  }
}
