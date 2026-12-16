import { wallFinishLabel } from './wall-finish-catalog.js'
import { bindPinch } from './gestures.js'
import * as T from 'three/webgpu'
import { positionWorld, uniform, smoothstep } from 'three/tsl'
import { height, land, shore, waterLine } from './landscape.js'
import {
  analyze,
  story,
  getStoreyHeight,
  storeyOffsetY,
  key,
  ensureLatticeCoords,
  canonicalizeEdge,
  drawLatticeSegments,
  connected,
  lineUp,
  clearPorts,
  elevation,
  polygonAreaSigned,
  cleanPolygon,
  pointInPolygon,
  getPolygonBounds,
  triangulatePolygon,
  distToSegmentSq,
  makeSquarePoly,
  makeWedgePoly,
  makeSpanWedgePoly,
  WEDGE_CORNERS,
  detectWedgeCorner,
  hasFloorAtPoint,
  polySignature,
  seedRoomFloors,
  trimFloorsAlongDiagonalWalls,
  findWallFacePath,
  extendWallFacePath,
  normalizeHomesState
} from './plan.js'
import { createHouses } from './houses.js'
import {
  WALL_FINISHES,
  WALL_FINISH_MAP,
  FLOOR_FINISHES,
  FLOOR_FINISH_MAP,
  ROOF_STYLES,
  SUPPORT_TYPES,
  RAILING_STYLES,
  STAIR_STYLES,
  BUILDING_TINTS,
  OPENING_CATALOG,
  wallInfo,
  resolveWallFaces
} from './house-art.js'
import {
  createPaths,
  simplifyPathPoints,
  samplePathSpine,
  pathsOverlap,
  mergeTwoPaths
} from './paths.js'
import { createGreeneryBrush } from './greenery.js'

const storage = 'elsewhere.homes.1'

const read = uid => {
  try {
    const data = localStorage.getItem(storage)
    if (data) return normalizeHomesState(JSON.parse(data), uid)
  } catch (error) {
    console.warn('Cannot read homes', error)
  }
  return normalizeHomesState(null, uid)
}

const STAIR_WIDTHS = {
  narrow: 1.15,
  standard: 1.84,
  wide: 2.8
}

export const createStudio = game => {
  const houses = createHouses(game)
  const paths = createPaths(game)
  const greenery = createGreeneryBrush(game)
  const canvas = game.surface
  const ui = game.ui
  const makeId = prefix => `${prefix || 'id'}-${game.uid()}`

  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0)

  // Selection sets (Single-select by default; Shift+Click for multi-select)
  const wallIds = new Set()
  const floorIds = new Set()
  const railIds = new Set()
  const stairIds = new Set()
  const supportIds = new Set()
  const pathIds = new Set()

  // ---- Adaptive 2m Macro Grid + 1m Quarter-Tile Sub-Grid -------------------
  const gridOrigin = uniform(new T.Vector2())
  const gridReveal = uniform(0)
  const fade = smoothstep(
    gridReveal.mul(0.65),
    gridReveal.add(0.001),
    positionWorld.xz.sub(gridOrigin).length()
  )

  const grid = new T.GridHelper(44, 22, 0xfdf6cd, 0xf9fff1)
  grid.material = new T.LineBasicNodeMaterial({ vertexColors: true, transparent: true })
  grid.material.opacityNode = fade.oneMinus().mul(0.22)
  grid.material.depthWrite = false
  grid.visible = false
  game.scene.add(grid)

  const subGrid = new T.GridHelper(44, 44, 0xf4f0d8, 0xf4f0d8)
  subGrid.material = new T.LineBasicNodeMaterial({ vertexColors: true, transparent: true })
  subGrid.material.opacityNode = fade.oneMinus().mul(0.09)
  subGrid.material.depthWrite = false
  subGrid.visible = false
  game.scene.add(subGrid)

  // Blueprint Ghost Guide of floor below (when editing 2F+)
  const blueprintMat = new T.LineBasicMaterial({
    color: 0x9ecbff,
    transparent: true,
    opacity: 0.36,
    depthTest: false
  })
  const blueprintLines = new T.LineSegments(new T.BufferGeometry(), blueprintMat)
  blueprintLines.renderOrder = 43
  blueprintLines.visible = false
  game.scene.add(blueprintLines)

  // ---- Dynamic 3D Previews (Oriented Segments, Polygons & Shape Vertices) --
  const previewMat = new T.MeshBasicMaterial({
    color: 0xbfff64,
    transparent: true,
    opacity: 0.54,
    depthTest: false,
    side: T.DoubleSide
  })
  const previewLineMat = new T.LineBasicMaterial({
    color: 0xd8ff8a,
    transparent: true,
    opacity: 0.92,
    depthTest: false
  })
  const wallpaperPreviewMat = new T.MeshBasicMaterial({
    color: 0xf5ead6,
    transparent: true,
    opacity: 0.68,
    depthTest: false,
    side: T.DoubleSide
  })

  const previewGroup = new T.Group()
  previewGroup.renderOrder = 45
  game.scene.add(previewGroup)

  const floorPreviewMesh = new T.Mesh(new T.BufferGeometry(), previewMat)
  floorPreviewMesh.renderOrder = 45
  floorPreviewMesh.visible = false
  game.scene.add(floorPreviewMesh)

  const shapeOutline = new T.Line(new T.BufferGeometry(), previewLineMat)
  shapeOutline.renderOrder = 46
  shapeOutline.visible = false
  game.scene.add(shapeOutline)

  const closeRing = new T.Mesh(
    new T.RingGeometry(0.22, 0.36, 20),
    new T.MeshBasicMaterial({
      color: 0xffe28a,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
      side: T.DoubleSide
    })
  )
  closeRing.rotation.x = -Math.PI / 2
  closeRing.renderOrder = 48
  closeRing.visible = false
  game.scene.add(closeRing)

  const guideMat = new T.LineBasicMaterial({
    color: 0xffe28a,
    transparent: true,
    opacity: 0.78,
    depthTest: false
  })
  const snapLineX = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    guideMat
  )
  const snapLineZ = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    guideMat
  )
  snapLineX.renderOrder = 46
  snapLineZ.renderOrder = 46
  snapLineX.visible = false
  snapLineZ.visible = false
  game.scene.add(snapLineX, snapLineZ)

  const snapDot = new T.Mesh(
    new T.SphereGeometry(0.15, 12, 8),
    new T.MeshBasicMaterial({ color: 0xffe28a, depthTest: false })
  )
  snapDot.renderOrder = 47
  snapDot.visible = false
  game.scene.add(snapDot)

  // ---- Core Construction State ---------------------------------------------
  let state = normalizeHomesState(game.baselineHouse ?? game.initialHouse ?? read(makeId), makeId)
  let plan = houses.rebuild(state)
  paths.rebuild(state.paths, houses.floorAt)

  let mode = 'play'
  let tool = 'Walls'
  let lastBuildTool = 'Walls'
  let selectFilter = ''
  let isMultiSelect = false
  let inspectorSubPage = ''
  let lastHitWallSide = 'A'

  let f = 0
  let wallView = 'Cutaway'
  let showRoof = false
  let isGridEnabled = true
  let showBlueprintGuide = true

  // Tool options
  let floorDrawMode = 'tile' // 'tile' | 'shape' | 'fill'
  let floorPiece = 'full' // 'full' (2m) | 'quarter' (1m) | 'wedge'
  let wedgeIndex = 0 // index into WEDGE_CORNERS
  let shapePoints = [] // [[u, w], ...] during point-by-point shape drawing
  let activeFloorFinish = 'Oak'
  let activeFloorTint = null

  let wallProfile = 'full' // 'full' | 'half' | 'curb' | 'railing' | 'fence'
  let wallDrawMode = 'line' // 'line' | 'box' | 'trace'
  let activeOpeningId = 'Oak'

  let structureKind = 'stairs' // 'stairs' | 'columns' | 'roofs'
  let stairStyle = 'Oak'
  let stairWidth = 'standard'
  let stairYawOffset = 0
  let supportKind = 'column' // 'column' | 'beam'
  let supportStyle = 'Wood'
  let activeRoofStyle = 'Gable'
  let activeRoofTint = null

  let finishScope = 'face' // 'face' | 'room' | 'exterior'
  let finishTarget = 'wall' // 'wall' | 'floor'
  let isEyedropper = false
  let activeWallFinish = 'Plaster'
  let activeWallTint = null

  let groundKind = 'paths' // 'paths' | 'greenery'
  let pathSurface = 'Dirt'
  let pathWidth = 'Standard'
  let greeneryMix = 'grove'
  let greeneryAsset = null
  let greeneryMode = 'place'
  let greenerySize = 'M'
  let greeneryDensity = 0.6
  let greeneryScaleVar = 0.25

  let pendingStart = null // two-tap start point {u, w}
  let gesture = null
  let zoom = 30
  let siteY = 2.4
  let previousYaw = 0
  let previousPitch = 0
  const center = new T.Vector3()

  // ---- Helpers & Selection Accessors ---------------------------------------

  const selectedWalls = () =>
    state.walls.filter(e => {
      const knd = e.kind || 'full'
      return knd !== 'railing' && knd !== 'fence' && wallIds.has(key(e))
    })
  const selectedRails = () =>
    state.walls.filter(e => {
      const knd = e.kind || 'full'
      return (knd === 'railing' || knd === 'fence') && railIds.has(key(e))
    })
  const selectedFloors = () => state.floors.filter(fl => floorIds.has(fl.id))
  const selectedStairs = () => state.stairs.filter(st => stairIds.has(st.id))
  const selectedSupports = () => state.supports.filter(sp => supportIds.has(sp.id))
  const selectedPaths = () => state.paths.filter(p => pathIds.has(p.id))

  const totalSelectedCount = () =>
    wallIds.size + floorIds.size + railIds.size + stairIds.size + supportIds.size + pathIds.size

  const clearDynamicPreviews = () => {
    for (const child of [...previewGroup.children]) {
      child.geometry?.dispose()
      previewGroup.remove(child)
    }
    floorPreviewMesh.visible = false
    shapeOutline.visible = false
    closeRing.visible = false
    snapLineX.visible = false
    snapLineZ.visible = false
    snapDot.visible = false
    ui?.setTelemetry?.({ visible: false, text: '', x: 0, y: 0 })
  }

  const setTelemetryAt = (event, text) => {
    if (!text || !event) {
      ui?.setTelemetry?.({ visible: false, text: '', x: 0, y: 0 })
      return
    }
    ui?.setTelemetry?.({
      visible: true,
      text,
      x: Math.min(innerWidth - 80, Math.max(80, event.clientX)),
      y: Math.max(66, event.clientY - 30)
    })
  }

  const showPolygonPreview = (poly, y = grid.position.y + 0.03) => {
    const cleaned = poly?.length >= 3 ? poly : null
    if (!cleaned) {
      floorPreviewMesh.visible = false
      return
    }
    const tris = triangulatePolygon(cleaned)
    if (!tris.length) {
      floorPreviewMesh.visible = false
      return
    }
    const positions = []
    for (const [a, b, c] of tris) {
      positions.push(a[0], y, a[1], c[0], y, c[1], b[0], y, b[1])
    }
    floorPreviewMesh.geometry?.dispose()
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    floorPreviewMesh.geometry = geo
    floorPreviewMesh.visible = true

    const ringPts = [...cleaned, cleaned[0]].map(([u, w]) => new T.Vector3(u, y + 0.015, w))
    shapeOutline.geometry?.dispose()
    shapeOutline.geometry = new T.BufferGeometry().setFromPoints(ringPts)
    shapeOutline.visible = true
  }

  const showSegmentBoxesPreview = (segments, heightVal = 0.45, thickness = 0.22, baseY = grid.position.y) => {
    for (const child of [...previewGroup.children]) {
      child.geometry?.dispose()
      previewGroup.remove(child)
    }
    for (const seg of segments) {
      const len = Math.max(0.15, Math.hypot(seg.u2 - seg.u1, seg.w2 - seg.w1))
      const geo = new T.BoxGeometry(len, heightVal, thickness)
      const m = new T.Mesh(geo, previewMat)
      m.position.set((seg.u1 + seg.u2) * 0.5, baseY + heightVal * 0.5, (seg.w1 + seg.w2) * 0.5)
      m.rotation.y = -Math.atan2(seg.w2 - seg.w1, seg.u2 - seg.u1)
      previewGroup.add(m)
    }
  }

  const showWallFacePreview = faceItems => {
    for (const child of [...previewGroup.children]) {
      child.geometry?.dispose()
      previewGroup.remove(child)
    }
    if (!faceItems?.length) return
    const swatchHex = isEyedropper
      ? '#ffe28a'
      : activeWallTint || WALL_FINISH_MAP[activeWallFinish] || '#e9d9b3'
    wallpaperPreviewMat.color.set(swatchHex)

    for (const item of faceItems) {
      const rec = houses.getWallRecord?.(item.key)
      if (!rec) continue
      const { info, wallTop, mesh } = rec
      const liveScaleY = mesh?.scale?.y ?? 1
      const h = Math.max(0.26, (wallTop || info.storeyHeight) * liveScaleY)
      const w = Math.max(0.18, info.length - 0.04)
      const sign = item.side === 'B' ? -1 : 1
      const offset = 0.168 * sign
      const cx = info.x + info.nxA * offset
      const cy = info.y + h * 0.5
      const cz = info.z + info.nzA * offset

      const slab = new T.Mesh(new T.BoxGeometry(w, h - 0.03, 0.028), wallpaperPreviewMat)
      slab.position.set(cx, cy, cz)
      slab.rotation.y = info.axis
      previewGroup.add(slab)

      const hw = w * 0.5
      const hh = (h - 0.03) * 0.5
      const lz = 0.018 * sign
      const borderPts = [
        new T.Vector3(-hw, -hh, lz),
        new T.Vector3(hw, -hh, lz),
        new T.Vector3(hw, hh, lz),
        new T.Vector3(-hw, hh, lz),
        new T.Vector3(-hw, -hh, lz)
      ]
      const border = new T.Line(new T.BufferGeometry().setFromPoints(borderPts), previewLineMat)
      border.position.set(cx, cy, cz)
      border.rotation.y = info.axis
      previewGroup.add(border)
    }
  }

  const rebuildBlueprintGuide = () => {
    if (mode !== 'build' || f <= 0 || !showBlueprintGuide) {
      blueprintLines.visible = false
      return
    }
    const y = grid.position.y + 0.015
    const pts = []
    for (const edge of state.walls) {
      if ((edge.f || 0) !== f - 1) continue
      ensureLatticeCoords(edge)
      pts.push(new T.Vector3(edge.u1, y, edge.w1), new T.Vector3(edge.u2, y, edge.w2))
    }
    for (const slab of state.floors) {
      if ((slab.f || 0) !== f - 1 || !slab.poly?.length) continue
      for (let i = 0; i < slab.poly.length; i++) {
        const a = slab.poly[i]
        const b = slab.poly[(i + 1) % slab.poly.length]
        pts.push(new T.Vector3(a[0], y, a[1]), new T.Vector3(b[0], y, b[1]))
      }
    }
    blueprintLines.geometry?.dispose()
    blueprintLines.geometry = new T.BufferGeometry().setFromPoints(pts)
    blueprintLines.visible = pts.length > 0
  }

  const updateSnapGuides = (u, w, event, label) => {
    const y = grid.position.y + 0.05
    let matchU = null
    let matchW = null
    const consider = (pu, pw) => {
      if (pu === u && pw !== w) {
        if (!matchU || Math.abs(pw - w) < Math.abs(matchU.w - w)) matchU = { u: pu, w: pw }
      }
      if (pw === w && pu !== u) {
        if (!matchW || Math.abs(pu - u) < Math.abs(matchW.u - u)) matchW = { u: pu, w: pw }
      }
    }
    for (const edge of state.walls) {
      if ((edge.f || 0) !== f) continue
      consider(edge.u1, edge.w1)
      consider(edge.u2, edge.w2)
    }
    for (const slab of state.floors) {
      if ((slab.f || 0) !== f) continue
      for (const [pu, pw] of slab.poly) consider(pu, pw)
    }

    if (matchU) {
      snapLineX.geometry.setFromPoints([
        new T.Vector3(u, y, w),
        new T.Vector3(matchU.u, y, matchU.w)
      ])
      snapLineX.visible = true
    } else {
      snapLineX.visible = false
    }
    if (matchW) {
      snapLineZ.geometry.setFromPoints([
        new T.Vector3(u, y, w),
        new T.Vector3(matchW.u, y, matchW.w)
      ])
      snapLineZ.visible = true
    } else {
      snapLineZ.visible = false
    }
    snapDot.position.set(u, y, w)
    snapDot.visible = true
    setTelemetryAt(event, label)
  }

  // ---- Persistence & Undo History ------------------------------------------

  const saveHouse = () => {
    if (game.baselineHouse) return
    if (game.saveHouse) {
      game.saveHouse(state)
      return
    }
    try {
      localStorage.setItem(storage, JSON.stringify(state))
    } catch (error) {
      console.warn(error)
      game.toast('House storage unavailable')
    }
  }

  const syncHighlights = () => {
    houses.highlight(wallIds, floorIds, railIds, stairIds, supportIds)
    paths.highlight(pathIds)
  }

  const sync = () => {
    plan = houses.rebuild(state)
    paths.rebuild(state.paths, houses.floorAt)
    syncHighlights()
    saveHouse()
    show()
  }

  const getSnapshot = () => JSON.stringify({ state, f })

  const commit = change => {
    if (game.history.getIsRestoring()) return
    const before = getSnapshot()
    change()
    const after = getSnapshot()
    if (before === after) return
    game.history.record({ undo: () => restore(before), redo: () => restore(after) })
    sync()
  }

  const clearAllSelections = () => {
    wallIds.clear()
    floorIds.clear()
    railIds.clear()
    stairIds.clear()
    supportIds.clear()
    pathIds.clear()
    inspectorSubPage = ''
    syncHighlights()
  }

  const restore = snapshot => {
    const saved = JSON.parse(snapshot)
    state = normalizeHomesState(saved.state, makeId)
    f = Math.min(saved.f || 0, Math.max(0, state.storeys.length - 1))
    game.builder.deselect()
    clearAllSelections()
    shapePoints = []
    pendingStart = null
    clearDynamicPreviews()
    sync()
  }

  // ---- Structure Inspector State Builder (2-Row Dock Swap) -----------------

  const buildStructureSelectionState = () => {
    const walls = selectedWalls()
    const floors = selectedFloors()
    const rails = selectedRails()
    const stairs = selectedStairs()
    const supports = selectedSupports()
    const selPaths = selectedPaths()
    const count =
      walls.length + floors.length + rails.length + stairs.length + supports.length + selPaths.length
    if (!count) return null

    const activeKinds = [
      walls.length && 'wall',
      floors.length && 'floor',
      rails.length && 'railing',
      stairs.length && 'stair',
      supports.length && 'support',
      selPaths.length && 'path'
    ].filter(Boolean)

    const kind = activeKinds.length === 1 ? activeKinds[0] : 'mixed'

    // Path selection uses Ground -> Paths controls directly when only paths are selected
    if (kind === 'path') {
      const p = selPaths[0]
      return {
        title: selPaths.length === 1 ? `${p.surface || 'Dirt'} path` : `${selPaths.length} paths`,
        subtitle: p.width || 'Standard',
        count: selPaths.length,
        kind: 'path',
        subPage: inspectorSubPage,
        swatchColor: null,
        actions: [
          ...(selPaths.length === 2 && pathsOverlap(selPaths[0], selPaths[1])
            ? [
                {
                  id: 'merge',
                  label: 'Merge paths',
                  icon: 'Merge',
                  onClick: () => mergeSelectedPaths()
                }
              ]
            : [])
        ]
      }
    }

    if (kind === 'floor') {
      const first = floors[0]
      const totalArea = floors.reduce((sum, fl) => sum + Math.abs(polygonAreaSigned(fl.poly)), 0)
      const finCfg = FLOOR_FINISH_MAP[first.finish] ?? FLOOR_FINISH_MAP.Oak
      const title =
        floors.length === 1
          ? `${first.finish || 'Oak'} floor · ${totalArea.toFixed(1).replace(/\.0$/, '')} m²`
          : `${floors.length} floors · ${totalArea.toFixed(1).replace(/\.0$/, '')} m²`

      const actions = [
        {
          id: 'surface',
          label: 'Surface',
          icon: 'Surfaces',
          swatch: first.color || finCfg.color,
          onClick: () => {
            inspectorSubPage = 'floor-surface'
            show()
          }
        },
        {
          id: 'lift',
          label: first.f === 0 ? `Base · ${(first.lift || 0).toFixed(1)} m` : 'Foundation',
          icon: 'Base',
          onClick: () => {
            inspectorSubPage = 'lift'
            show()
          }
        },
        {
          id: 'outline',
          label: 'Outline',
          icon: 'Walls',
          onClick: () => {
            inspectorSubPage = 'outline'
            show()
          }
        },
        {
          id: 'porch',
          label: floors.every(fl => fl.covered) ? 'Remove roof' : 'Roof cover',
          icon: 'Roof',
          active: floors.every(fl => fl.covered),
          onClick: () => {
            const next = !floors.every(fl => fl.covered)
            showRoof = next
            commit(() => {
              for (const fl of floors) fl.covered = next
            })
          }
        },
        ...(first.f === 0 && (first.lift || 0) > 0.2
          ? [
              {
                id: 'steps',
                label: floors.some(fl => fl.steps) ? 'Hide steps' : 'Auto steps',
                icon: 'Stairs',
                active: floors.some(fl => fl.steps),
                onClick: () => {
                  const next = !floors.some(fl => fl.steps)
                  commit(() => {
                    for (const fl of floors) fl.steps = next
                  })
                }
              }
            ]
          : []),
        {
          id: 'move',
          label: 'Move',
          icon: 'Move',
          active: inspectorSubPage === 'move',
          onClick: () => {
            inspectorSubPage = inspectorSubPage === 'move' ? '' : 'move'
            show()
          }
        }
      ]

      return {
        title,
        subtitle: first.support || 'Slab',
        count: floors.length,
        kind: 'floor',
        subPage: inspectorSubPage,
        swatchColor: first.color || finCfg.color,
        liftValue: first.lift || 0,
        supportType: first.support || 'Slab',
        isCovered: floors.every(fl => fl.covered),
        hasSteps: floors.some(fl => fl.steps),
        surfaceChoices:
          inspectorSubPage === 'floor-surface'
            ? FLOOR_FINISHES.map(id => ({
                id,
                label: id,
                color: FLOOR_FINISH_MAP[id].color,
                active: first.finish === id
              }))
            : undefined,
        tintChoices:
          inspectorSubPage === 'floor-surface'
            ? BUILDING_TINTS.map(t => ({
                label: t.label,
                color: t.color,
                active: (first.color ?? null) === t.color
              }))
            : undefined,
        actions
      }
    }

    if (kind === 'wall') {
      const first = walls[0]
      const info = wallInfo(first, plan, state.storeys)
      const faces = resolveWallFaces(first, info)
      const totalLen = walls.reduce((s, e) => s + Math.hypot(e.u2 - e.u1, e.w2 - e.w1), 0)
      const profile = first.kind || 'full'
      const hasOpening = walls.some(e => e.port)
      const singleOpening =
        hasOpening && new Set(walls.map(e => e.port?.id).filter(Boolean)).size === 1

      const profileNames = { full: 'Wall', half: 'Half wall', curb: 'Parapet curb' }
      const title = singleOpening
        ? `${first.port.style} ${first.port.kind}`
        : walls.length === 1
          ? `${profileNames[profile] || 'Wall'} · ${totalLen.toFixed(1).replace(/\.0$/, '')} m`
          : `${walls.length} walls · ${totalLen.toFixed(1).replace(/\.0$/, '')} m`

      const actions = [
        ...(singleOpening && first.port.kind === 'door'
          ? [
              {
                id: 'flip-door',
                label: 'Flip swing',
                icon: 'Swap',
                onClick: () => {
                  const pid = first.port.id
                  commit(() => {
                    for (const e of state.walls) {
                      if (e.port?.id === pid) e.port.flip = !e.port.flip
                    }
                  })
                }
              }
            ]
          : []),
        ...(hasOpening
          ? [
              {
                id: 'clear-opening',
                label: 'Fill opening',
                icon: 'Walls',
                onClick: () => commit(() => clearPorts(state.walls, walls))
              }
            ]
          : [
              {
                id: 'profile',
                label: `Height · ${profile === 'half' ? 'Half' : profile === 'curb' ? 'Curb' : 'Full'}`,
                icon: profile === 'half' ? 'Half wall' : 'Full wall',
                onClick: () => {
                  inspectorSubPage = 'wall-profile'
                  show()
                }
              }
            ]),
        ...(info.owner >= 0
          ? [
              {
                id: 'building',
                label: 'Select structure',
                icon: 'Expand',
                onClick: () => selectConnectedStructure(first)
              }
            ]
          : []),
        {
          id: 'move',
          label: 'Move',
          icon: 'Move',
          active: inspectorSubPage === 'move',
          onClick: () => {
            inspectorSubPage = inspectorSubPage === 'move' ? '' : 'move'
            show()
          }
        }
      ]

      return {
        title,
        subtitle: profileNames[profile] || 'Wall',
        count: walls.length,
        kind: 'wall',
        subPage: inspectorSubPage,
        swatchColor: faces.tintA || WALL_FINISH_MAP[faces.styleA],
        activeWallProfile: profile,
        actions
      }
    }

    if (kind === 'railing') {
      const first = rails[0]
      const labelKind = first.kind === 'fence' ? 'Fence' : 'Railing'
      return {
        title: rails.length === 1 ? `${first.style || 'Wood'} ${labelKind}` : `${rails.length} ${labelKind.toLowerCase()}s`,
        subtitle: first.style || 'Wood',
        count: rails.length,
        kind: 'railing',
        subPage: inspectorSubPage,
        swatchColor: first.color || '#b88254',
        surfaceChoices:
          inspectorSubPage === 'rail-style'
            ? RAILING_STYLES.map(id => ({
                id,
                label: id,
                color: id === 'White' ? '#f4ead6' : id === 'Iron' ? '#3d474d' : id === 'Glass' ? '#9edce4' : id === 'Stone' ? '#9aa19c' : '#b88254',
                active: (first.style || 'Wood') === id
              }))
            : undefined,
        tintChoices:
          inspectorSubPage === 'rail-style'
            ? BUILDING_TINTS.map(t => ({
                label: t.label,
                color: t.color,
                active: (first.color ?? null) === t.color
              }))
            : undefined,
        actions: [
          {
            id: 'style',
            label: 'Style',
            icon: 'Style',
            onClick: () => {
              inspectorSubPage = 'rail-style'
              show()
            }
          },
          {
            id: 'move',
            label: 'Move',
            icon: 'Move',
            active: inspectorSubPage === 'move',
            onClick: () => {
              inspectorSubPage = inspectorSubPage === 'move' ? '' : 'move'
              show()
            }
          }
        ]
      }
    }

    if (kind === 'stair') {
      const first = stairs[0]
      return {
        title:
          stairs.length === 1
            ? `${first.style || 'Oak'} stairs · ${(first.rise || story).toFixed(1)} m rise`
            : `${stairs.length} staircases`,
        subtitle: first.rail !== false ? 'With handrail' : 'Open sides',
        count: stairs.length,
        kind: 'stair',
        subPage: inspectorSubPage,
        swatchColor: '#dca873',
        surfaceChoices:
          inspectorSubPage === 'stair-style'
            ? STAIR_STYLES.map(id => ({
                id,
                label: id,
                color: id === 'Steel' ? '#363f45' : id === 'Concrete' ? '#c8c6be' : id === 'Stone' ? '#aeb4af' : '#e2ac70',
                active: (first.style || 'Oak') === id
              }))
            : undefined,
        actions: [
          {
            id: 'style',
            label: 'Material',
            icon: 'Style',
            onClick: () => {
              inspectorSubPage = 'stair-style'
              show()
            }
          },
          {
            id: 'rotate',
            label: 'Rotate 45°',
            icon: 'Orbit',
            onClick: () => {
              commit(() => {
                for (const st of stairs) st.yaw = ((st.yaw || 0) + Math.PI / 4) % (Math.PI * 2)
              })
            }
          },
          {
            id: 'rail',
            label: first.rail !== false ? 'Hide rail' : 'Add rail',
            icon: 'Decks',
            active: first.rail !== false,
            onClick: () => {
              const next = first.rail === false
              commit(() => {
                for (const st of stairs) st.rail = next
              })
            }
          },
          {
            id: 'move',
            label: 'Move',
            icon: 'Move',
            active: inspectorSubPage === 'move',
            onClick: () => {
              inspectorSubPage = inspectorSubPage === 'move' ? '' : 'move'
              show()
            }
          }
        ]
      }
    }

    if (kind === 'support') {
      const first = supports[0]
      const noun = first.kind === 'beam' ? 'beam' : 'column'
      return {
        title: supports.length === 1 ? `${first.style || 'Wood'} ${noun}` : `${supports.length} supports`,
        subtitle: first.style || 'Wood',
        count: supports.length,
        kind: 'support',
        subPage: inspectorSubPage,
        swatchColor: '#8a5a3a',
        surfaceChoices:
          inspectorSubPage === 'support-style'
            ? ['Wood', 'White', 'Steel', 'Concrete', 'Brick'].map(id => ({
                id,
                label: id,
                color: id === 'White' ? '#f4ead6' : id === 'Steel' ? '#384248' : id === 'Concrete' ? '#b2b0a8' : id === 'Brick' ? '#b96147' : '#8a5a3a',
                active: (first.style || 'Wood') === id
              }))
            : undefined,
        actions: [
          {
            id: 'style',
            label: 'Material',
            icon: 'Style',
            onClick: () => {
              inspectorSubPage = 'support-style'
              show()
            }
          }
        ]
      }
    }

    // Mixed multi-selection
    return {
      title: `${count} structural items`,
      subtitle: 'Mixed selection',
      count,
      kind: 'mixed',
      subPage: inspectorSubPage,
      swatchColor: null,
      actions: [
        {
          id: 'move',
          label: 'Move',
          icon: 'Move',
          active: inspectorSubPage === 'move',
          onClick: () => {
            inspectorSubPage = inspectorSubPage === 'move' ? '' : 'move'
            show()
          }
        }
      ]
    }
  }

  const pushUi = () => {
    const selPaths = selectedPaths()
    const activePath = selPaths[0]
    const selectionCount = totalSelectedCount()
    const canMergePaths =
      selPaths.length === 2 &&
      selectionCount === 2 &&
      pathsOverlap(selPaths[0], selPaths[1])

    const currentFloorHasWalls = state.walls.some(w => (w.f || 0) === f)
    const belowFloorHasWalls = f > 0 && state.walls.some(w => (w.f || 0) === f - 1 && (w.kind || 'full') === 'full')

    ui?.sync({
      mode,
      storey: f,
      storeys: state.storeys,
      hasUpperFloor: state.storeys.length > 1,
      showBlueprintGuide,
      canTraceFloorBelow: f > 0 && !currentFloorHasWalls && belowFloorHasWalls,
      wallView,
      isGridEnabled,
      buildTool: tool,
      selectFilter,
      isMultiSelect,
      selectionCount,
      structureSelection: mode === 'build' && selectionCount > 0 ? buildStructureSelectionState() : null,
      floorDrawMode,
      floorPiece,
      wedgeCorner: WEDGE_CORNERS[wedgeIndex],
      shapePointCount: shapePoints.length,
      activeFloorFinish,
      activeFloorTint,
      wallProfile,
      wallDrawMode,
      activeOpeningId,
      structureKind,
      stairStyle,
      stairWidth,
      supportKind,
      supportStyle,
      activeRoofStyle,
      activeRoofTint,
      finishScope,
      finishTarget,
      isEyedropper,
      activeWallFinish,
      activeWallTint,
      groundKind,
      pathSurface: activePath?.surface ?? pathSurface,
      pathWidth: activePath?.width ?? pathWidth,
      hasSelectedPath: selPaths.length > 0,
      canMergePaths,
      greeneryMix,
      greeneryAssetId: greeneryAsset?.id ?? '',
      greeneryMode,
      greenerySize,
      greeneryDensity,
      greeneryScaleVar,
      buildCaption: '',
      buildCaptionHidden: true,
      buildDetails: []
    })
  }

  const show = () => {
    const active = mode === 'build'
    const editing = mode !== 'play'
    document.body.classList.toggle('architect', active)
    document.body.classList.toggle('editing', editing)
    rebuildBlueprintGuide()
    pushUi()
  }

  // ---- Selection & Whole-Structure Operations ------------------------------

  const selectConnectedStructure = startEdge => {
    const group = connected(state.walls, startEdge, false)
    clearAllSelections()
    tool = 'Select'
    for (const e of group) {
      const knd = e.kind || 'full'
      if (knd === 'railing' || knd === 'fence') railIds.add(key(e))
      else wallIds.add(key(e))
    }
    const owner = plan.owners.get(startEdge)
    if (owner !== undefined) {
      for (const rm of plan.roomList) {
        if (rm.owner !== owner) continue
        const cx = (rm.bounds.minU + rm.bounds.maxU) * 0.5
        const cz = (rm.bounds.minW + rm.bounds.maxW) * 0.5
        for (const fl of state.floors) {
          if (fl.f !== rm.f) continue
          const fb = getPolygonBounds(fl.poly)
          const fcx = (fb.minU + fb.maxU) * 0.5
          const fcz = (fb.minW + fb.maxW) * 0.5
          if (pointInPolygon(fcx, fcz, rm.poly, 0.1) || pointInPolygon(cx, cz, fl.poly, 0.1)) {
            floorIds.add(fl.id)
          }
        }
      }
    }
    syncHighlights()
    show()
  }

  const deleteSelection = () => {
    const walls = selectedWalls()
    const floors = selectedFloors()
    const rails = selectedRails()
    const stairs = selectedStairs()
    const supports = selectedSupports()
    const selPaths = selectedPaths()
    if (!walls.length && !floors.length && !rails.length && !stairs.length && !supports.length && !selPaths.length) {
      return
    }
    commit(() => {
      if (walls.length) {
        clearPorts(state.walls, walls)
        state.walls = state.walls.filter(e => !wallIds.has(key(e)))
      }
      if (rails.length) {
        state.walls = state.walls.filter(e => !railIds.has(key(e)))
      }
      if (floors.length) {
        // Explicit floor deletion: leaves walls intact!
        state.floors = state.floors.filter(fl => !floorIds.has(fl.id))
      }
      if (stairs.length) {
        state.stairs = state.stairs.filter(st => !stairIds.has(st.id))
      }
      if (supports.length) {
        state.supports = state.supports.filter(sp => !supportIds.has(sp.id))
      }
      if (selPaths.length) {
        state.paths = state.paths.filter(p => !pathIds.has(p.id))
      }
      clearAllSelections()
    })

    if (walls.length && game.vfx) {
      const maxBursts = 6
      const step = walls.length > maxBursts ? walls.length / maxBursts : 1
      for (let cursor = 0; cursor < walls.length; cursor += step) {
        const edge = walls[Math.floor(cursor)]
        const cx = (edge.u1 + edge.u2) * 0.5
        const cz = (edge.w1 + edge.w2) * 0.5
        const baseY = elevation(edge, state.storeys)
        game.vfx.emitDeleteBurst(cx, baseY + story * 0.42, cz, baseY, 0.85)
      }
    }
  }

  const moveSelectionByLattice = (du, dw) => {
    if (du === 0 && dw === 0) return
    const walls = [...selectedWalls(), ...selectedRails()]
    const floors = selectedFloors()
    const stairs = selectedStairs()
    const supports = selectedSupports()
    if (!walls.length && !floors.length && !stairs.length && !supports.length) return

    const wallsOk = walls.every(e => land((e.u1 + e.u2) * 0.5 + du, (e.w1 + e.w2) * 0.5 + dw))
    const floorsOk = floors.every(fl => fl.poly.every(([u, w]) => land(u + du, w + dw)))
    const stairsOk = stairs.every(st => land(st.worldX + du, st.worldZ + dw))
    if (!wallsOk || !floorsOk || !stairsOk) return game.toast('Cannot move over water')

    // Shift placed furniture sitting on moved floor slabs!
    const furnitureShifts = []
    if (floors.length) {
      for (const obj of game.objects.values()) {
        const rec = obj.userData.record
        if (!rec || rec.lift === undefined) continue
        const tf = rec.storey || 0
        const onMovedSlab = floors.some(
          fl => (fl.f || 0) === tf && pointInPolygon(rec.x, rec.z, fl.poly, 0.05)
        )
        if (onMovedSlab) {
          furnitureShifts.push({
            uid: rec.uid,
            beforeX: rec.x,
            beforeZ: rec.z,
            afterX: rec.x + du,
            afterZ: rec.z + dw
          })
        }
      }
    }

    const applyFurnShift = dir => {
      for (const item of furnitureShifts) {
        const obj = game.objects.get(item.uid)
        const rec = obj?.userData?.record
        if (!rec) continue
        rec.x = dir > 0 ? item.afterX : item.beforeX
        rec.z = dir > 0 ? item.afterZ : item.beforeZ
        obj.position.x = rec.x
        obj.position.z = rec.z
        houses.anchorObject(obj)
      }
      if (furnitureShifts.length) game.save?.()
    }

    const before = getSnapshot()
    const nextWIds = new Set()
    const nextRIds = new Set()
    for (const e of walls) {
      e.u1 += du
      e.w1 += dw
      e.u2 += du
      e.w2 += dw
      Object.assign(e, canonicalizeEdge(e))
      if (e.kind === 'railing' || e.kind === 'fence') nextRIds.add(key(e))
      else nextWIds.add(key(e))
    }
    wallIds.clear()
    railIds.clear()
    for (const k of nextWIds) wallIds.add(k)
    for (const k of nextRIds) railIds.add(k)

    for (const fl of floors) {
      fl.poly = fl.poly.map(([u, w]) => [u + du, w + dw])
    }
    for (const st of stairs) {
      st.worldX += du
      st.worldZ += dw
    }
    for (const sp of supports) {
      if (sp.kind === 'beam') {
        sp.u1 += du
        sp.w1 += dw
        sp.u2 += du
        sp.w2 += dw
      } else {
        sp.u += du
        sp.w += dw
      }
    }

    const after = getSnapshot()
    if (before === after) return
    sync()
    applyFurnShift(1)
    game.history.record({
      undo: () => {
        restore(before)
        applyFurnShift(-1)
      },
      redo: () => {
        restore(after)
        applyFurnShift(1)
      }
    })
  }

  // ---- Raycasting & Lattice Coordinate Snapping ----------------------------

  const setRay = event => {
    pointer.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2)
    ray.setFromCamera(pointer, game.camera)
  }

  const planePointAt = event => {
    setRay(event)
    const point = new T.Vector3()
    plane.constant = -grid.position.y
    const hit = ray.ray.intersectPlane(plane, point)
    if (!hit) return null
    return {
      point,
      // 1.0m lattice coordinates
      u1: Math.round(point.x),
      w1: Math.round(point.z),
      // 2.0m macro-grid coordinates
      u2: Math.round(point.x / 2) * 2,
      w2: Math.round(point.z / 2) * 2,
      cell1U: Math.floor(point.x),
      cell1W: Math.floor(point.z),
      cell2U: Math.floor(point.x / 2) * 2,
      cell2W: Math.floor(point.z / 2) * 2
    }
  }

  const groundPointAt = event => {
    setRay(event)
    const hit = game.ground ? ray.intersectObject(game.ground, false)[0] : null
    if (hit) return { x: hit.point.x, z: hit.point.z }
    if (tool === 'Wallpaper') {
      setRay(event)
      const hit = houses.pickWallHit(ray, f)
      if (hit) {
        showWallFacePreview([{ key: hit.id, side: hit.side }])
        if (isEyedropper) setTelemetryAt(event, 'Sample wallpaper')
        else setTelemetryAt(event, '')
      } else {
        clearDynamicPreviews()
      }
      return
    }

    const pt = planePointAt(event)
    return pt ? { x: pt.point.x, z: pt.point.z } : null
  }

  // Find nearest perimeter edge of any FloorSlab on active storey `f`
  const findNearestFloorEdge = (px, pz, maxDist = 0.9) => {
    let best = null
    let bestDistSq = maxDist * maxDist
    for (const slab of state.floors) {
      if ((slab.f || 0) !== f || !slab.poly?.length) continue
      for (let i = 0; i < slab.poly.length; i++) {
        const a = slab.poly[i]
        const b = slab.poly[(i + 1) % slab.poly.length]
        const dSq = distToSegmentSq(px, pz, a[0], a[1], b[0], b[1])
        if (dSq < bestDistSq) {
          bestDistSq = dSq
          best = { slab, u1: a[0], w1: a[1], u2: b[0], w2: b[1] }
        }
      }
    }
    return best
  }

  const isBuildableAt = (x, z, storeyF = f) => {
    if (storeyF > 0) return Math.abs(x) <= 138 && Math.abs(z) <= 138
    return shore(x, z) > -6
  }

  const inferSiteElevation = (u, w) => {
    const nearWall = state.walls.find(
      e => Math.hypot((e.u1 + e.u2) * 0.5 - u, (e.w1 + e.w2) * 0.5 - w) <= 8
    )
    const nearFloor = state.floors.find(fl => {
      const b = getPolygonBounds(fl.poly)
      return u >= b.minU - 6 && u <= b.maxU + 6 && w >= b.minW - 6 && w <= b.maxW + 6
    })
    const terrainBase = Math.max(waterLine + 0.18, height(u, w) + 0.12)
    const base = nearFloor?.base ?? nearWall?.base ?? terrainBase
    const lift = nearFloor?.lift ?? nearWall?.lift ?? 0
    return { base, lift }
  }

  // ---- Architectural Creation Operations -----------------------------------

  const commitFloorPolygons = (polys, extraProps = {}) => {
    const valid = []
    const existingSigs = new Set(
      state.floors.filter(fl => (fl.f || 0) === f).map(fl => polySignature(fl.poly, f))
    )
    for (const rawPoly of polys) {
      const poly = cleanPolygon(rawPoly)
      if (poly.length < 3 || Math.abs(polygonAreaSigned(poly)) < 0.2) continue
      if (poly.some(([u, w]) => !isBuildableAt(u, w, f))) {
        return game.toast('Place floor slabs within the island')
      }
      const sig = polySignature(poly, f)
      if (!sig || existingSigs.has(sig)) continue
      existingSigs.add(sig)
      const { base, lift } = inferSiteElevation(poly[0][0], poly[0][1])
      valid.push({
        id: makeId('flr'),
        f,
        poly,
        base,
        lift,
        support: lift > 0.2 ? 'Stilts' : 'Slab',
        finish: activeFloorFinish,
        color: activeFloorTint,
        ...extraProps
      })
    }
    if (!valid.length) return
    commit(() => {
      state.floors.push(...valid)
    })
  }

  const commitWallSegments = (rawSegments, profile = wallProfile) => {
    if (!rawSegments.length) return
    const existingByKey = new Map(state.walls.map(e => [key(e), e]))
    const fresh = []

    for (const seg of rawSegments) {
      const edge = canonicalizeEdge({ ...seg, f, kind: profile })
      const mx = (edge.u1 + edge.u2) * 0.5
      const mz = (edge.w1 + edge.w2) * 0.5
      if (!isBuildableAt(mx, mz, f)) return game.toast('Build walls within the island')
      const k = key(edge)
      const old = existingByKey.get(k)
      if (old) {
        if ((old.kind || 'full') !== profile) {
          // Upgrade/convert existing barrier profile in place (e.g. Railing -> Half wall -> Full wall!)
          fresh.push({ replaceOld: old, edge })
        }
        continue
      }
      fresh.push({ replaceOld: null, edge })
    }
    if (!fresh.length) return

    const sampleEdge = fresh[0].edge
    const { base, lift } = inferSiteElevation(sampleEdge.u1, sampleEdge.w1)
    const prevRoomIds = new Set(plan.roomList.filter(r => r.f === f).map(r => polySignature(r.poly, f)))

    commit(() => {
      for (const item of fresh) {
        if (item.replaceOld) {
          item.replaceOld.kind = profile
          if (profile !== 'full') delete item.replaceOld.port
          continue
        }
        const e = {
          id: makeId(profile === 'railing' || profile === 'fence' ? 'ral' : 'wal'),
          ...item.edge,
          base,
          lift,
          roof: activeRoofStyle === 'None' ? 'Flat' : activeRoofStyle,
          support: 'Slab',
          ...(profile === 'railing' || profile === 'fence'
            ? { style: profile === 'fence' ? 'Wood' : 'White' }
            : { outer: activeWallFinish })
        }
        state.walls.push(e)
      }

      // If full walls closed a brand-new room loop, smartly seed missing floor slabs & trim 45° corners!
      if (profile === 'full') {
        const nextPlan = analyze(state.walls, state.storeys)
        const brandNewRooms = nextPlan.roomList.filter(
          rm => rm.f === f && !prevRoomIds.has(polySignature(rm.poly, f))
        )
        if (brandNewRooms.length) {
          const seeded = seedRoomFloors(state.floors, brandNewRooms, {
            base,
            lift,
            storeys: state.storeys,
            finish: activeFloorFinish,
            color: activeFloorTint,
            support: lift > 0.2 ? 'Stilts' : 'Slab'
          })
          if (seeded.length) state.floors.push(...seeded)
        }
        state.floors = trimFloorsAlongDiagonalWalls(state.floors, state.walls, nextPlan)
      }
    })

    if (game.vfx && profile !== 'railing' && profile !== 'fence') {
      const wallY = base + lift + storeyOffsetY(f, state.storeys)
      const vfxSegs = fresh.slice(0, 12).map(({ edge }) => ({
        startX: edge.u1,
        startZ: edge.w1,
        endX: edge.u2,
        endZ: edge.w2,
        y: wallY
      }))
      game.vfx.emitWallPlace(vfxSegs, [])
    }
  }

  const outlineFloorsWithProfile = (slabs, profile) => {
    const segs = []
    for (const slab of slabs) {
      for (let i = 0; i < slab.poly.length; i++) {
        const a = slab.poly[i]
        const b = slab.poly[(i + 1) % slab.poly.length]
        const { segments } = drawLatticeSegments(
          { u: a[0], w: a[1] },
          { u: b[0], w: b[1] },
          slab.f || f,
          { snap8Way: false, step: 2, kind: profile }
        )
        segs.push(...segments)
      }
    }
    commitWallSegments(segs, profile)
  }

  const applyOpeningToWalls = targetEdges => {
    const entry = OPENING_CATALOG.find(o => o.id === activeOpeningId) ?? OPENING_CATALOG[0]
    const fullOnly = targetEdges.filter(e => (e.kind || 'full') === 'full')
    const run = lineUp(fullOnly)
    if (!run.length) return game.toast('Select a straight full-height wall for an opening')

    const selectedSpan = run.slice(0, entry.maxBays)
    const totalLen = selectedSpan.reduce((s, e) => s + Math.hypot(e.u2 - e.u1, e.w2 - e.w1), 0)
    if (totalLen + 0.05 < entry.minLen) {
      return game.toast(`${entry.label} needs at least ${entry.minLen.toFixed(1)} m of wall`)
    }
    const id = makeId('prt')
    commit(() => {
      clearPorts(state.walls, selectedSpan)
      for (const [index, edge] of selectedSpan.entries()) {
        edge.port = {
          id,
          index,
          n: selectedSpan.length,
          style: entry.style,
          kind: entry.kind
        }
      }
    })
  }

  const resolveStairPlacement = (fromPt, toPt) => {
    const dx = toPt.x - fromPt.x
    const dz = toPt.z - fromPt.z
    const dist = Math.hypot(dx, dz)
    let yaw = stairYawOffset
    if (dist > 0.45) {
      const rawYaw = Math.atan2(dx, dz)
      const step45 = Math.PI / 4
      yaw = Math.round(rawYaw / step45) * step45
    }
    const dirX = Math.sin(yaw)
    const dirZ = Math.cos(yaw)

    // Snap foot cleanly to 0.5m precision
    let footX = Math.round(fromPt.x * 2) / 2
    let footZ = Math.round(fromPt.z * 2) / 2
    const footFloorY = houses.floorAt(footX, footZ, f)
    let baseY = footFloorY ?? height(footX, footZ)

    const storeyH = getStoreyHeight(f, state.storeys)
    let rise = storeyH
    let length = 4.0

    // Smart check 1: Is there a raised deck/foundation on the SAME storey right ahead?
    for (const probeDist of [1.6, 2.4, 3.2]) {
      const px = footX + dirX * probeDist
      const pz = footZ + dirZ * probeDist
      const aheadSlabY = houses.floorAt(px, pz, f)
      if (aheadSlabY !== undefined && aheadSlabY > baseY + 0.18 && aheadSlabY - baseY < storeyH * 0.92) {
        rise = aheadSlabY - baseY
        length = Math.max(1.2, Math.min(probeDist, Math.round(rise * 1.65 * 2) / 2))
        break
      }
    }

    // Smart check 2: Did the player start ON a raised 1F deck and drag OFF onto lower grass?
    if (f === 0 && footFloorY !== undefined) {
      const outX = footX + dirX * 2.2
      const outZ = footZ + dirZ * 2.2
      const outSlabY = houses.floorAt(outX, outZ, 0)
      const outGroundY = height(outX, outZ)
      if (outSlabY === undefined && footFloorY - outGroundY > 0.22 && dist > 0.6) {
        const stepRise = footFloorY - outGroundY
        const stepLen = Math.max(1.2, Math.round(stepRise * 1.6 * 2) / 2)
        footX = footX + dirX * stepLen
        footZ = footZ + dirZ * stepLen
        baseY = height(footX, footZ)
        rise = footFloorY - baseY
        length = stepLen
        yaw = yaw + Math.PI
      }
    }

    return {
      f,
      worldX: footX,
      worldZ: footZ,
      baseY,
      yaw,
      rise,
      length,
      width: STAIR_WIDTHS[stairWidth] || 1.84,
      style: stairStyle,
      rail: true,
      cutout: rise >= storeyH * 0.72
    }
  }

  const commitStair = (fromPt, toPt) => {
    const spec = resolveStairPlacement(fromPt, toPt)
    if (!isBuildableAt(spec.worldX, spec.worldZ, f)) return game.toast('Place stairs within the island')
    commit(() => {
      state.stairs.push({
        id: makeId('str'),
        ...spec
      })
    })
  }

  // ---- Wallpaper Click, Connected Wall-Run Drag & Eyedropper ---------------

  const sampleWallpaperAtEvent = event => {
    setRay(event)
    const hit = houses.pickWallHit(ray, f)
    if (!hit) return
    const wall = state.walls.find(e => key(e) === hit.id)
    if (!wall) return
    const info = wallInfo(wall, plan, state.storeys)
    const faces = resolveWallFaces(wall, info)
    activeWallFinish = hit.side === 'A' ? faces.styleA : faces.styleB
    activeWallTint = (hit.side === 'A' ? faces.tintA : faces.tintB) ?? null
    isEyedropper = false
    show()
  }

  const applyWallpaperPath = pathItems => {
    if (!pathItems?.length) return
    const byKey = new Map(state.walls.map(e => [key(e), e]))
    commit(() => {
      for (const item of pathItems) {
        const wall = byKey.get(item.key)
        if (!wall) continue
        const knd = wall.kind || 'full'
        if (knd === 'railing' || knd === 'fence') continue
        if (item.side === 'A') {
          wall.faceA = activeWallFinish
          wall.colorA = activeWallTint
        } else {
          wall.faceB = activeWallFinish
          wall.colorB = activeWallTint
        }
      }
    })
  }

  // ---- Selection Click Handler (Single-Select Default; Shift+Click Multi) --

  const chooseElement = (event, selectWhole = false) => {
    setRay(event)
    // Desktop: Shift+Click ONLY for multi-select; Coarse Touch: optional Multi latch
    const isAdditive =
      Boolean(event?.shiftKey) || (isMultiSelect && event?.pointerType === 'touch')

    const filterMap = {
      Walls: ['wall', 'railing'],
      Floors: ['floor'],
      Openings: ['wall'],
      Structure: ['stair', 'support'],
      Ground: ['path']
    }
    const allowed = selectFilter ? filterMap[selectFilter] || null : null

    if (!allowed || allowed.includes('wall') || allowed.includes('railing') || allowed.includes('floor') || allowed.includes('stair') || allowed.includes('support')) {
      const hit = houses.pickAny(ray, f, allowed)
      if (hit) {
        if (selectWhole && hit.kind === 'wall') {
          const edge = state.walls.find(w => key(w) === hit.id)
          if (edge) return selectConnectedStructure(edge)
        }

        const bucket =
          hit.kind === 'wall'
            ? wallIds
            : hit.kind === 'railing'
              ? railIds
              : hit.kind === 'floor'
                ? floorIds
                : hit.kind === 'stair'
                  ? stairIds
                  : supportIds

        if (hit.kind === 'wall' && hit.side) lastHitWallSide = hit.side
        const already = bucket.has(hit.id)
        const wasOnlySelection = already && totalSelectedCount() === 1

        if (!isAdditive) {
          clearAllSelections()
          if (!wasOnlySelection) bucket.add(hit.id)
        } else {
          if (already) bucket.delete(hit.id)
          else bucket.add(hit.id)
        }
        inspectorSubPage = ''
        syncHighlights()
        show()
        return
      }
    }

    if (!allowed || allowed.includes('path')) {
      const pId = paths.pick(ray)
      if (pId) {
        const already = pathIds.has(pId)
        const wasOnly = already && totalSelectedCount() === 1
        if (!isAdditive) {
          clearAllSelections()
          if (!wasOnly) pathIds.add(pId)
        } else {
          if (already) pathIds.delete(pId)
          else pathIds.add(pId)
        }
        inspectorSubPage = ''
        syncHighlights()
        show()
        return
      }
    }

    // Allow selecting placed furniture directly in unfiltered Select to jump smoothly to Furnish
    if (!selectFilter && !isAdditive) {
      const record = game.builder.pickObject(event)
      if (record) return inspect(record)
    }

    if (!isAdditive) {
      clearAllSelections()
      show()
    }
  }

  // ---- Mode & Storey Management --------------------------------------------

  const changeTool = next => {
    // Map legacy tool names if invoked externally
    const mapped =
      next === 'Decks'
        ? 'Floors'
        : next === 'Stairs'
          ? 'Structure'
          : next === 'Surfaces' || next === 'Finishes'
            ? 'Wallpaper'
            : next === 'Paths' || next === 'Greenery'
              ? 'Ground'
              : next

    if (next === 'Paths') groundKind = 'paths'
    if (next === 'Greenery') groundKind = 'greenery'

    if (mapped !== 'Select') {
      lastBuildTool = mapped
      selectFilter = ''
      isMultiSelect = false
    }
    if (mapped === 'Ground' && groundKind === 'greenery') {
      game.builder?.ensureCatalog?.()
    }
    tool = mapped
    inspectorSubPage = ''
    pendingStart = null
    shapePoints = []
    showRoof = mapped === 'Structure' && structureKind === 'roofs'
    paths.clearPreview()
    greenery.cancel()
    clearDynamicPreviews()
    clearAllSelections()
    show()
  }

  const setMode = next => {
    if (game.history.getIsRestoring() || mode === next) return
    cancel()
    shapePoints = []
    pendingStart = null
    clearDynamicPreviews()
    game.cancelOrbit()
    const entering = mode === 'play'
    if (entering) {
      previousYaw = game.orbit.yaw
      previousPitch = game.orbit.pitch
      center.copy(game.avatar.position)
      siteY = height(center.x, center.z)
      const cell = houses.locate(game.avatar.position)
      f = cell?.f || 0
      game.orbit.yaw = 0
      game.orbit.pitch = Math.PI / 4
      gridReveal.value = 0
    }
    if (mode === 'furnish') game.builder.toggle()
    mode = next
    if (next === 'furnish') game.builder.toggle()
    game.setBuilding(next !== 'play')
    if (next === 'play') {
      const feet = game.avatar.position
      const ground = houses.floorAt(feet.x, feet.z, 0)
      if (ground !== undefined && feet.y < ground) feet.y = ground
      f = 0
      game.orbit.yaw = previousYaw
      game.orbit.pitch = previousPitch
    }
    changeTool(next === 'build' ? lastBuildTool || 'Walls' : 'Walls')
  }

  const selectStorey = targetF => {
    const clamped = Math.max(0, Math.min(11, Math.floor(targetF)))
    if (clamped === f) return
    cancelSingleTouch()
    game.builder.deselect()
    while (state.storeys.length <= clamped) {
      state.storeys.push({ f: state.storeys.length, height: story })
    }
    f = clamped
    clearAllSelections()
    shapePoints = []
    pendingStart = null
    clearDynamicPreviews()
    show()
  }

  const addStorey = () => {
    if (state.storeys.length >= 12) return game.toast('Maximum storey height reached')
    const nextF = state.storeys.length
    commit(() => {
      state.storeys.push({ f: nextF, height: story })
      f = nextF
    })
    clearAllSelections()
    shapePoints = []
    pendingStart = null
    show()
  }

  const toggleStorey = () => {
    if (state.storeys.length <= 1) {
      addStorey()
      return
    }
    selectStorey((f + 1) % state.storeys.length)
  }

  const setStoreyHeight = nextH => {
    const h = T.MathUtils.clamp(Number(nextH) || story, 2.6, 5.2)
    commit(() => {
      while (state.storeys.length <= f) state.storeys.push({ f: state.storeys.length, height: story })
      state.storeys[f].height = h
    })
  }

  const traceFloorBelow = () => {
    if (f <= 0) return
    const belowWalls = state.walls.filter(
      e => (e.f || 0) === f - 1 && (e.kind || 'full') === 'full'
    )
    if (!belowWalls.length) return
    const existingKeys = new Set(state.walls.map(key))
    commit(() => {
      for (const e of belowWalls) {
        const copy = canonicalizeEdge({
          ...e,
          id: makeId('wal'),
          f
        })
        delete copy.port
        const k = key(copy)
        if (!existingKeys.has(k)) {
          existingKeys.add(k)
          state.walls.push(copy)
        }
      }
      const nextPlan = analyze(state.walls, state.storeys)
      const upperRooms = nextPlan.roomList.filter(rm => rm.f === f)
      const seeded = seedRoomFloors(state.floors, upperRooms, {
        base: belowWalls[0].base,
        lift: belowWalls[0].lift || 0,
        storeys: state.storeys,
        finish: activeFloorFinish,
        color: activeFloorTint
      })
      if (seeded.length) state.floors.push(...seeded)
    })
  }

  // ---- Pointer & Touch Gesture Machine (`DESIGN.md` §4 Compliant) ----------

  const isDragDrawTool = () => {
    if (mode !== 'build') return false
    if (tool === 'Select' && inspectorSubPage === 'move') return true
    if (tool === 'Walls' && (wallDrawMode === 'line' || wallDrawMode === 'box')) return true
    if (tool === 'Floors' && floorDrawMode === 'tile') return true
    if (tool === 'Openings') return true
    if (tool === 'Structure' && (structureKind === 'stairs' || (structureKind === 'columns' && supportKind === 'beam'))) return true
    if (tool === 'Ground') return true
    return false
  }

  const getGreeneryOptions = () => ({
    mixId: greeneryMix,
    asset: greeneryAsset,
    mode: greeneryMode,
    sizeId: greenerySize,
    density: greeneryDensity,
    scaleVariation: greeneryScaleVar
  })

  const detachBrushedRecords = list => {
    for (const rec of list) {
      const obj = game.objects.get(rec.uid)
      if (obj) {
        game.scenery?.remove(obj)
        game.objects.delete(rec.uid)
      }
      game.removeRecord?.(rec)
    }
    game.save?.()
  }

  const attachBrushedRecords = async list => {
    for (const rec of list) {
      await game.add?.(rec)
      game.appendRecord?.(rec)
    }
    game.save?.()
  }

  const commitGreeneryStroke = async result => {
    if (greeneryMode === 'erase') {
      if (!result.erasedIds.length) return
      const removed = []
      for (const uid of result.erasedIds) {
        const obj = game.objects.get(uid)
        const rec = obj?.userData?.record
        if (rec?.brushed) removed.push(rec)
      }
      if (!removed.length) return
      detachBrushedRecords(removed)
      game.history.record({
        undo: () => attachBrushedRecords(removed),
        redo: () => detachBrushedRecords(removed)
      })
      return
    }
    if (!result.placed.length) return
    const isBrushed = greeneryMode === 'brush'
    const created = result.placed.map(c => ({
      uid: game.uid(),
      asset: c.asset,
      x: c.x,
      z: c.z,
      r: c.r,
      scale: c.scale,
      lift: 0,
      ...(isBrushed ? { brushed: true } : {}),
      expanded: true,
      highlands: true
    }))
    await attachBrushedRecords(created)
    game.history.record({
      undo: () => detachBrushedRecords(created),
      redo: () => attachBrushedRecords(created)
    })
  }

  const startGreeneryAt = pt => {
    greenery.startStroke(state.paths)
    const opts = getGreeneryOptions()
    if (greeneryMode === 'erase') greenery.sampleEraseAt(pt.x, pt.z, opts, game.objects)
    else if (greeneryMode === 'place') greenery.sampleSingleAt(pt.x, pt.z, opts)
    else greenery.sampleScatterAt(pt.x, pt.z, opts, game.objects, houses.floorAt)
  }

  const pan = (session, event) => {
    const unit = (zoom * 0.788) / innerHeight
    const dx = (session.x - event.clientX) * unit
    const dz = ((session.y - event.clientY) * unit) / Math.sin(session.pitch)
    center.x = T.MathUtils.clamp(
      session.origin.x + dx * Math.cos(session.yaw) + dz * Math.sin(session.yaw),
      -140,
      140
    )
    center.z = T.MathUtils.clamp(
      session.origin.z - dx * Math.sin(session.yaw) + dz * Math.cos(session.yaw),
      -140,
      140
    )
  }

  const orbitDrag = (session, event) => {
    game.orbit.yaw = session.yaw + ((session.x - event.clientX) * 5) / innerWidth
    game.orbit.pitch = T.MathUtils.clamp(
      session.pitch + ((event.clientY - session.y) * 1.4) / innerHeight,
      0.52,
      1.32
    )
  }

  const begin = event => {
    if (mode === 'play' || game.isPaused?.() || game.history.getIsRestoring()) return
    const isFurnitureTap = mode === 'furnish' && event.button === 0
    if (isFurnitureTap && game.builder.pickObject(event)) return

    event.preventDefault()
    event.stopImmediatePropagation()
    if (gesture) return

    setRay(event)
    const wallpaperStartHit =
      mode === 'build' && tool === 'Wallpaper' && event.button === 0
        ? houses.pickWallHit(ray, f)
        : null
    const openingWallId =
      mode === 'build' && tool === 'Openings' ? houses.pick(ray, f) : null
    const groundStart =
      mode === 'build' && tool === 'Ground' ? groundPointAt(event) : null

    const rawFrom = planePointAt(event)
    const from =
      rawFrom ||
      (wallpaperStartHit
        ? {
            point: wallpaperStartHit.point.clone(),
            u1: Math.round(wallpaperStartHit.point.x),
            w1: Math.round(wallpaperStartHit.point.z),
            u2: Math.round(wallpaperStartHit.point.x / 2) * 2,
            w2: Math.round(wallpaperStartHit.point.z / 2) * 2,
            cell1U: Math.floor(wallpaperStartHit.point.x),
            cell1W: Math.floor(wallpaperStartHit.point.z),
            cell2U: Math.floor(wallpaperStartHit.point.x / 2) * 2,
            cell2W: Math.floor(wallpaperStartHit.point.z / 2) * 2
          }
        : null)
    if (!from) return

    const isTouch = event.pointerType === 'touch'
    const isPanBtn = event.button === 1 || (event.button === 2 && event.shiftKey)
    const isOrbitBtn = event.button === 2
    const wantsWallpaperDrag = Boolean(wallpaperStartHit && !isEyedropper)
    let cameraDrag = isPanBtn
      ? 'pan'
      : isOrbitBtn
        ? 'orbit'
        : mode === 'furnish'
          ? isTouch
            ? 'orbit'
            : 'pan'
          : !isDragDrawTool() && !wantsWallpaperDrag
            ? isTouch
              ? 'orbit'
              : 'pan'
            : isTouch
              ? 'touch-pending'
              : 'tool'

    const initialWallpaperPath = wantsWallpaperDrag
      ? [{ key: wallpaperStartHit.id, side: wallpaperStartHit.side }]
      : null
    if (initialWallpaperPath && !isTouch) {
      showWallFacePreview(initialWallpaperPath)
    }

    canvas.setPointerCapture(event.pointerId)
    gesture = {
      from,
      origin: center.clone(),
      id: event.pointerId,
      pointerType: event.pointerType,
      x: event.clientX,
      y: event.clientY,
      cameraDrag,
      openingWallId,
      wallpaperPath: initialWallpaperPath,
      button: event.button,
      yaw: game.orbit.yaw,
      pitch: game.orbit.pitch,
      pathPoints: groundStart && land(groundStart.x, groundStart.z) ? [groundStart] : [],
      wedgeCells: new Map()
    }

    // Desktop mouse starts Greenery brush immediately on pointerdown
    if (!isTouch && mode === 'build' && tool === 'Ground' && groundKind === 'greenery' && event.button === 0 && groundStart) {
      startGreeneryAt(groundStart)
      return
    }

    // Touch 380ms hold-to-draw contract (`DESIGN.md` §4)
    if (cameraDrag === 'touch-pending') {
      gesture.timer = setTimeout(() => {
        if (!gesture || gesture.moved) return
        gesture.cameraDrag = 'tool'
        gesture.latched = true
        if (tool === 'Wallpaper' && gesture.wallpaperPath) {
          showWallFacePreview(gesture.wallpaperPath)
          return
        }
        snapDot.position.set(from.u1, grid.position.y + 0.06, from.w1)
        snapDot.visible = true
        if (tool === 'Ground' && groundKind === 'greenery' && groundStart) {
          startGreeneryAt(groundStart)
        }
      }, 380)
      return
    }

    // Hold-to-select-building in Select mode
    if (mode === 'build' && tool === 'Select' && inspectorSubPage !== 'move' && event.button === 0) {
      gesture.timer = setTimeout(() => {
        if (!gesture || gesture.moved) return
        gesture.held = true
        chooseElement(event, true)
      }, 440)
    }
  }

  // Hover previews (even without pointer down!) for Shape, Wedge, Fill, Trace & Openings
  const updateHoverPreview = event => {
    if (mode !== 'build' || game.isPaused?.()) return
    if (tool === 'Ground' && groundKind === 'greenery') {
      const pt = groundPointAt(event)
      if (pt && land(pt.x, pt.z)) greenery.hover(pt.x, pt.z, getGreeneryOptions())
      return
    }

    if (tool === 'Wallpaper') {
      setRay(event)
      const hit = houses.pickWallHit(ray, f)
      if (hit) {
        showWallFacePreview([{ key: hit.id, side: hit.side }])
        if (isEyedropper) setTelemetryAt(event, 'Sample wallpaper')
        else setTelemetryAt(event, '')
      } else {
        clearDynamicPreviews()
      }
      return
    }

    const pt = planePointAt(event)
    if (!pt) return

    if (tool === 'Floors' && floorDrawMode === 'shape') {
      let targetU = pt.u1
      let targetW = pt.w1
      let canClose = false
      if (shapePoints.length >= 3) {
        const [s0u, s0w] = shapePoints[0]
        if (Math.hypot(pt.point.x - s0u, pt.point.z - s0w) < 0.85) {
          targetU = s0u
          targetW = s0w
          canClose = true
        }
      }
      closeRing.visible = shapePoints.length >= 3
      if (closeRing.visible) {
        closeRing.position.set(shapePoints[0][0], grid.position.y + 0.05, shapePoints[0][1])
      }

      if (!shapePoints.length) {
        updateSnapGuides(targetU, targetW, event, '')
        return
      }
      const previewPts = canClose ? [...shapePoints] : [...shapePoints, [targetU, targetW]]
      if (previewPts.length >= 3) {
        showPolygonPreview(previewPts)
        const area = Math.abs(polygonAreaSigned(previewPts))
        updateSnapGuides(
          targetU,
          targetW,
          event,
          canClose
            ? `Click to close · ${area.toFixed(1)} m²`
            : `${previewPts.length} pts · ${area.toFixed(1)} m²`
        )
      } else {
        floorPreviewMesh.visible = false
        const linePts = previewPts.map(([u, w]) => new T.Vector3(u, grid.position.y + 0.04, w))
        shapeOutline.geometry?.dispose()
        shapeOutline.geometry = new T.BufferGeometry().setFromPoints(linePts)
        shapeOutline.visible = true
        const last = shapePoints.at(-1)
        const segLen = Math.hypot(targetU - last[0], targetW - last[1])
        updateSnapGuides(targetU, targetW, event, `${segLen.toFixed(1)} m`)
      }
      return
    }

    if (tool === 'Floors' && floorDrawMode === 'tile') {
      if (floorPiece === 'wedge') {
        const cu = pt.cell1U
        const cw = pt.cell1W
        const corner = detectWedgeCorner(state.floors, f, cu, cw, 1, WEDGE_CORNERS[wedgeIndex])
        showPolygonPreview(makeWedgePoly(cu, cw, 1, corner))
        return
      }
      const size = floorPiece === 'quarter' ? 1 : 2
      const cu = size === 1 ? pt.cell1U : pt.cell2U
      const cw = size === 1 ? pt.cell1W : pt.cell2W
      showPolygonPreview(makeSquarePoly(cu, cw, size))
      return
    }

    if (tool === 'Floors' && floorDrawMode === 'fill') {
      const rm = plan.locateRoom(pt.point.x, pt.point.z, f)
      if (rm) showPolygonPreview(rm.poly)
      else clearDynamicPreviews()
      return
    }

    if (tool === 'Walls' && wallDrawMode === 'trace') {
      const edgeHit = findNearestFloorEdge(pt.point.x, pt.point.z, 1.0)
      if (edgeHit) {
        const hVal = wallProfile === 'curb' ? 0.45 : wallProfile === 'half' || wallProfile === 'railing' || wallProfile === 'fence' ? 1.1 : 0.6
        showSegmentBoxesPreview([edgeHit], hVal, 0.24)
        setTelemetryAt(
          event,
          event.shiftKey ? 'Shift+Click: Outline entire floor' : 'Click: Build along floor edge'
        )
      } else {
        clearDynamicPreviews()
      }
      return
    }

    if (tool === 'Walls' && pendingStart) {
      if (wallDrawMode === 'box') {
        const u0 = Math.min(pendingStart.u, pt.u1)
        const u1 = Math.max(pendingStart.u, pt.u1)
        const w0 = Math.min(pendingStart.w, pt.w1)
        const w1 = Math.max(pendingStart.w, pt.w1)
        if (u1 > u0 && w1 > w0) {
          const s1 = drawLatticeSegments({ u: u0, w: w0 }, { u: u1, w: w0 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
          const s2 = drawLatticeSegments({ u: u1, w: w0 }, { u: u1, w: w1 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
          const s3 = drawLatticeSegments({ u: u1, w: w1 }, { u: u0, w: w1 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
          const s4 = drawLatticeSegments({ u: u0, w: w1 }, { u: u0, w: w0 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
          const hVal = wallProfile === 'curb' ? 0.45 : 1.15
          showSegmentBoxesPreview([...s1, ...s2, ...s3, ...s4], hVal, 0.22)
          updateSnapGuides(pt.u1, pt.w1, event, `${u1 - u0} m × ${w1 - w0} m · ${(u1 - u0) * (w1 - w0)} m²`)
        }
        return
      }
      const { target, segments } = drawLatticeSegments(pendingStart, { u: pt.u1, w: pt.w1 }, f, {
        snap8Way: false,
        step: 1,
        kind: wallProfile
      })
      const hVal = wallProfile === 'curb' ? 0.45 : 1.15
      showSegmentBoxesPreview(segments, hVal, 0.22)
      const total = Math.hypot(target.u - pendingStart.u, target.w - pendingStart.w)
      updateSnapGuides(target.u, target.w, event, `${total.toFixed(1).replace(/\.0$/, '')} m`)
      return
    }

    if (tool === 'Walls' && wallDrawMode !== 'trace') {
      updateSnapGuides(pt.u1, pt.w1, event, '')
      return
    }

    if (tool === 'Structure' && structureKind === 'columns' && supportKind === 'column') {
      snapDot.position.set(pt.u1, grid.position.y + 0.05, pt.w1)
      snapDot.visible = true
      return
    }
  }

  const move = event => {
    if (!gesture) {
      updateHoverPreview(event)
      return
    }
    if (gesture.id !== event.pointerId) return
    event.stopImmediatePropagation()

    const distance = Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y)
    const threshold = gesture.pointerType === 'touch' ? 8 : 5
    if (distance < threshold && !gesture.moved) return

    clearTimeout(gesture.timer)
    if (gesture.cameraDrag === 'touch-pending') {
      // Finger moved before 380ms hold -> smoothly transitions to Orbit! (`DESIGN.md` §4)
      gesture.cameraDrag = 'orbit'
    }
    gesture.moved = true

    if (gesture.cameraDrag === 'pan') return pan(gesture, event)
    if (gesture.cameraDrag === 'orbit') return orbitDrag(gesture, event)

    // Tool active drag
    if (tool === 'Wallpaper') {
      if (!gesture.wallpaperPath?.length) return
      setRay(event)
      const hit = houses.pickWallHit(ray, f)
      if (hit) {
        const nextPath = extendWallFacePath(
          state.walls,
          plan,
          f,
          gesture.wallpaperPath,
          hit.id,
          hit.side
        )
        if (nextPath !== gesture.wallpaperPath) {
          gesture.wallpaperPath = nextPath
          showWallFacePreview(nextPath)
        }
      }
      const wallCount = gesture.wallpaperPath.length
      setTelemetryAt(
        event,
        wallCount > 1 ? `${wallCount} walls · ${wallFinishLabel(activeWallFinish)}` : wallFinishLabel(activeWallFinish)
      )
      return
    }

    if (tool === 'Ground') {
      if (groundKind === 'greenery') {
        const pt = groundPointAt(event)
        if (!pt) return
        const opts = getGreeneryOptions()
        if (greeneryMode === 'erase') greenery.sampleEraseAt(pt.x, pt.z, opts, game.objects)
        else if (greeneryMode === 'place') greenery.sampleSingleAt(pt.x, pt.z, opts)
        else greenery.sampleScatterAt(pt.x, pt.z, opts, game.objects, houses.floorAt)
        return
      }
      const pt = groundPointAt(event)
      if (!pt || !land(pt.x, pt.z)) return
      const last = gesture.pathPoints.at(-1)
      if (!last || Math.hypot(pt.x - last.x, pt.z - last.z) >= 0.45) {
        gesture.pathPoints.push(pt)
        paths.setPreview(gesture.pathPoints, pathWidth, houses.floorAt)
        const spine = samplePathSpine(gesture.pathPoints, 0.8)
        const len = spine.at(-1)?.dist ?? 0
        setTelemetryAt(event, `${len.toFixed(1)} m · ${pathSurface}`)
      }
      return
    }

    const to = planePointAt(event)
    if (!to) return
    const start = gesture.from

    if (tool === 'Select' && inspectorSubPage === 'move') {
      const du = to.u1 - start.u1
      const dw = to.w1 - start.w1
      gesture.moveDelta = { du, dw }
      updateSnapGuides(
        to.u1,
        to.w1,
        event,
        `Move ${du >= 0 ? '+' : ''}${du} m, ${dw >= 0 ? '+' : ''}${dw} m`
      )
      return
    }

    if (tool === 'Openings' && gesture.openingWallId) {
      setRay(event)
      const endId = houses.pick(ray, f)
      const firstEdge = state.walls.find(e => key(e) === gesture.openingWallId)
      const endEdge = state.walls.find(e => key(e) === endId)
      if (firstEdge && endEdge) {
        // Highlight collinear span between firstEdge and endEdge
        const sameFloor = state.walls.filter(
          e => (e.f || 0) === f && (e.kind || 'full') === 'full'
        )
        // Collect segments whose midpoints lie between firstEdge and endEdge on the same line
        const candidate = sameFloor.filter(e => {
          const run = lineUp([firstEdge, e])
          const mx = (e.u1 + e.u2) * 0.5
          const mz = (e.w1 + e.w2) * 0.5
          const minX = Math.min(firstEdge.u1, firstEdge.u2, endEdge.u1, endEdge.u2) - 0.05
          const maxX = Math.max(firstEdge.u1, firstEdge.u2, endEdge.u1, endEdge.u2) + 0.05
          const minZ = Math.min(firstEdge.w1, firstEdge.w2, endEdge.w1, endEdge.w2) - 0.05
          const maxZ = Math.max(firstEdge.w1, firstEdge.w2, endEdge.w1, endEdge.w2) + 0.05
          return (
            (e === firstEdge || run.length > 0 || lineUp([firstEdge, endEdge, e]).length > 0) &&
            mx >= minX &&
            mx <= maxX &&
            mz >= minZ &&
            mz <= maxZ
          )
        })
        const validRun = lineUp(candidate)
        if (validRun.length) {
          gesture.openingSpan = validRun
          showSegmentBoxesPreview(validRun, 2.2, 0.32)
        }
      }
      return
    }

    if (tool === 'Floors' && floorDrawMode === 'tile') {
      if (floorPiece === 'wedge') {
        const du = Math.abs(to.u1 - start.u1)
        const dw = Math.abs(to.w1 - start.w1)
        if (du >= 1 && dw >= 1) {
          const spanPoly = makeSpanWedgePoly(
            state.floors,
            f,
            start.u1,
            start.w1,
            to.u1,
            to.w1,
            wedgeIndex % 2 === 1
          )
          if (spanPoly) {
            gesture.spanWedgePoly = spanPoly
            showPolygonPreview(spanPoly)
            const area = Math.abs(polygonAreaSigned(spanPoly))
            updateSnapGuides(to.u1, to.w1, event, `${du} m × ${dw} m slant · ${area.toFixed(1)} m²`)
            return
          }
        }
        gesture.spanWedgePoly = null
        const cu = to.cell1U
        const cw = to.cell1W
        const corner = detectWedgeCorner(state.floors, f, cu, cw, 1, WEDGE_CORNERS[wedgeIndex])
        showPolygonPreview(makeWedgePoly(cu, cw, 1, corner))
        return
      }
      const step = floorPiece === 'quarter' ? 1 : 2
      const u0 = step === 1 ? Math.min(start.cell1U, to.cell1U) : Math.min(start.cell2U, to.cell2U)
      const w0 = step === 1 ? Math.min(start.cell1W, to.cell1W) : Math.min(start.cell2W, to.cell2W)
      const u1 = (step === 1 ? Math.max(start.cell1U, to.cell1U) : Math.max(start.cell2U, to.cell2U)) + step
      const w1 = (step === 1 ? Math.max(start.cell1W, to.cell1W) : Math.max(start.cell2W, to.cell2W)) + step
      const rectPoly = [
        [u0, w0],
        [u1, w0],
        [u1, w1],
        [u0, w1]
      ]
      gesture.floorRect = { u0, w0, u1, w1, step }
      showPolygonPreview(rectPoly)
      const widthM = u1 - u0
      const depthM = w1 - w0
      updateSnapGuides(u1, w1, event, `${widthM} m × ${depthM} m · ${widthM * depthM} m²`)
      return
    }

    if (tool === 'Structure') {
      if (structureKind === 'stairs') {
        const spec = resolveStairPlacement(start.point, to.point)
        const dirX = Math.sin(spec.yaw)
        const dirZ = Math.cos(spec.yaw)
        showSegmentBoxesPreview(
          [
            {
              u1: spec.worldX,
              w1: spec.worldZ,
              u2: spec.worldX + dirX * spec.length,
              w2: spec.worldZ + dirZ * spec.length
            }
          ],
          spec.rise * 0.5,
          spec.width,
          spec.baseY
        )
        setTelemetryAt(event, `Stairs · ${spec.rise.toFixed(1)} m rise`)
        return
      }
      if (structureKind === 'columns' && supportKind === 'beam') {
        const { target, segments } = drawLatticeSegments(
          { u: start.u1, w: start.w1 },
          { u: to.u1, w: to.w1 },
          f,
          { snap8Way: false, step: 1 }
        )
        const storeyH = getStoreyHeight(f, state.storeys)
        showSegmentBoxesPreview(segments, 0.24, 0.22, grid.position.y + storeyH - 0.35)
        const len = Math.hypot(target.u - start.u1, target.w - start.w1)
        updateSnapGuides(target.u, target.w, event, `Beam · ${len.toFixed(1).replace(/\.0$/, '')} m`)
        return
      }
    }

    if (tool !== 'Walls') return

    const originPt = pendingStart || { u: start.u1, w: start.w1 }
    if (wallDrawMode === 'box') {
      const u0 = Math.min(originPt.u, to.u1)
      const u1 = Math.max(originPt.u, to.u1)
      const w0 = Math.min(originPt.w, to.w1)
      const w1 = Math.max(originPt.w, to.w1)
      if (u1 > u0 && w1 > w0) {
        const s1 = drawLatticeSegments({ u: u0, w: w0 }, { u: u1, w: w0 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
        const s2 = drawLatticeSegments({ u: u1, w: w0 }, { u: u1, w: w1 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
        const s3 = drawLatticeSegments({ u: u1, w: w1 }, { u: u0, w: w1 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
        const s4 = drawLatticeSegments({ u: u0, w: w1 }, { u: u0, w: w0 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
        const all = [...s1, ...s2, ...s3, ...s4]
        gesture.wallPreviewSegs = all
        const hVal = wallProfile === 'curb' ? 0.45 : 1.15
        showSegmentBoxesPreview(all, hVal, 0.22)
        updateSnapGuides(to.u1, to.w1, event, `${u1 - u0} m × ${w1 - w0} m · ${(u1 - u0) * (w1 - w0)} m²`)
      }
      return
    }

    const { target, segments } = drawLatticeSegments(
      originPt,
      { u: to.u1, w: to.w1 },
      f,
      { snap8Way: false, step: 1, kind: wallProfile }
    )
    gesture.wallPreviewSegs = segments
    const hVal = wallProfile === 'curb' ? 0.45 : 1.15
    showSegmentBoxesPreview(segments, hVal, 0.22)
    const runLen = Math.hypot(target.u - originPt.u, target.w - originPt.w)
    updateSnapGuides(target.u, target.w, event, `${runLen.toFixed(1).replace(/\.0$/, '')} m`)
  }

  const cancel = () => {
    clearTimeout(gesture?.timer)
    paths.clearPreview()
    greenery.cancel()
    if (!(tool === 'Floors' && floorDrawMode === 'shape' && shapePoints.length)) {
      clearDynamicPreviews()
    }
    gesture = null
  }

  const release = event => {
    if (gesture?.id !== event.pointerId) return
    event.stopImmediatePropagation()
    const session = gesture
    const greeneryResult =
      tool === 'Ground' && groundKind === 'greenery' && session.button === 0 && session.cameraDrag === 'tool'
        ? greenery.finishStroke()
        : null
    cancel()

    if (greeneryResult) {
      void commitGreeneryStroke(greeneryResult)
      return
    }

    const to = planePointAt(event)
    if (session.held || session.button !== 0) return

    // If touch drag converted into camera orbit/pan, do NOT place geometry on finger lift!
    if (session.moved && (session.cameraDrag === 'orbit' || session.cameraDrag === 'pan')) {
      return
    }

    // Wallpaper click or connected wall-run drag works even when aiming above the grid horizon
    if (mode === 'build' && tool === 'Wallpaper') {
      if (isEyedropper) {
        if (!session.moved) sampleWallpaperAtEvent(event)
        return
      }
      if (session.wallpaperPath?.length) {
        let finalPath = session.wallpaperPath
        if (session.cameraDrag === 'tool') {
          setRay(event)
          const endHit = houses.pickWallHit(ray, f)
          if (endHit && endHit.id !== finalPath[finalPath.length - 1].key) {
            finalPath = extendWallFacePath(
              state.walls,
              plan,
              f,
              finalPath,
              endHit.id,
              endHit.side
            )
          }
        }
        applyWallpaperPath(finalPath)
      }
      return
    }

    if (!to) return

    if (mode === 'furnish' && !session.moved) return game.builder.tap(event)
    if (mode === 'furnish') return

    // 1. Select Mode
    if (tool === 'Select') {
      if (inspectorSubPage === 'move' && session.moved && session.moveDelta) {
        moveSelectionByLattice(session.moveDelta.du, session.moveDelta.dw)
        return
      }
      if (!session.moved) chooseElement(event, false)
      return
    }

    // 2. Ground Mode (Paths)
    if (tool === 'Ground') {
      if (groundKind === 'paths') {
        if (!session.moved) return chooseElement(event, false)
        if (session.pathPoints?.length >= 2) {
          const simplified = simplifyPathPoints(session.pathPoints, 1.5)
          if (simplified.length >= 2) {
            commit(() => {
              state.paths.push({
                id: game.uid(),
                points: simplified,
                surface: pathSurface,
                width: pathWidth
              })
            })
          }
        }
      }
      return
    }

    // 3. Openings Direct Placement
    if (tool === 'Openings') {
      if (session.moved && session.openingSpan?.length) {
        applyOpeningToWalls(session.openingSpan)
        return
      }
      if (!session.moved) {
        setRay(event)
        const hitId = houses.pick(ray, f)
        const edge = state.walls.find(e => key(e) === hitId)
        if (edge) {
          // If chosen opening requires 2 bays (e.g. Double door / Shutter), automatically include adjacent collinear bay!
          const entry = OPENING_CATALOG.find(o => o.id === activeOpeningId) ?? OPENING_CATALOG[0]
          let spanEdges = [edge]
          if (entry.minLen > Math.hypot(edge.u2 - edge.u1, edge.w2 - edge.w1) + 0.05) {
            const neighbor = state.walls.find(
              other =>
                other !== edge &&
                (other.f || 0) === f &&
                (other.kind || 'full') === 'full' &&
                lineUp([edge, other]).length === 2
            )
            if (neighbor) spanEdges = lineUp([edge, neighbor])
          }
          applyOpeningToWalls(spanEdges)
        }
      }
      return
    }

    // 5. Floors Tool (`Tile` | `Shape` | `Fill`)
    if (tool === 'Floors') {
      if (floorDrawMode === 'fill') {
        if (!session.moved) {
          const rm = plan.locateRoom(to.point.x, to.point.z, f)
          if (!rm) return game.toast('Tap inside an enclosed wall loop to fill')
          // Replace or seed floor inside this room
          commit(() => {
            // Update existing slabs inside this room, or insert room polygon if empty
            const insideSlabs = state.floors.filter(fl => {
              if ((fl.f || 0) !== f) return false
              const b = getPolygonBounds(fl.poly)
              return pointInPolygon((b.minU + b.maxU) * 0.5, (b.minW + b.maxW) * 0.5, rm.poly, 0.05)
            })
            if (insideSlabs.length) {
              for (const fl of insideSlabs) {
                fl.finish = activeFloorFinish
                fl.color = activeFloorTint
              }
            } else {
              const { base, lift } = inferSiteElevation(rm.poly[0][0], rm.poly[0][1])
              state.floors.push({
                id: makeId('flr'),
                f,
                poly: rm.poly.map(([u, w]) => [u, w]),
                base,
                lift,
                support: lift > 0.2 ? 'Stilts' : 'Slab',
                finish: activeFloorFinish,
                color: activeFloorTint
              })
            }
          })
        }
        return
      }

      if (floorDrawMode === 'shape') {
        if (session.moved) return
        const u = to.u1
        const w = to.w1
        if (!isBuildableAt(u, w, f)) return game.toast('Place floor points within the island')
        if (shapePoints.length >= 3) {
          const [s0u, s0w] = shapePoints[0]
          if (Math.hypot(to.point.x - s0u, to.point.z - s0w) < 0.85) {
            const finalPoly = [...shapePoints]
            shapePoints = []
            clearDynamicPreviews()
            commitFloorPolygons([finalPoly])
            show()
            return
          }
        }
        const prev = shapePoints.at(-1)
        if (!prev || prev[0] !== u || prev[1] !== w) {
          shapePoints = [...shapePoints, [u, w]]
          show()
        }
        return
      }

      // `tile` mode (`full` 2m, `quarter` 1m, `wedge` 1m or multi-square diagonal wedge!)
      if (floorPiece === 'wedge') {
        if (session.moved && session.spanWedgePoly) {
          commitFloorPolygons([session.spanWedgePoly])
          return
        }
        const cu = to.cell1U
        const cw = to.cell1W
        const corner = detectWedgeCorner(state.floors, f, cu, cw, 1, WEDGE_CORNERS[wedgeIndex])
        commitFloorPolygons([makeWedgePoly(cu, cw, 1, corner)])
        return
      }

      const step = floorPiece === 'quarter' ? 1 : 2
      if (session.moved && session.floorRect) {
        const { u0, w0, u1, w1 } = session.floorRect
        const polys = []
        for (let u = u0; u < u1; u += step) {
          for (let w = w0; w < w1; w += step) {
            polys.push(makeSquarePoly(u, w, step))
          }
        }
        commitFloorPolygons(polys)
        return
      }
      // Single stamp tap!
      const cu = step === 1 ? to.cell1U : to.cell2U
      const cw = step === 1 ? to.cell1W : to.cell2W
      commitFloorPolygons([makeSquarePoly(cu, cw, step)])
      return
    }

    // 6. Structure Tool (`Stairs` | `Columns & Beams` | `Roofs`)
    if (tool === 'Structure') {
      if (structureKind === 'stairs') {
        commitStair(session.from.point, to.point)
        return
      }
      if (structureKind === 'columns') {
        if (supportKind === 'beam') {
          if (!session.moved) return
          const { target } = drawLatticeSegments(
            { u: session.from.u1, w: session.from.w1 },
            { u: to.u1, w: to.w1 },
            f,
            { snap8Way: false, step: 1 }
          )
          if (target.u === session.from.u1 && target.w === session.from.w1) return
          commit(() => {
            state.supports.push({
              id: makeId('sup'),
              f,
              kind: 'beam',
              u1: session.from.u1,
              w1: session.from.w1,
              u2: target.u,
              w2: target.w,
              style: supportStyle
            })
          })
          return
        }
        // Column tap (toggles if column already at vertex!)
        if (!session.moved) {
          if (!isBuildableAt(to.u1, to.w1, f)) return game.toast('Place columns within the island')
          const existingIdx = state.supports.findIndex(
            sp => (sp.f || 0) === f && sp.kind !== 'beam' && sp.u === to.u1 && sp.w === to.w1
          )
          commit(() => {
            if (existingIdx >= 0) {
              state.supports.splice(existingIdx, 1)
            } else {
              state.supports.push({
                id: makeId('sup'),
                f,
                kind: 'column',
                u: to.u1,
                w: to.w1,
                style: supportStyle
              })
            }
          })
        }
        return
      }
      if (structureKind === 'roofs') {
        if (session.moved) return
        showRoof = true
        const rm = plan.locateRoom(to.point.x, to.point.z, f)
        if (rm) {
          const grp = plan.groups[rm.owner] || []
          commit(() => {
            for (const e of grp) {
              e.roof = activeRoofStyle
              e.roofColor = activeRoofTint || undefined
            }
          })
          return
        }
        setRay(event)
        const slabId = houses.pickFloor(ray, f)
        const slab = state.floors.find(fl => fl.id === slabId)
        if (slab) {
          commit(() => {
            if (activeRoofStyle === 'None') {
              slab.covered = false
            } else {
              slab.covered = true
              slab.roof = activeRoofStyle
              slab.roofColor = activeRoofTint
            }
          })
        } else {
          game.toast('Tap an enclosed room or floor deck to apply roof')
        }
        return
      }
    }

    // 7. Walls Tool (`Line` | `Box` | `Trace`)
    if (tool === 'Walls') {
      if (wallDrawMode === 'trace') {
        if (session.moved) return
        const edgeHit = findNearestFloorEdge(to.point.x, to.point.z, 1.0)
        if (!edgeHit) return game.toast('Tap along a floor edge to trace walls')
        if (event.shiftKey) {
          outlineFloorsWithProfile([edgeHit.slab], wallProfile)
        } else {
          const { segments } = drawLatticeSegments(
            { u: edgeHit.u1, w: edgeHit.w1 },
            { u: edgeHit.u2, w: edgeHit.w2 },
            f,
            { snap8Way: false, step: 2, kind: wallProfile }
          )
          commitWallSegments(segments, wallProfile)
        }
        return
      }

      const originPt = pendingStart || { u: session.from.u1, w: session.from.w1 }
      if (wallDrawMode === 'box') {
        const u0 = Math.min(originPt.u, to.u1)
        const u1 = Math.max(originPt.u, to.u1)
        const w0 = Math.min(originPt.w, to.w1)
        const w1 = Math.max(originPt.w, to.w1)
        if (u1 > u0 && w1 > w0) {
          const s1 = drawLatticeSegments({ u: u0, w: w0 }, { u: u1, w: w0 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
          const s2 = drawLatticeSegments({ u: u1, w: w0 }, { u: u1, w: w1 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
          const s3 = drawLatticeSegments({ u: u1, w: w1 }, { u: u0, w: w1 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
          const s4 = drawLatticeSegments({ u: u0, w: w1 }, { u: u0, w: w0 }, f, { snap8Way: false, step: 2, kind: wallProfile }).segments
          pendingStart = null
          clearDynamicPreviews()
          commitWallSegments([...s1, ...s2, ...s3, ...s4], wallProfile)
          return
        }
        // Start and release landed on the same corner -> arm/toggle two-tap start corner!
        pendingStart = pendingStart ? null : { u: to.u1, w: to.w1 }
        if (pendingStart) {
          snapDot.position.set(to.u1, grid.position.y + 0.06, to.w1)
          snapDot.visible = true
        } else {
          clearDynamicPreviews()
        }
        return
      }

      // `line` mode: works seamlessly for BOTH click-drag AND two-click (even if mouse jittered slightly on click 1!)
      const { segments } = drawLatticeSegments(originPt, { u: to.u1, w: to.w1 }, f, {
        snap8Way: false,
        step: 1,
        kind: wallProfile
      })
      if (segments.length > 0) {
        pendingStart = null
        clearDynamicPreviews()
        commitWallSegments(segments, wallProfile)
        return
      }
      // Start and release landed on the exact same grid vertex -> arm/toggle two-tap start point!
      pendingStart = pendingStart ? null : { u: to.u1, w: to.w1 }
      if (pendingStart) {
        snapDot.position.set(to.u1, grid.position.y + 0.06, to.w1)
        snapDot.visible = true
      } else {
        clearDynamicPreviews()
      }
    }
  }

  // ---- Pinch Zoom & 2-Finger Pan -------------------------------------------

  const cancelSingleTouch = () => {
    cancel()
    game.cancelOrbit()
    game.cancelPad()
    game.builder.cancelGesture()
  }

  const getOffset = (pair, rotation) => {
    const x = (pair.x / innerWidth) * 2 - 1
    const y = 1 - (pair.y / innerHeight) * 2
    const matrix = game.camera.projectionMatrixInverse
    const r = new T.Vector3(x, y, 0.5).applyMatrix4(matrix)
    r.applyQuaternion(rotation)
    const offset = new T.Vector3(0, 0, 1).applyQuaternion(rotation)
    const slope = Math.min(r.y, -0.001)
    const length = -offset.y / slope
    offset.addScaledVector(r, length)
    return offset
  }

  const getZoomPitch = dist => T.MathUtils.clamp(Math.PI / 4 + (dist - 30) * 0.004, 0.62, 1.14)

  const startPinch = start => {
    if (game.isPaused?.()) return null
    if (mode === 'play') return game.startZoom(start)
    const rotation = game.camera.quaternion.clone()
    const angles = new T.Euler(0, 0, 0, 'YXZ')
    const yaw = game.orbit.yaw
    const pitch = game.orbit.pitch
    const initial = zoom
    const offset = getOffset(start, rotation)
    const anchor = center.clone().addScaledVector(offset, initial)

    return pair => {
      const requested = (initial * start.span) / pair.span
      zoom = T.MathUtils.clamp(requested, 10, 85)
      const pitchShift = getZoomPitch(zoom) - getZoomPitch(initial)
      game.orbit.pitch = T.MathUtils.clamp(pitch + pitchShift, 0.52, 1.32)
      // Per DESIGN.md §4: avoid incidental rotation from two-finger twist!
      game.orbit.yaw = yaw
      angles.set(-game.orbit.pitch, game.orbit.yaw, 0, 'YXZ')
      rotation.setFromEuler(angles)
      const next = getOffset(pair, rotation)
      center.copy(anchor).addScaledVector(next, -zoom)
      center.x = T.MathUtils.clamp(center.x, -140, 140)
      center.z = T.MathUtils.clamp(center.z, -140, 140)
    }
  }

  game.history.setBeforeRestore(cancelSingleTouch)
  bindPinch({ canvas, cancel: cancelSingleTouch, start: startPinch, finish: game.endZoom })

  canvas.addEventListener(
    'wheel',
    event => {
      if (mode === 'play' || game.isPaused?.()) return
      zoom = T.MathUtils.clamp(zoom + event.deltaY * 0.025, 10, 85)
      game.orbit.pitch = getZoomPitch(zoom)
      event.preventDefault()
    },
    { passive: false }
  )
  canvas.addEventListener('pointerdown', begin, true)
  canvas.addEventListener('pointermove', move, true)
  canvas.addEventListener('pointerup', release, true)
  canvas.addEventListener('pointercancel', cancel, true)
  canvas.addEventListener('lostpointercapture', cancel, true)
  canvas.addEventListener('dblclick', event => {
    if (mode === 'build' && tool === 'Floors' && floorDrawMode === 'shape' && shapePoints.length >= 3) {
      event.preventDefault()
      closeShape()
    }
  })
  canvas.addEventListener('contextmenu', event => {
    if (mode === 'play') return
    event.preventDefault()
  })

  // ---- Public Tool & Keyboard Actions --------------------------------------

  const orbitStep = direction => {
    game.orbit.yaw += (direction * Math.PI) / 4
  }

  const toggleGrid = () => {
    isGridEnabled = !isGridEnabled
    game.builder.setGridEnabled(isGridEnabled)
    pushUi()
  }

  const cycleWallView = () => {
    const states = ['Cutaway', 'Full', 'Down']
    wallView = states[(states.indexOf(wallView) + 1) % states.length]
    showRoof = false
    show()
  }

  const toggleSelect = () => {
    if (tool === 'Select') changeTool(lastBuildTool || 'Walls')
    else changeTool('Select')
  }

  const setSelectFilter = next => {
    if (tool !== 'Select') return
    selectFilter = next === '' || selectFilter === next ? '' : next
    show()
  }

  const toggleMultiSelect = () => {
    isMultiSelect = !isMultiSelect
    show()
  }

  const rotateActive = () => {
    if (mode !== 'build') return false
    if (tool === 'Floors' && floorDrawMode === 'tile' && floorPiece === 'wedge') {
      wedgeIndex = (wedgeIndex + 1) % WEDGE_CORNERS.length
      show()
      return true
    }
    if (tool === 'Structure' && structureKind === 'stairs') {
      stairYawOffset = (stairYawOffset + Math.PI / 4) % (Math.PI * 2)
      return true
    }
    if (stairIds.size > 0) {
      const stairs = selectedStairs()
      commit(() => {
        for (const st of stairs) st.yaw = ((st.yaw || 0) + Math.PI / 4) % (Math.PI * 2)
      })
      return true
    }
    return false
  }

  const handleEscape = () => {
    if (mode === 'build') {
      if (shapePoints.length > 0) {
        shapePoints = []
        clearDynamicPreviews()
        show()
        return true
      }
      if (pendingStart) {
        pendingStart = null
        clearDynamicPreviews()
        return true
      }
      if (inspectorSubPage) {
        inspectorSubPage = ''
        show()
        return true
      }
      if (totalSelectedCount() > 0) {
        clearAllSelections()
        show()
        return true
      }
    }
    if (mode !== 'play') {
      setMode('play')
      return true
    }
    return false
  }

  const undoShapePoint = () => {
    if (!shapePoints.length) return
    shapePoints = shapePoints.slice(0, -1)
    if (!shapePoints.length) clearDynamicPreviews()
    show()
  }

  const closeShape = () => {
    if (shapePoints.length < 3) return
    const poly = [...shapePoints]
    shapePoints = []
    clearDynamicPreviews()
    commitFloorPolygons([poly])
    show()
  }

  const cancelShape = () => {
    shapePoints = []
    clearDynamicPreviews()
    show()
  }

  const applyInspectorSurface = id => {
    if (inspectorSubPage === 'floor-surface') {
      const floors = selectedFloors()
      commit(() => {
        for (const fl of floors) fl.finish = id
      })
    } else if (inspectorSubPage === 'rail-style') {
      const rails = selectedRails()
      commit(() => {
        for (const r of rails) r.style = id
      })
    } else if (inspectorSubPage === 'stair-style') {
      const stairs = selectedStairs()
      commit(() => {
        for (const st of stairs) st.style = id
      })
    } else if (inspectorSubPage === 'support-style') {
      const sups = selectedSupports()
      commit(() => {
        for (const sp of sups) sp.style = id
      })
    }
  }

  const applyInspectorTint = color => {
    if (inspectorSubPage === 'floor-surface') {
      const floors = selectedFloors()
      commit(() => {
        for (const fl of floors) fl.color = color
      })
    } else if (inspectorSubPage === 'rail-style') {
      const rails = selectedRails()
      commit(() => {
        for (const r of rails) r.color = color
      })
    }
  }

  const setSelectionLift = val => {
    const clamped = Math.round(T.MathUtils.clamp(Number(val) || 0, 0, 4) * 4) / 4
    const floors = selectedFloors()
    if (!floors.length) return
    commit(() => {
      for (const fl of floors) fl.lift = clamped
    })
  }

  const setSelectionSupport = sup => {
    const floors = selectedFloors()
    if (!floors.length) return
    commit(() => {
      for (const fl of floors) fl.support = sup
    })
  }

  const setSelectionWallProfile = prof => {
    const targets = [...selectedWalls(), ...selectedRails()]
    if (!targets.length) return
    commit(() => {
      const nextW = new Set()
      const nextR = new Set()
      for (const e of targets) {
        e.kind = prof
        if (prof !== 'full') delete e.port
        if (prof === 'railing' || prof === 'fence') {
          if (!e.style) e.style = prof === 'fence' ? 'Wood' : 'White'
          nextR.add(key(e))
        } else {
          nextW.add(key(e))
        }
      }
      wallIds.clear()
      railIds.clear()
      for (const k of nextW) wallIds.add(k)
      for (const k of nextR) railIds.add(k)
      inspectorSubPage = ''
    })
  }

  const setPathSurface = next => {
    pathSurface = next
    const sel = selectedPaths()
    if (sel.length) {
      commit(() => {
        for (const p of sel) p.surface = next
      })
      return
    }
    show()
  }

  const setPathWidth = next => {
    pathWidth = next
    const sel = selectedPaths()
    if (sel.length) {
      commit(() => {
        for (const p of sel) p.width = next
      })
      return
    }
    show()
  }

  const eraseSelectedPath = () => {
    if (selectedPaths().length) deleteSelection()
  }

  const clearPathSelection = () => {
    pathIds.clear()
    paths.highlight(pathIds)
    show()
  }

  const mergeSelectedPaths = () => {
    const sel = selectedPaths()
    if (sel.length !== 2 || totalSelectedCount() !== 2) return
    const [first, second] = sel
    if (!pathsOverlap(first, second)) return
    commit(() => {
      const merged = mergeTwoPaths(first, second)
      state.paths = state.paths
        .filter(p => p.id !== second.id)
        .map(p => (p.id === first.id ? merged : p))
      pathIds.clear()
      pathIds.add(merged.id)
    })
  }

  const getSolids = () => [...houses.solids, ...paths.solids]

  const aim = focus => {
    if (mode === 'play') return
    const base = houses.floorAt(center.x, center.z, 0)
    const nearWall =
      selectedWalls()[0] ||
      state.walls.find(e => Math.hypot((e.u1 + e.u2) * 0.5 - center.x, (e.w1 + e.w2) * 0.5 - center.z) < 14)
    const nearFloor =
      selectedFloors()[0] ||
      state.floors.find(fl => {
        const b = getPolygonBounds(fl.poly)
        return Math.hypot((b.minU + b.maxU) * 0.5 - center.x, (b.minW + b.maxW) * 0.5 - center.z) < 14
      })
    siteY = base ?? height(center.x, center.z)
    if (nearFloor) siteY = nearFloor.base + (nearFloor.lift || 0)
    else if (nearWall) siteY = (nearWall.base || siteY) + (nearWall.lift || 0)

    const planeY = siteY + storeyOffsetY(f, state.storeys) + 0.15
    const gx = Math.round(center.x / 2) * 2
    const gz = Math.round(center.z / 2) * 2
    grid.position.set(gx, planeY, gz)
    subGrid.position.set(gx, planeY + 0.004, gz)
    focus.set(center.x, planeY, center.z)
    gridOrigin.value.set(center.x, center.z)
  }

  const update = (dt, isOverview = false) => {
    const showMainGrid = mode === 'build' && isGridEnabled && !showRoof && !game.isPaused?.()
    grid.visible = showMainGrid
    const wantsSubGrid =
      showMainGrid &&
      ((tool === 'Floors' && (floorDrawMode === 'shape' || floorPiece !== 'full')) ||
        tool === 'Walls' ||
        (tool === 'Structure' && structureKind === 'columns'))
    subGrid.visible = wantsSubGrid

    const reveal = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : dt / 0.38
    gridReveal.value = Math.min(19, gridReveal.value + reveal * 19)
    houses.update(dt, mode, f, showRoof, center, isOverview, wallView)
    const inside = mode === 'play' && !isOverview ? houses.locate(game.avatar.position) : null
    paths.root.visible = !inside
  }

  const groundAt = (x, z) => {
    const level = houses.floorAt(x, z, f)
    return level ?? height(x, z)
  }

  const inspect = record => {
    const wasPlaying = mode === 'play'
    const yaw = game.orbit.yaw
    setMode('furnish')
    game.orbit.yaw = yaw
    center.set(record.x, 0, record.z)
    f = record.storey || 0
    if (wasPlaying) zoom = 26
    game.builder.selectObject(record)
    show()
  }

  show()

  return {
    inspect,
    distance: () => zoom,
    houses,
    paths,
    getSolids,
    aim,
    update,
    groundAt,
    level: () => f,
    exit: () => setMode('play'),
    handleEscape,
    rotateActive,
    deleteSelection,
    clearSelection: () => {
      clearAllSelections()
      show()
    },
    isEditing: () => mode !== 'play',
    orbitStep,
    cancel: cancelSingleTouch,
    setMode,
    toggleGrid,
    cycleWallView,
    toggleStorey,
    selectStorey,
    addStorey,
    setStoreyHeight,
    toggleBlueprintGuide: () => {
      showBlueprintGuide = !showBlueprintGuide
      show()
    },
    traceFloorBelow,
    selectTool: changeTool,
    toggleSelect,
    setSelectFilter,
    toggleMultiSelect,
    setInspectorSubPage: p => {
      inspectorSubPage = p
      show()
    },
    applyInspectorSurface,
    applyInspectorTint,
    setSelectionLift,
    setSelectionSupport,
    setSelectionWallProfile,
    outlineSelectedFloors: prof => {
      const fls = selectedFloors()
      if (fls.length) {
        outlineFloorsWithProfile(fls, prof)
        inspectorSubPage = ''
        show()
      }
    },
    setFloorDrawMode: m => {
      floorDrawMode = m
      shapePoints = []
      clearDynamicPreviews()
      show()
    },
    setFloorPiece: p => {
      floorPiece = p
      clearDynamicPreviews()
      show()
    },
    rotateWedge: () => {
      wedgeIndex = (wedgeIndex + 1) % WEDGE_CORNERS.length
      show()
    },
    undoShapePoint,
    closeShape,
    cancelShape,
    setActiveFloorFinish: fin => {
      activeFloorFinish = fin
      show()
    },
    setActiveFloorTint: col => {
      activeFloorTint = col
      show()
    },
    setWallProfile: prof => {
      wallProfile = prof
      pendingStart = null
      clearDynamicPreviews()
      show()
    },
    setWallDrawMode: dm => {
      wallDrawMode = dm
      pendingStart = null
      clearDynamicPreviews()
      show()
    },
    setActiveOpening: id => {
      activeOpeningId = id
      show()
    },
    setStructureKind: k => {
      structureKind = k
      showRoof = k === 'roofs'
      clearDynamicPreviews()
      show()
    },
    setStairStyle: s => {
      stairStyle = s
      show()
    },
    setStairWidth: w => {
      stairWidth = w
      show()
    },
    setSupportKind: k => {
      supportKind = k
      clearDynamicPreviews()
      show()
    },
    setSupportStyle: s => {
      supportStyle = s
      show()
    },
    setActiveRoofStyle: s => {
      activeRoofStyle = s
      showRoof = true
      show()
    },
    setActiveRoofTint: c => {
      activeRoofTint = c
      showRoof = true
      show()
    },
    setFinishScope: sc => {
      finishScope = sc
      show()
    },
    setFinishTarget: tg => {
      finishTarget = tg
      show()
    },
    toggleEyedropper: () => {
      isEyedropper = !isEyedropper
      show()
    },
    setActiveWallFinish: fin => {
      activeWallFinish = fin
      show()
    },
    setActiveWallTint: col => {
      activeWallTint = col
      show()
    },
    setGroundKind: gk => {
      groundKind = gk
      if (gk === 'greenery') game.builder?.ensureCatalog?.()
      paths.clearPreview()
      greenery.cancel()
      show()
    },
    setPathSurface,
    setPathWidth,
    eraseSelectedPath,
    clearPathSelection,
    mergeSelectedPaths,
    setGreeneryMix: next => {
      greeneryMix = next
      greeneryAsset = null
      if (greeneryMode === 'erase') greeneryMode = 'brush'
      show()
    },
    setGreeneryAsset: asset => {
      greeneryAsset = asset
      if (greeneryMode === 'erase') greeneryMode = 'place'
      show()
    },
    setGreeneryMode: next => {
      greeneryMode = next
      show()
    },
    setGreenerySize: next => {
      greenerySize = next
      show()
    },
    setGreeneryDensity: next => {
      greeneryDensity = T.MathUtils.clamp(Number(next) || 0.6, 0.15, 1)
      pushUi()
    },
    setGreeneryScaleVar: next => {
      greeneryScaleVar = T.MathUtils.clamp(Number(next) || 0, 0, 0.5)
      pushUi()
    },
    // Legacy aliases
    toggleRoomTool: () => {
      wallDrawMode = wallDrawMode === 'box' ? 'line' : 'box'
      show()
    },
    setDeckTool: () => {},
    getState: () => state
  }
}
