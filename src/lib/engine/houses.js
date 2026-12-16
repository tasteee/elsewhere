import * as T from 'three/webgpu'
import {
  analyze,
  key,
  tile,
  story,
  getStoreyHeight,
  storeyOffsetY,
  elevation,
  ensureLatticeCoords,
  lineUp,
  distToSegmentSq,
  pointInPolygon,
  getPolygonBounds,
  triangulatePolygon,
  normalizeHomesState
} from './plan.js'
import {
  makeWall,
  makeFloorSlab,
  makeSteps,
  makeDoor,
  makePolygonRoof,
  makeRailing,
  makeSupport,
  wallInfo,
  getWallColor,
  resolveWallFaces
} from './house-art.js'
import { height } from './landscape.js'

const selectionMaterial = new T.MeshBasicMaterial({
  color: 0xb8ff59,
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
  side: T.DoubleSide
})

// Height factor of a lowered wall, shared by Cutaway and Walls Down.
const stubFactor = 0.16
// Below this an opening bay swaps to its stub and drops its glass and door.
const openingSwapFactor = 0.3

// Oriented 2D capsule/segment barrier for walls, railings, doors & stairs at any angle!
const segmentBarrier = (x1, z1, x2, z2, halfThick, bottom, top, padding = 0.29) => {
  const r = halfThick + padding
  const rSq = r * r
  const minX = Math.min(x1, x2) - r
  const maxX = Math.max(x1, x2) + r
  const minZ = Math.min(z1, z2) - r
  const maxZ = Math.max(z1, z2) + r
  const touches = (east, south) => {
    if (east < minX || east > maxX || south < minZ || south > maxZ) return false
    return distToSegmentSq(east, south, x1, z1, x2, z2) < rSq
  }
  return { bottom, top, touches }
}

// Oriented 2D box barrier (used for rotated stair treads & columns)
const orientedBoxBarrier = (cx, cz, halfW, halfL, yaw, bottom, top, padding = 0.01) => {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  const hw = halfW + padding
  const hl = halfL + padding
  const reach = Math.hypot(hw, hl)
  const touches = (east, south) => {
    const dx = east - cx
    const dz = south - cz
    if (dx * dx + dz * dz > reach * reach) return false
    // Local Z of stair points along (sin(yaw), cos(yaw)), local X along (cos(yaw), -sin(yaw))
    const lx = Math.abs(dx * cos - dz * sin)
    const lz = Math.abs(dx * sin + dz * cos)
    return lx <= hw && lz <= hl
  }
  return { bottom, top, touches }
}

// Arbitrary polygon floor barrier (with stairwell headroom cutouts subtracted!)
const polygonFloorBarrier = (poly, bounds, bottom, top, cutouts = [], padding = 0.015) => {
  const minX = bounds.minU - padding
  const maxX = bounds.maxU + padding
  const minZ = bounds.minW - padding
  const maxZ = bounds.maxW + padding
  const touches = (east, south) => {
    if (east < minX || east > maxX || south < minZ || south > maxZ) return false
    for (const cut of cutouts) {
      const dx = east - cut.cx
      const dz = south - cut.cz
      const lx = dx * cut.cos - dz * cut.sin
      const lz = dx * cut.sin + dz * cut.cos
      if (Math.abs(lx) < cut.halfW - 0.04 && Math.abs(lz) < cut.halfL - 0.04) return false
    }
    return pointInPolygon(east, south, poly, padding)
  }
  return { bottom, top, touches }
}

const buildPolygonOutlineMesh = (poly, yOffset = 0.035) => {
  const bounds = getPolygonBounds(poly)
  const cx = (bounds.minU + bounds.maxU) * 0.5
  const cz = (bounds.minW + bounds.maxW) * 0.5
  const tris = triangulatePolygon(poly)
  const positions = []
  for (const [a, b, c] of tris) {
    positions.push(
      a[0] - cx,
      yOffset,
      a[1] - cz,
      c[0] - cx,
      yOffset,
      c[1] - cz,
      b[0] - cx,
      yOffset,
      b[1] - cz
    )
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, selectionMaterial)
  mesh.visible = false
  return mesh
}

// 2D segment intersection test for CPU light ray occlusion
const segmentsCross2D = (ax, az, bx, bz, cx, cz, dx, dz) => {
  const rx = bx - ax
  const rz = bz - az
  const sx = dx - cx
  const sz = dz - cz
  const denom = rx * sz - rz * sx
  if (Math.abs(denom) < 1e-5) return null
  const ox = cx - ax
  const oz = cz - az
  const t = (ox * sz - oz * sx) / denom
  const u = (ox * rz - oz * rx) / denom
  if (t > 0.002 && t < 0.998 && u >= -0.003 && u <= 1.003) return t
  return null
}

export const createHouses = game => {
  const root = new T.Group()
  game.scene.add(root)

  const wallMeshes = new Map() // key(edge) -> mesh
  const wallRecords = new Map() // key(edge) -> { edge, info }
  const railMeshes = new Map() // key(edge) -> mesh
  const floorMeshes = new Map() // slab.id -> mesh
  const stairMeshes = new Map() // stair.id -> mesh
  const supportMeshes = new Map() // sup.id -> mesh

  const floors = []
  const floorSlabsByLevel = new Map() // f -> FloorSlab[]
  const lightWalls = []
  const roofs = []
  const entries = []
  const solids = []
  const windows = []
  const steps = []
  const world = game.world

  let currentState = normalizeHomesState(null)
  let plan = analyze([])
  let inside = null
  let lastMask = ''
  let selectedWalls = new Set()

  const add = (mesh, owner, f) => {
    mesh.userData.owner = owner
    mesh.userData.floor = f
    root.add(mesh)
    return mesh
  }

  const floorAt = (x, z, f = 0) => {
    const slabs = floorSlabsByLevel.get(f) || []
    let bestY = undefined
    for (const slab of slabs) {
      if (pointInPolygon(x, z, slab.poly, 0.02)) {
        const y = elevation(slab, currentState.storeys)
        if (bestY === undefined || y > bestY) bestY = y
      }
    }
    if (bestY !== undefined) return bestY
    const rm = plan.locateRoom?.(x, z, f)
    return rm ? rm.y : undefined
  }

  const anchorObject = object => {
    const record = object.userData.record
    if (!record) return
    const floor = record.storey || 0
    const rm = plan.locateRoom?.(record.x, record.z, floor)
    const slabY = floorAt(record.x, record.z, floor)
    const isOriginal = record.lift === undefined
    const shouldHide = Boolean((rm || (floor === 0 && slabY !== undefined)) && isOriginal)
    object.userData.suppressed = shouldHide
    object.visible = !shouldHide
    const base = slabY ?? rm?.y ?? height(record.x, record.z)
    object.position.y = base + (record.lift || 0)
    delete object.userData.pickBounds
  }

  const addStairInstance = (stair, owner = -1, registerSelectable = true) => {
    const mesh = makeSteps(stair)
    add(mesh, owner, stair.f || 0)
    if (registerSelectable && stair.id) {
      mesh.userData.stairId = stair.id
      mesh.userData.isStair = true
      const rise = Math.max(0.2, Number(stair.rise) || story)
      const length = Math.max(0.8, Number(stair.length) || 4)
      const width = Math.max(0.8, Number(stair.width) || 1.84)
      const mark = new T.Mesh(new T.BoxGeometry(width + 0.14, rise + 0.12, length + 0.14), selectionMaterial)
      mark.position.set(0, rise * 0.5, length * 0.5)
      mark.visible = false
      mesh.add(mark)
      stairMeshes.set(stair.id, mesh)
    }

    const rise = Math.max(0.2, Number(stair.rise) || story)
    const length = Math.max(0.8, Number(stair.length) || 4)
    const width = Math.max(0.8, Number(stair.width) || 1.84)
    const stepsCount = Math.max(2, Math.round(rise / 0.2))
    const run = length / stepsCount
    const yaw = stair.yaw || 0
    const dirX = Math.sin(yaw)
    const dirZ = Math.cos(yaw)

    for (let index = 0; index < stepsCount; index++) {
      const dist = run * (index + 0.5)
      const cx = stair.worldX + dirX * dist
      const cz = stair.worldZ + dirZ * dist
      const topY = stair.baseY + (rise * (index + 1)) / stepsCount
      const stepCol = orientedBoxBarrier(cx, cz, width * 0.5, run * 0.5, yaw, stair.baseY, topY, 0.005)
      steps.push(stepCol)
      solids.push(stepCol)
    }
  }

  const addEntry = (portGroupEdges, info0) => {
    const firstEdge = portGroupEdges[0]
    const port = firstEdge.port
    if (!port || port.kind === 'arch') return // Open archways have no moving leaf or door collider!

    const ordered = lineUp(portGroupEdges)
    const runEdges = ordered.length ? ordered : [firstEdge]
    const totalLength = runEdges.reduce((acc, e) => acc + Math.hypot(e.u2 - e.u1, e.w2 - e.w1), 0)

    // Exact center and axis along the contiguous run
    let startU = runEdges[0].u1
    let startW = runEdges[0].w1
    let endU = runEdges.at(-1).u2
    let endW = runEdges.at(-1).w2
    if (runEdges.length > 1) {
      // Match start->end chain direction
      const second = runEdges[1]
      const sharesEnd =
        (Math.abs(runEdges[0].u2 - second.u1) < 0.01 && Math.abs(runEdges[0].w2 - second.w1) < 0.01) ||
        (Math.abs(runEdges[0].u2 - second.u2) < 0.01 && Math.abs(runEdges[0].w2 - second.w2) < 0.01)
      if (!sharesEnd) {
        startU = runEdges[0].u2
        startW = runEdges[0].w2
      }
      const prev = runEdges.at(-2)
      const last = runEdges.at(-1)
      const lastStartMatches =
        (Math.abs(last.u1 - prev.u1) < 0.01 && Math.abs(last.w1 - prev.w1) < 0.01) ||
        (Math.abs(last.u1 - prev.u2) < 0.01 && Math.abs(last.w1 - prev.w2) < 0.01)
      endU = lastStartMatches ? last.u2 : last.u1
      endW = lastStartMatches ? last.w2 : last.w1
    }

    const centerX = (startU + endU) * 0.5
    const centerZ = (startW + endW) * 0.5
    const axis = -Math.atan2(endW - startW, endU - startU)
    const runInfo = {
      centerX,
      centerZ,
      y: info0.y,
      axis,
      totalLength,
      storeyHeight: info0.storeyHeight
    }

    const mesh = makeDoor(port, runInfo)
    const primaryKey = key(firstEdge)
    mesh.userData.id = primaryKey
    add(mesh, info0.owner, firstEdge.f)

    const doorTop = Math.min(info0.storeyHeight - 0.35, 2.72)
    const block = segmentBarrier(startU, startW, endU, endW, 0.09, info0.y, info0.y + doorTop)
    const leaves = []
    const isPair = port.style === 'Double'
    const isSwing = port.kind === 'door'
    const swingFlip = port.flip ? -1 : 1

    if (isSwing) {
      const spanW = Math.max(0.7, totalLength - 0.32)
      const half = spanW / 2
      const leaf = isPair ? half : spanW
      mesh.geometry.translate(leaf / 2, 0, 0)
      mesh.translateX(-half)
      leaves.push(mesh)
      if (isPair) {
        const other = mesh.clone()
        other.translateX(spanW)
        other.scale.x = -1
        add(other, info0.owner, firstEdge.f)
        leaves.push(other)
      }
    }

    const entry = {
      mesh,
      leaves,
      x: centerX,
      z: centerZ,
      axis,
      swingSign: info0.outside * swingFlip,
      block,
      info: info0,
      port,
      edge: firstEdge,
      runEdges,
      open: port.previewOpen === true,
      progress: port.previewOpen === true ? 1 : 0
    }
    entries.push(entry)
    solids.push({ ...block, touches: (x, z) => !entry.open && block.touches(x, z) })

    // Auto entry steps on raised ground-floor exterior doors when no deck/floor slab already sits outside
    const exterior = info0.front !== info0.back
    const raised = exterior && firstEdge.f === 0 && (firstEdge.lift || 0) > 0.05
    if (!raised) return
    const outX = info0.outwardX
    const outZ = info0.outwardZ
    const testX = centerX + outX * 0.9
    const testZ = centerZ + outZ * 0.9
    if (floorAt(testX, testZ, 0) !== undefined) return

    const stepLen = Math.max(1, (firstEdge.lift || 0) * 1.55)
    const footX = centerX + outX * stepLen
    const footZ = centerZ + outZ * stepLen
    const footY = height(footX, footZ)
    const rise = info0.y - footY
    if (rise <= 0.12) return
    addStairInstance(
      {
        f: 0,
        worldX: footX,
        worldZ: footZ,
        baseY: footY,
        yaw: Math.atan2(-outX, -outZ),
        rise,
        length: stepLen,
        width: Math.max(1.1, totalLength - 0.25),
        style: 'Oak',
        rail: rise > 0.9
      },
      info0.owner,
      false
    )
  }

  const computeCornerCaps = walls => {
    const vertexEdges = new Map()
    for (const e of walls) {
      const knd = e.kind || 'full'
      if (knd === 'railing' || knd === 'fence') continue
      ensureLatticeCoords(e)
      for (const vk of [`${e.u1},${e.w1},${e.f}`, `${e.u2},${e.w2},${e.f}`]) {
        if (!vertexEdges.has(vk)) vertexEdges.set(vk, [])
        vertexEdges.get(vk).push(e)
      }
    }
    const caps = new Map()
    for (const e of walls) {
      const knd = e.kind || 'full'
      if (knd === 'railing' || knd === 'fence') continue
      const k = key(e)
      const du = e.u2 - e.u1
      const dw = e.w2 - e.w1
      const checkVertex = (u, w) => {
        const list = vertexEdges.get(`${u},${w},${e.f}`) || []
        if (list.length < 2) return false
        // Only the lowest-key edge at a shared angled corner emits the miter post (no overlapping Z-fighting!)
        const nonCollinear = list.some(other => {
          if (other === e) return false
          const odu = other.u2 - other.u1
          const odw = other.w2 - other.w1
          return Math.abs(du * odw - dw * odu) > 0.01
        })
        if (!nonCollinear) return false
        const minK = list.map(key).sort()[0]
        return minK === k
      }
      caps.set(k, {
        start: checkVertex(e.u1, e.w1),
        end: checkVertex(e.u2, e.w2)
      })
    }
    return caps
  }

  const rebuild = rawState => {
    currentState =
      rawState?.version === 2 && Array.isArray(rawState.floors)
        ? rawState
        : normalizeHomesState(rawState)

    root.traverse(part => {
      if (part.material?.isMeshPhysicalNodeMaterial) part.material.dispose()
      part.geometry?.dispose()
      part.userData.fullGeometry?.dispose()
      part.userData.stubGeometry?.dispose()
    })

    const priorFactors = new Map()
    for (const [id, mesh] of wallMeshes) {
      if (!mesh.userData.isNew) priorFactors.set(id, mesh.scale.y)
    }

    root.clear()
    wallMeshes.clear()
    wallRecords.clear()
    railMeshes.clear()
    floorMeshes.clear()
    stairMeshes.clear()
    supportMeshes.clear()
    floorSlabsByLevel.clear()
    for (const list of [floors, roofs, entries, solids, steps, windows, lightWalls]) list.length = 0

    const { storeys } = currentState
    plan = analyze(currentState.walls, storeys)

    // Index explicit FloorSlabs by storey
    for (const slab of currentState.floors) {
      const f = Number(slab.f) || 0
      if (!floorSlabsByLevel.has(f)) floorSlabsByLevel.set(f, [])
      floorSlabsByLevel.get(f).push(slab)
    }

    for (const object of game.objects.values()) anchorObject(object)
    lastMask = ''

    // Compute upper-floor stairwell cutouts from stairs that rise into an upper floor
    const stairCutouts = []
    for (const st of currentState.stairs) {
      if (st.cutout === false) continue
      const f = Number(st.f) || 0
      const storeyH = getStoreyHeight(f, storeys)
      if ((Number(st.rise) || storeyH) < storeyH * 0.72) continue
      const yaw = st.yaw || 0
      const dirX = Math.sin(yaw)
      const dirZ = Math.cos(yaw)
      const len = Number(st.length) || 4
      const wid = Number(st.width) || 1.84
      // Cut headroom over the first 82% of the stair run so the top arrival step connects flush to the landing!
      const cutLen = len * 0.84
      const cx = st.worldX + dirX * (cutLen * 0.5)
      const cz = st.worldZ + dirZ * (cutLen * 0.5)
      stairCutouts.push({
        targetFloor: f + 1,
        cx,
        cz,
        cos: Math.cos(yaw),
        sin: Math.sin(yaw),
        halfW: wid * 0.5 + 0.04,
        halfL: cutLen * 0.5,
        radius: Math.hypot(wid * 0.5, cutLen * 0.5) + 0.2
      })
    }

    // 1. Build Unified Floor Slabs (indoor floors, patios, raised decks, balconies, mezzanines)
    const porchCovers = []
    for (const slab of currentState.floors) {
      const f = Number(slab.f) || 0
      const mesh = makeFloorSlab(slab, storeys, stairCutouts)
      if (!mesh) continue
      const bounds = getPolygonBounds(slab.poly)
      const centerX = (bounds.minU + bounds.maxU) * 0.5
      const centerZ = (bounds.minW + bounds.maxW) * 0.5
      const rm = plan.locateRoom(centerX, centerZ, f)
      const owner = rm ? rm.owner : -1
      mesh.userData.floorId = slab.id
      mesh.userData.deckId = slab.id
      mesh.userData.isFloor = true
      add(mesh, owner, f)

      const mark = buildPolygonOutlineMesh(slab.poly, 0.038)
      mesh.add(mark)
      floorMeshes.set(slab.id, mesh)
      floors.push(mesh)

      const y = elevation(slab, storeys)
      const bottom = f > 0 ? y - 0.19 : y - (slab.lift || 0) - 0.25
      const relCuts = stairCutouts.filter(c => c.targetFloor === f)
      solids.push(polygonFloorBarrier(slab.poly, bounds, bottom, y, relCuts, 0.015))

      // Optional auto steps on raised ground-floor outdoor slabs
      if (f === 0 && slab.steps && (slab.lift || 0) > 0.2 && slab.poly.length >= 3) {
        // Place steps at midpoint of first outdoor-facing edge
        for (let i = 0; i < slab.poly.length; i++) {
          const a = slab.poly[i]
          const b = slab.poly[(i + 1) % slab.poly.length]
          const du = b[0] - a[0]
          const dw = b[1] - a[1]
          const segL = Math.hypot(du, dw)
          if (segL < 1.2) continue
          // Outward normal for clockwise poly is (dw/L, -du/L)
          const outX = dw / segL
          const outZ = -du / segL
          const mx = (a[0] + b[0]) * 0.5
          const mz = (a[1] + b[1]) * 0.5
          if (floorAt(mx + outX * 0.6, mz + outZ * 0.6, 0) !== undefined) continue
          const sLen = Math.max(1, (slab.lift || 0) * 1.55)
          const fx = mx + outX * sLen
          const fz = mz + outZ * sLen
          const fy = height(fx, fz)
          const rise = y - fy
          if (rise > 0.12) {
            addStairInstance(
              {
                f: 0,
                worldX: fx,
                worldZ: fz,
                baseY: fy,
                yaw: Math.atan2(-outX, -outZ),
                rise,
                length: sLen,
                width: Math.min(1.84, segL - 0.1),
                style: 'Oak',
                rail: rise > 0.9
              },
              owner,
              false
            )
            break
          }
        }
      }

      if (slab.covered) {
        porchCovers.push({
          poly: slab.poly,
          f,
          owner,
          yTop: y + getStoreyHeight(f, storeys),
          style: slab.roof || 'Flat',
          color: slab.roofColor || null
        })
      }
    }

    // 2. Build Walls, Half-Walls, Curbs, Railings & Fences
    const cornerCaps = computeCornerCaps(currentState.walls)
    const portGroups = new Map()

    for (const edge of currentState.walls) {
      ensureLatticeCoords(edge)
      const knd = edge.kind || (edge.wallHeight === 'Half' ? 'half' : 'full')
      const id = key(edge)
      const f = edge.f || 0

      if (knd === 'railing' || knd === 'fence') {
        const midX = (edge.u1 + edge.u2) * 0.5
        const midZ = (edge.w1 + edge.w2) * 0.5
        const nearY = floorAt(midX, midZ, f)
        const mesh = makeRailing(edge, knd === 'fence' ? null : nearY, storeys)
        mesh.userData.railId = id
        mesh.userData.id = id
        mesh.userData.isRailing = true
        add(mesh, -1, f)
        const len = Math.max(0.3, Math.hypot(edge.u2 - edge.u1, edge.w2 - edge.w1))
        const mark = new T.Mesh(new T.BoxGeometry(len + 0.06, 1.14, 0.32), selectionMaterial)
        mark.position.y = 0.55
        mark.visible = false
        mesh.add(mark)
        railMeshes.set(id, mesh)
        const y = mesh.position.y
        solids.push(segmentBarrier(edge.u1, edge.w1, edge.u2, edge.w2, 0.11, y, y + 1.12))
        continue
      }

      const info = wallInfo(edge, plan, storeys)
      const wall = makeWall(edge, info, cornerCaps.get(id))
      const mesh = wall.mesh
      add(mesh, info.owner, f)
      wallMeshes.set(id, mesh)
      const wallH = wall.wallTop
      wallRecords.set(id, { edge, info, wallTop: wallH, mesh })

      mesh.userData.isWall = true
      mesh.userData.wallKind = knd
      mesh.userData.openingId = edge.port?.id
      mesh.userData.fullGeometry = mesh.geometry
      mesh.userData.stubGeometry = wall.stub
      mesh.userData.glass = wall.glass

      const priorFactor = priorFactors.get(id)
      mesh.userData.isNew = priorFactor === undefined
      mesh.scale.y = priorFactor ?? 1

      const faces = resolveWallFaces(edge, info)
      const indoorPaint = info.roomA ? faces.styleA : faces.styleB
      lightWalls.push({
        id,
        x1: edge.u1,
        z1: edge.w1,
        x2: edge.u2,
        z2: edge.w2,
        bottom: info.y,
        top: info.y + wallH,
        front: info.roomA,
        back: info.roomB,
        port: knd === 'full' ? edge.port : undefined,
        color: getWallColor(indoorPaint)
      })

      const outlineGeo = new T.BoxGeometry(info.length + 0.06, wallH + 0.04, 0.42)
      const mark = new T.Mesh(outlineGeo, selectionMaterial)
      mark.position.y = wallH * 0.5
      mark.visible = false
      mesh.add(mark)
      mesh.userData.finishes = wall.finishes
      mesh.userData.stubFinishes = wall.stubFinishes
      for (const finish of [...wall.finishes, ...wall.stubFinishes]) mesh.add(finish)
      for (const finish of wall.stubFinishes) finish.visible = false
      if (wall.glass) {
        wall.glass.userData.id = id
        wall.glass.userData.floor = f
        mesh.add(wall.glass)
      }

      const isWindow = knd === 'full' && (edge.port?.kind === 'window' || edge.port?.kind === 'storefront')
      if (isWindow) {
        windows.push({
          x: info.x,
          y: info.y + 1.6,
          z: info.z,
          outwardX: info.outwardX,
          outwardZ: info.outwardZ,
          owner: info.owner,
          floor: f,
          room: info.roomA?.id ?? info.roomB?.id,
          glow: wall.glow
        })
      }

      const isPassableOpening =
        knd === 'full' &&
        edge.port &&
        edge.port.kind !== 'window' &&
        edge.port.kind !== 'storefront'

      if (!isPassableOpening) {
        solids.push(segmentBarrier(edge.u1, edge.w1, edge.u2, edge.w2, 0.1, info.y, info.y + wallH))
      } else {
        const lintelY = info.y + Math.min(info.storeyHeight - 0.35, 2.72)
        solids.push(
          segmentBarrier(edge.u1, edge.w1, edge.u2, edge.w2, 0.1, lintelY, info.y + info.storeyHeight)
        )
        const pid = edge.port.id || id
        if (!portGroups.has(pid)) portGroups.set(pid, { edges: [], info })
        portGroups.get(pid).edges.push(edge)
      }
    }

    for (const grp of portGroups.values()) {
      addEntry(grp.edges, grp.info)
    }

    // 3. Build Freeform Stairs
    for (const stair of currentState.stairs) {
      const rm = plan.locateRoom(stair.worldX, stair.worldZ, stair.f || 0)
      addStairInstance(stair, rm ? rm.owner : -1, true)
    }

    // 4. Build Columns & Overhead Beams
    for (const sup of currentState.supports) {
      const f = Number(sup.f) || 0
      const tx = sup.kind === 'beam' ? (sup.u1 + sup.u2) * 0.5 : sup.u
      const tz = sup.kind === 'beam' ? (sup.w1 + sup.w2) * 0.5 : sup.w
      // With no slab/room under it, stand on the terrain *plus* the storeys below, so an
      // upper-floor beam/column lands at the same height the build preview showed.
      const baseY =
        floorAt(tx, tz, f) ?? plan.locateRoom(tx, tz, f)?.y ?? height(tx, tz) + storeyOffsetY(f, storeys)
      const mesh = makeSupport(sup, storeys, baseY)
      const rm = plan.locateRoom(tx, tz, f)
      mesh.userData.supportId = sup.id
      mesh.userData.isSupport = true
      add(mesh, rm ? rm.owner : -1, f)

      const storeyH = getStoreyHeight(f, storeys)
      let mark
      if (sup.kind === 'beam') {
        const len = Math.max(0.4, Math.hypot(sup.u2 - sup.u1, sup.w2 - sup.w1))
        mark = new T.Mesh(new T.BoxGeometry(len + 0.24, 0.34, 0.34), selectionMaterial)
        mark.position.y = 0.12
      } else {
        mark = new T.Mesh(new T.BoxGeometry(0.42, storeyH + 0.04, 0.42), selectionMaterial)
        mark.position.y = storeyH * 0.5
      }
      mark.visible = false
      mesh.add(mark)
      supportMeshes.set(sup.id, mesh)

      if (sup.kind !== 'beam') {
        solids.push(orientedBoxBarrier(sup.u, sup.w, 0.15, 0.15, 0, baseY, baseY + storeyH, 0.24))
      }
    }

    // 5. Build Roofs for enclosed rooms (skipping rooms covered by an upper room or rooftop deck slab!)
    for (const rm of plan.roomList) {
      const bounds = rm.bounds
      const cx = (bounds.minU + bounds.maxU) * 0.5
      const cz = (bounds.minW + bounds.maxW) * 0.5
      const coveredByUpperRoom = Boolean(plan.locateRoom(cx, cz, rm.f + 1))
      const coveredByUpperSlab = floorAt(cx, cz, rm.f + 1) !== undefined
      if (coveredByUpperRoom || coveredByUpperSlab) continue

      const group = plan.groups[rm.owner] || []
      const floorEdge = group.find(e => e.f === rm.f && e.roof) ?? group[0] ?? {}
      const style = floorEdge.roof || 'Gable'
      if (style === 'None') continue
      const yTop = rm.y + getStoreyHeight(rm.f, storeys)
      const roof = makePolygonRoof(rm.poly, yTop, style, floorEdge.roofColor || null)
      if (roof) {
        add(roof, rm.owner, rm.f)
        roofs.push(roof)
      }
    }

    for (const pc of porchCovers) {
      const roof = makePolygonRoof(pc.poly, pc.yTop, pc.style, pc.color)
      if (roof) {
        add(roof, pc.owner, pc.f)
        roofs.push(roof)
      }
    }

    root.updateMatrixWorld(true)
    game.dirty()
    game.softCorners?.bakeHouse(root, currentState)
    return plan
  }

  const highlight = (
    wallIds = new Set(),
    floorIds = null,
    railIds = null,
    stairIds = null,
    supportIds = null
  ) => {
    selectedWalls = wallIds
    for (const [id, mesh] of wallMeshes) mesh.children[0].visible = selectedWalls.has(id)
    for (const [id, mesh] of floorMeshes) mesh.children[0].visible = Boolean(floorIds?.has(id))
    for (const [id, mesh] of railMeshes) {
      mesh.children[0].visible = Boolean(railIds?.has(id) || selectedWalls.has(id))
    }
    for (const [id, mesh] of stairMeshes) mesh.children[0].visible = Boolean(stairIds?.has(id))
    for (const [id, mesh] of supportMeshes) mesh.children[0].visible = Boolean(supportIds?.has(id))
  }

  const pickWallHit = (ray, f) => {
    const available = []
    for (const mesh of wallMeshes.values()) {
      if (mesh.userData.floor !== f || !mesh.visible) continue
      available.push(mesh)
      const glass = mesh.userData.glass
      if (glass && glass.visible) available.push(glass)
    }
    for (const entry of entries) {
      if (entry.mesh.userData.floor !== f || !entry.mesh.visible) continue
      available.push(entry.mesh)
      const other = entry.leaves[1]
      if (other && other.visible) available.push(other)
    }
    const hit = ray.intersectObjects(available, false)[0]
    if (!hit) return null

    let targetId = hit.object.userData.id
    const isDirectWallMesh = wallMeshes.get(targetId) === hit.object
    const isWallGlass = !isDirectWallMesh && wallMeshes.get(targetId)?.userData.glass === hit.object
    if (!isDirectWallMesh && !isWallGlass) {
      const entry = entries.find(
        item => item.mesh === hit.object || item.leaves.includes(hit.object)
      )
      if (entry) {
        // Find closest segment in entry.runEdges to hit.point
        let bestEdge = entry.edge
        let bestDist = Infinity
        for (const seg of entry.runEdges) {
          const d = distToSegmentSq(hit.point.x, hit.point.z, seg.u1, seg.w1, seg.u2, seg.w2)
          if (d < bestDist) {
            bestDist = d
            bestEdge = seg
          }
        }
        targetId = key(bestEdge)
      }
    }

    const rec = wallRecords.get(targetId)
    let side = 'A'
    if (rec) {
      // Determine which physical face ('A' vs 'B') is targeted:
      // Vertical faces/windows/doors resolve to the camera-facing side; low cutaway/half-wall top caps resolve by inner/outer half.
      const camVecX = ray.ray.origin.x - rec.info.x
      const camVecZ = ray.ray.origin.z - rec.info.z
      const camDot = camVecX * rec.info.nxA + camVecZ * rec.info.nzA
      const hitOffset =
        (hit.point.x - rec.info.x) * rec.info.nxA + (hit.point.z - rec.info.z) * rec.info.nzA
      const isTopCap =
        isDirectWallMesh &&
        hit.face &&
        Math.abs(hit.face.normal.y) > 0.8 &&
        Math.abs(hitOffset) > 0.04
      side = (isTopCap ? hitOffset : camDot) >= 0 ? 'A' : 'B'
    }
    return { id: targetId, side, point: hit.point, distance: hit.distance }
  }

  const pick = (ray, f) => pickWallHit(ray, f)?.id

  const pickFloorHit = (ray, f) => {
    const candidates = [...floorMeshes.values()].filter(m => m.userData.floor === f && m.visible)
    const hit = ray.intersectObjects(candidates, false)[0]
    if (!hit) return null
    return {
      id: hit.object.userData.floorId,
      point: hit.point,
      distance: hit.distance
    }
  }

  const pickDeck = (ray, f) => pickFloorHit(ray, f)?.id ?? null
  const pickFloor = (ray, f) => pickFloorHit(ray, f)?.id ?? null

  const pickRailingHit = (ray, f) => {
    const candidates = [...railMeshes.values()].filter(m => m.userData.floor === f && m.visible)
    const hit = ray.intersectObjects(candidates, false)[0]
    if (!hit) return null
    return {
      id: hit.object.userData.railId,
      point: hit.point,
      distance: hit.distance
    }
  }

  const pickRailing = (ray, f) => pickRailingHit(ray, f)?.id ?? null

  const pickStairHit = (ray, f) => {
    const candidates = [...stairMeshes.values()].filter(m => m.userData.floor === f && m.visible)
    const hit = ray.intersectObjects(candidates, false)[0]
    if (!hit) return null
    return {
      id: hit.object.userData.stairId,
      point: hit.point,
      distance: hit.distance
    }
  }

  const pickSupportHit = (ray, f) => {
    const candidates = [...supportMeshes.values()].filter(m => m.userData.floor === f && m.visible)
    const hit = ray.intersectObjects(candidates, false)[0]
    if (!hit) return null
    return {
      id: hit.object.userData.supportId,
      point: hit.point,
      distance: hit.distance
    }
  }

  // Unified closest-hit architectural picker for single-select, Shift+multi-select & Finishes brush
  const pickAny = (ray, f, allowedKinds = null) => {
    const allow = k => !allowedKinds || allowedKinds.includes(k)
    const hits = []
    if (allow('wall')) {
      const w = pickWallHit(ray, f)
      if (w) hits.push({ kind: 'wall', ...w })
    }
    if (allow('railing')) {
      const r = pickRailingHit(ray, f)
      if (r) hits.push({ kind: 'railing', ...r })
    }
    if (allow('stair')) {
      const s = pickStairHit(ray, f)
      if (s) hits.push({ kind: 'stair', ...s })
    }
    if (allow('support')) {
      const sp = pickSupportHit(ray, f)
      if (sp) hits.push({ kind: 'support', ...sp })
    }
    if (allow('floor')) {
      const fl = pickFloorHit(ray, f)
      // Give thin vertical walls/supports slight priority if hit right at wall-floor seam
      if (fl) hits.push({ kind: 'floor', ...fl, distance: fl.distance + 0.08 })
    }
    if (!hits.length) return null
    hits.sort((a, b) => a.distance - b.distance)
    return hits[0]
  }

  const locate = position => {
    const maxF = Math.max(0, ...currentState.storeys.map(s => s.f))
    for (let f = maxF; f >= 0; f--) {
      const rm = plan.locateRoom?.(position.x, position.z, f)
      if (!rm) continue
      const storeyH = getStoreyHeight(f, currentState.storeys)
      if (position.y >= rm.y - 0.36 && position.y < rm.y + storeyH - 0.08) {
        return {
          f,
          owner: rm.owner,
          y: rm.y,
          height: storeyH,
          room: rm.id,
          poly: rm.poly
        }
      }
    }
    return null
  }

  const getLightWalls = () => lightWalls

  const isLightOpening = wall => {
    if (!wall.port || wall.port.kind === 'window' || wall.port.kind === 'storefront') return false
    if (wall.port.kind === 'arch') return true
    return entries.some(item => item.port.id === wall.port.id && item.open)
  }

  const isLightBlocked = (from, to, blocksWindows = false) => {
    for (const wall of lightWalls) {
      const t = segmentsCross2D(
        from.x,
        from.z,
        to.x,
        to.z,
        wall.x1,
        wall.z1,
        wall.x2,
        wall.z2
      )
      if (t === null) continue
      const y = T.MathUtils.lerp(from.y, to.y, t)
      if (y < wall.bottom || y > wall.top) continue
      const isGlassKind = wall.port?.kind === 'window' || wall.port?.kind === 'storefront'
      if (isGlassKind && !blocksWindows) {
        const isFull = wall.port.kind === 'storefront' || wall.port.style === 'Full glass'
        const sill = isFull ? 0.1 : wall.port.style === 'High' ? 1.95 : 0.83
        if (y > wall.bottom + sill && y < wall.top - 0.22) continue
      }
      if (isLightOpening(wall) && y < wall.bottom + 2.7) continue
      return true
    }
    return false
  }

  const pickDoor = raycaster => {
    const leaves = entries.flatMap(entry => (entry.leaves.length ? entry.leaves : [entry.mesh]))
    const visible = leaves.filter(leaf => leaf.visible)
    const hit = raycaster.intersectObjects(visible, false)[0]
    if (!hit) return null
    const entry = entries.find(
      item => item.mesh === hit.object || item.leaves.includes(hit.object)
    )
    if (!entry) return null
    return { entry, distance: hit.distance, point: hit.point }
  }

  const toggleDoor = entry => {
    const feet = game.avatar.position
    const isInDoorway = entry.open && entry.block.touches(feet.x, feet.z)
    if (isInDoorway) return game.toast('Step clear to close')
    entry.open = !entry.open
  }

  const update = (dt, mode, f, preview, center, isOverview = false, wallView = 'Cutaway') => {
    const player = game.avatar.position
    const playing = mode === 'play'
    inside = playing && !isOverview ? locate(player) : null
    const level = inside?.f ?? f

    const isVisibleOnFloor = mesh => {
      if (playing) return !isOverview
      const allowed = !inside || mesh.userData.owner === inside.owner || mesh.userData.owner === -1
      const visibleFloor = mesh.userData.floor <= level
      return !isOverview && allowed && (visibleFloor || preview)
    }

    const mask = [mode, isOverview, level, inside?.owner, preview, game.objects.size].join('/')
    if (mask !== lastMask) {
      lastMask = mask
      const exterior = playing || !inside
      for (const mesh of world) mesh.visible = exterior
      for (const obj of game.objects.values()) {
        if (obj.userData.suppressed) continue
        const cell = locate(obj.position)
        if (isOverview) {
          const isLarge = obj.userData.span >= 3
          obj.visible = !cell && Boolean(obj.userData.batch || isLarge)
          continue
        }
        const same = cell?.owner === inside?.owner && cell?.f === level
        obj.visible = exterior ? playing || !cell || cell.f <= level : same
      }
      for (const mesh of root.children) mesh.visible = isVisibleOnFloor(mesh)
      for (const roof of roofs) roof.visible = playing ? true : preview
    }
    if (isOverview) return

    const targetPoint = playing ? player : center
    const cut = playing ? false : wallView === 'Cutaway'
    const down = !playing && wallView === 'Down'

    const lowOpenings = new Set()
    const lowWalls = new Set()
    for (const mesh of wallMeshes.values()) {
      const same = !inside || mesh.userData.owner === inside.owner
      if (!same) continue
      // Only collapse full-height walls in Cutaway; half walls and curbs are already low & readable!
      if (mesh.userData.wallKind && mesh.userData.wallKind !== 'full' && !down) continue
      const active = mesh.userData.floor === level
      const near = mesh.position.distanceToSquared(targetPoint) < 200
      const toward =
        (mesh.position.x - targetPoint.x) * (game.camera.position.x - targetPoint.x) +
        (mesh.position.z - targetPoint.z) * (game.camera.position.z - targetPoint.z)
      const isCameraFacing = cut && active && near && toward > 0
      const isLow = down || isCameraFacing
      if (!isLow) continue
      lowWalls.add(mesh)
      const opening = mesh.userData.openingId
      if (opening !== undefined) lowOpenings.add(opening)
    }

    for (const mesh of wallMeshes.values()) {
      const same = !inside || mesh.userData.owner === inside.owner
      if (!same) continue
      const { openingId, isNew, fullGeometry, stubGeometry, glass, finishes, stubFinishes } = mesh.userData
      const isCollapsed = lowWalls.has(mesh) || lowOpenings.has(openingId)
      const goal = isCollapsed ? stubFactor : 1
      const eased = isNew ? goal : T.MathUtils.damp(mesh.scale.y, goal, 14, dt)
      const isSettled = Math.abs(eased - goal) < 0.004
      mesh.scale.y = isSettled ? goal : eased
      mesh.userData.isNew = false
      mesh.visible = isVisibleOnFloor(mesh)
      if (!stubGeometry) continue
      const isStub = mesh.scale.y < openingSwapFactor
      mesh.geometry = isStub ? stubGeometry : fullGeometry
      if (glass) glass.visible = !isStub
      for (const finish of finishes) finish.visible = !isStub
      for (const finish of stubFinishes) finish.visible = isStub
    }

    for (const entry of entries) {
      const { mesh, info, port } = entry
      const target = entry.open ? 1 : 0
      entry.progress = T.MathUtils.damp(entry.progress, target, 11, dt)
      const amount = Math.max(0.001, 1 - entry.progress)
      const garage = port.kind === 'garage'
      const wall = wallMeshes.get(mesh.userData.id)
      if (!wall) continue
      const hScale = wall.scale.y
      const rise = garage ? amount : 1
      const swing = (entry.progress * entry.swingSign * Math.PI) / 2
      for (const leaf of entry.leaves) leaf.rotation.y = entry.axis + swing * leaf.scale.x
      mesh.position.y = info.y + (garage ? entry.progress * 2.55 * hScale : 0)
      mesh.visible = wall.visible && hScale >= openingSwapFactor
      for (const part of [mesh, ...entry.leaves]) part.scale.y = rise * hScale
      for (const leaf of entry.leaves) leaf.visible = mesh.visible
    }
  }

  return {
    root,
    anchorObject,
    rebuild,
    highlight,
    pick,
    pickWallHit,
    pickFloor,
    pickDeck,
    pickRailing,
    pickStairHit,
    pickSupportHit,
    pickAny,
    getWallRecord: id => wallRecords.get(id) ?? null,
    locate,
    floorAt,
    getDoors: () => entries,
    pickDoor,
    toggleDoor,
    update,
    solids,
    floors,
    windows,
    getLightWalls,
    isLightBlocked,
    isLightOpening
  }
}
