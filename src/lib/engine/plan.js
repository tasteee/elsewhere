import { height } from './landscape.js'

export const span = 2
export const lattice = 1
export const story = 3.2

export const tile = (x, z, f = 0) => [x, z, f].join(',')
export const vertexKey = (u, w) => `${Math.round(u * 1000) / 1000},${Math.round(w * 1000) / 1000}`

const gcd = (a, b) => {
  let x = Math.abs(Math.round(a))
  let y = Math.abs(Math.round(b))
  while (y !== 0) {
    const t = x % y
    x = y
    y = t
  }
  return x || 1
}

let localCounter = 1
const fallbackId = prefix => `${prefix}-${Date.now().toString(36)}-${(localCounter++).toString(36)}`

export const getStoreyHeight = (f, storeys) => {
  const entry = Array.isArray(storeys) ? storeys.find(s => s.f === f) : null
  return Number(entry?.height) > 1 ? Number(entry.height) : story
}

export const storeyOffsetY = (f, storeys) => {
  let sum = 0
  for (let i = 0; i < f; i++) sum += getStoreyHeight(i, storeys)
  return sum
}

// Upgrade legacy {x, z, v} 2m edges or {u1, w1, u2, w2} 1m lattice segments into canonical form.
export const ensureLatticeCoords = edge => {
  if (
    typeof edge.u1 === 'number' &&
    typeof edge.w1 === 'number' &&
    typeof edge.u2 === 'number' &&
    typeof edge.w2 === 'number'
  ) {
    return edge
  }
  const x = Number(edge.x) || 0
  const z = Number(edge.z) || 0
  const v = Number(edge.v) ? 1 : 0
  edge.u1 = x * 2
  edge.w1 = z * 2
  edge.u2 = (x + 1 - v) * 2
  edge.w2 = (z + v) * 2
  return edge
}

export const canonicalizeEdge = raw => {
  const edge = ensureLatticeCoords({ ...raw })
  edge.f = Number(edge.f) || 0
  const needsSwap = edge.u1 > edge.u2 || (edge.u1 === edge.u2 && edge.w1 > edge.w2)
  if (needsSwap) {
    const tu = edge.u1
    const tw = edge.w1
    edge.u1 = edge.u2
    edge.w1 = edge.w2
    edge.u2 = tu
    edge.w2 = tw
    if (edge.faceA !== undefined || edge.faceB !== undefined) {
      const tf = edge.faceA
      edge.faceA = edge.faceB
      edge.faceB = tf
    }
    if (edge.colorA !== undefined || edge.colorB !== undefined) {
      const tc = edge.colorA
      edge.colorA = edge.colorB
      edge.colorB = tc
    }
  }
  if (!edge.kind) {
    edge.kind = edge.wallHeight === 'Half' ? 'half' : 'full'
  }
  // Maintain legacy x, z, v properties when orthogonal 2m-aligned for backward compatibility
  const du = edge.u2 - edge.u1
  const dw = edge.w2 - edge.w1
  if ((du === 2 && dw === 0) || (du === 0 && dw === 2)) {
    edge.v = dw === 2 ? 1 : 0
    edge.x = edge.u1 / 2
    edge.z = edge.w1 / 2
  }
  return edge
}

export const key = raw => {
  const edge = canonicalizeEdge(raw)
  return `${edge.u1},${edge.w1},${edge.u2},${edge.w2},${edge.f}`
}

export const elevation = (item, storeys = null) =>
  (Number(item.base) || 0) + (Number(item.lift) || 0) + storeyOffsetY(Number(item.f) || 0, storeys)

export const end = raw => {
  const edge = ensureLatticeCoords(raw)
  return {
    u: edge.u2,
    w: edge.w2,
    x: edge.u2 / 2,
    z: edge.w2 / 2
  }
}

export const edgeLength = raw => {
  const edge = ensureLatticeCoords(raw)
  return Math.hypot(edge.u2 - edge.u1, edge.w2 - edge.w1)
}

export const isEnclosingWall = edge => {
  const kind = edge.kind || (edge.wallHeight === 'Half' ? 'half' : 'full')
  return kind === 'full'
}

// Legacy 2m macro-coordinate drawRun (used by baseline-scenes.js)
export const drawRun = (from, to, f = 0) => {
  const dx = to.x - from.x
  const dz = to.z - from.z
  const vertical = Math.abs(dz) > Math.abs(dx)
  const v = Number(vertical)
  const x = vertical ? from.x : Math.min(from.x, to.x)
  const z = vertical ? Math.min(from.z, to.z) : from.z
  const count = Math.max(Math.abs(dx), Math.abs(dz))
  const edges = []
  for (let index = 0; index < count; index++) {
    const ex = x + index * (1 - v)
    const ez = z + index * v
    edges.push(
      canonicalizeEdge({
        x: ex,
        z: ez,
        v,
        f,
        u1: ex * 2,
        w1: ez * 2,
        u2: (ex + 1 - v) * 2,
        w2: (ez + v) * 2
      })
    )
  }
  return edges
}

// Snap a target lattice point to 8-way (0°, 45°, 90°) relative to origin `from`
export const snap8WayPoint = (from, rawTo, step = 1) => {
  const du = rawTo.u - from.u
  const dw = rawTo.w - from.w
  const dist = Math.hypot(du, dw)
  if (dist < step * 0.35) return { u: from.u, w: from.w }
  const angle = Math.atan2(dw, du)
  const octant = Math.round(angle / (Math.PI / 4))
  const dirU = Math.round(Math.cos((octant * Math.PI) / 4))
  const dirW = Math.round(Math.sin((octant * Math.PI) / 4))
  if (dirU !== 0 && dirW !== 0) {
    const steps = Math.max(1, Math.round(Math.max(Math.abs(du), Math.abs(dw)) / step)) * step
    return { u: from.u + dirU * steps, w: from.w + dirW * steps }
  }
  const steps = Math.max(1, Math.round((dirU !== 0 ? Math.abs(du) : Math.abs(dw)) / step)) * step
  return { u: from.u + dirU * steps, w: from.w + dirW * steps }
}

// Subdivide a lattice segment (u1, w1) -> (u2, w2) into clean ~2m bay segments
// (or 1m segments when step === 1 or total span isn't divisible by 2)
export const drawLatticeSegments = (from, to, f = 0, options = {}) => {
  const { snap8Way = true, step = 1, kind = 'full' } = options
  const target = snap8Way ? snap8WayPoint(from, to, step) : { u: Math.round(to.u), w: Math.round(to.w) }
  const du = target.u - from.u
  const dw = target.w - from.w
  if (du === 0 && dw === 0) return { target, segments: [] }

  const g = gcd(du, dw)
  const unitU = du / g
  const unitW = dw / g
  const unitLen = Math.hypot(unitU, unitW)

  // Group into 2-unit bays when each unit is <= 1.45m and divisible, preferring 2m standard door/window bays
  const preferDouble = unitLen <= 1.45 && step >= 2 && g % 2 === 0
  const stride = preferDouble ? 2 : unitLen <= 1.45 && g >= 2 ? 2 : 1

  const segments = []
  let cursor = 0
  while (cursor < g) {
    const take = Math.min(stride, g - cursor)
    const su1 = from.u + unitU * cursor
    const sw1 = from.w + unitW * cursor
    const su2 = from.u + unitU * (cursor + take)
    const sw2 = from.w + unitW * (cursor + take)
    segments.push(canonicalizeEdge({ u1: su1, w1: sw1, u2: su2, w2: sw2, f, kind }))
    cursor += take
  }
  return { target, segments }
}

export const connected = (walls, start, sameFloorOnly = false) => {
  const nodes = new Map()
  for (const edge of walls) {
    ensureLatticeCoords(edge)
    if (sameFloorOnly && edge.f !== start.f) continue
    for (const id of [vertexKey(edge.u1, edge.w1), vertexKey(edge.u2, edge.w2)]) {
      if (!nodes.has(id)) nodes.set(id, [])
      nodes.get(id).push(edge)
    }
  }
  const found = new Set([start])
  for (const edge of found) {
    for (const id of [vertexKey(edge.u1, edge.w1), vertexKey(edge.u2, edge.w2)]) {
      for (const neighbor of nodes.get(id) || []) found.add(neighbor)
    }
  }
  return [...found]
}

// Verify if selected wall segments form a single collinear contiguous run (orthogonal OR diagonal!)
export const lineUp = selection => {
  if (!selection?.length) return []
  const normalized = selection.map(edge => ensureLatticeCoords(edge))
  if (normalized.length === 1) return normalized
  const first = normalized[0]
  if (!normalized.every(e => e.f === first.f)) return []

  const dU0 = first.u2 - first.u1
  const dW0 = first.w2 - first.w1
  const len0 = Math.hypot(dU0, dW0)
  if (len0 < 0.01) return []
  const dirU = dU0 / len0
  const dirW = dW0 / len0

  // Every segment must be parallel and collinear with `first`
  for (const e of normalized) {
    const du = e.u2 - e.u1
    const dw = e.w2 - e.w1
    const cross = Math.abs(du * dirW - dw * dirU)
    const crossOrigin = Math.abs((e.u1 - first.u1) * dirW - (e.w1 - first.w1) * dirU)
    if (cross > 0.01 || crossOrigin > 0.01) return []
  }

  const project = (u, w) => (u - first.u1) * dirU + (w - first.w1) * dirW
  const withIntervals = normalized
    .map(edge => {
      const a = project(edge.u1, edge.w1)
      const b = project(edge.u2, edge.w2)
      return { edge, min: Math.min(a, b), max: Math.max(a, b) }
    })
    .sort((a, b) => a.min - b.min)

  for (let i = 1; i < withIntervals.length; i++) {
    if (Math.abs(withIntervals[i].min - withIntervals[i - 1].max) > 0.02) return []
  }
  return withIntervals.map(item => item.edge)
}

// Legacy helper for orthogonal neighbors (kept for compatibility, generalized via sampleSidePoints)
export const neighbors = raw => {
  const edge = ensureLatticeCoords(raw)
  if (typeof edge.x === 'number' && typeof edge.z === 'number' && typeof edge.v === 'number') {
    const { x, z, f, v } = edge
    return [tile(x - v, z, f), tile(x, z - 1 + v, f)]
  }
  const midX = (edge.u1 + edge.u2) * 0.5
  const midZ = (edge.w1 + edge.w2) * 0.5
  const du = edge.u2 - edge.u1
  const dw = edge.w2 - edge.w1
  const len = Math.hypot(du, dw) || 1
  const nx = -dw / len
  const nz = du / len
  const ax = Math.floor((midX + nx * 0.35) / 2)
  const az = Math.floor((midZ + nz * 0.35) / 2)
  const bx = Math.floor((midX - nx * 0.35) / 2)
  const bz = Math.floor((midZ - nz * 0.35) / 2)
  return [tile(ax, az, edge.f), tile(bx, bz, edge.f)]
}

// ---- 2D Polygon Math & Ear-Clipping Triangulation ------------------------

export const polygonAreaSigned = poly => {
  if (!poly || poly.length < 3) return 0
  let sum = 0
  for (let i = 0; i < poly.length; i++) {
    const [u1, w1] = poly[i]
    const [u2, w2] = poly[(i + 1) % poly.length]
    sum += u1 * w2 - u2 * w1
  }
  return sum * 0.5
}

export const cleanPolygon = rawPoly => {
  if (!Array.isArray(rawPoly) || rawPoly.length < 3) return []
  // Remove consecutive duplicate vertices
  const dedup = []
  for (const pt of rawPoly) {
    const u = Number(pt[0])
    const w = Number(pt[1])
    const prev = dedup.at(-1)
    if (!prev || Math.hypot(u - prev[0], w - prev[1]) > 0.001) {
      dedup.push([u, w])
    }
  }
  if (dedup.length > 2) {
    const first = dedup[0]
    const last = dedup.at(-1)
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 0.001) dedup.pop()
  }
  if (dedup.length < 3) return []
  // Strip collinear middle vertices
  const simplified = []
  const n = dedup.length
  for (let i = 0; i < n; i++) {
    const prev = dedup[(i - 1 + n) % n]
    const curr = dedup[i]
    const next = dedup[(i + 1) % n]
    const cross = (curr[0] - prev[0]) * (next[1] - curr[1]) - (curr[1] - prev[1]) * (next[0] - curr[0])
    if (Math.abs(cross) > 0.0005) simplified.push(curr)
  }
  if (simplified.length < 3) return []
  // Ensure positive signed area (clockwise in +X East, +Z South)
  if (polygonAreaSigned(simplified) < 0) simplified.reverse()
  return simplified
}

export const getPolygonBounds = poly => {
  let minU = Infinity
  let minW = Infinity
  let maxU = -Infinity
  let maxW = -Infinity
  for (const [u, w] of poly) {
    if (u < minU) minU = u
    if (w < minW) minW = w
    if (u > maxU) maxU = u
    if (w > maxW) maxW = w
  }
  return { minU, minW, maxU, maxW }
}

export const distToSegmentSq = (px, pz, x1, z1, x2, z2) => {
  const dx = x2 - x1
  const dz = z2 - z1
  const lenSq = dx * dx + dz * dz
  if (lenSq < 1e-8) return (px - x1) * (px - x1) + (pz - z1) * (pz - z1)
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq))
  const cx = x1 + t * dx
  const cz = z1 + t * dz
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz)
}

export const pointInPolygon = (px, pz, poly, padding = 0) => {
  if (!poly || poly.length < 3) return false
  if (padding > 0) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]
      const b = poly[(i + 1) % poly.length]
      if (distToSegmentSq(px, pz, a[0], a[1], b[0], b[1]) <= padding * padding) return true
    }
  }
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0]
    const zi = poly[i][1]
    const xj = poly[j][0]
    const zj = poly[j][1]
    const intersects = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi
    if (intersects) inside = !inside
  }
  return inside
}

const pointInTri = (px, pz, ax, az, bx, bz, cx, cz) => {
  const c1 = (bx - ax) * (pz - az) - (bz - az) * (px - ax)
  const c2 = (cx - bx) * (pz - bz) - (cz - bz) * (px - bx)
  const c3 = (ax - cx) * (pz - cz) - (az - cz) * (px - cx)
  const hasNeg = c1 < -1e-5 || c2 < -1e-5 || c3 < -1e-5
  const hasPos = c1 > 1e-5 || c2 > 1e-5 || c3 > 1e-5
  return !(hasNeg && hasPos)
}

// Ear-clipping triangulator for arbitrary simple 2D polygons (expects positive signed area)
export const triangulatePolygon = rawPoly => {
  const poly = polygonAreaSigned(rawPoly) < 0 ? [...rawPoly].reverse() : rawPoly
  const n = poly.length
  if (n < 3) return []
  if (n === 3) return [[poly[0], poly[1], poly[2]]]

  const indices = Array.from({ length: n }, (_, i) => i)
  const tris = []
  let guard = n * n + 8

  while (indices.length > 3 && guard-- > 0) {
    let earFound = false
    const m = indices.length
    for (let i = 0; i < m; i++) {
      const iPrev = indices[(i - 1 + m) % m]
      const iCurr = indices[i]
      const iNext = indices[(i + 1) % m]
      const a = poly[iPrev]
      const b = poly[iCurr]
      const c = poly[iNext]

      const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
      if (cross <= 1e-5) continue

      let containsOther = false
      for (let j = 0; j < m; j++) {
        const idx = indices[j]
        if (idx === iPrev || idx === iCurr || idx === iNext) continue
        const p = poly[idx]
        if (pointInTri(p[0], p[1], a[0], a[1], b[0], b[1], c[0], c[1])) {
          containsOther = true
          break
        }
      }
      if (containsOther) continue

      tris.push([a, b, c])
      indices.splice(i, 1)
      earFound = true
      break
    }
    if (!earFound) {
      // Fallback fan if self-touching / near-degenerate
      const a = poly[indices[0]]
      for (let i = 1; i < indices.length - 1; i++) {
        tris.push([a, poly[indices[i]], poly[indices[i + 1]]])
      }
      return tris
    }
  }
  if (indices.length === 3) {
    tris.push([poly[indices[0]], poly[indices[1]], poly[indices[2]]])
  }
  return tris
}

// ---- Floor Slab Builders & Jagged Diagonal Edge Patching -----------------

export const makeSquarePoly = (u, w, size = 2) => [
  [u, w],
  [u + size, w],
  [u + size, w + size],
  [u, w + size]
]

// 4 right-triangle wedge orientations inside [u, u+size] x [w, w+size]
// Named by which 90° corner is solid: 'nw', 'ne', 'se', 'sw'
export const WEDGE_CORNERS = ['nw', 'ne', 'se', 'sw']

export const makeWedgePoly = (u, w, size = 1, corner = 'nw') => {
  if (corner === 'ne') return [[u, w], [u + size, w], [u + size, w + size]]
  if (corner === 'se') return [[u + size, w], [u + size, w + size], [u, w + size]]
  if (corner === 'sw') return [[u, w], [u + size, w + size], [u, w + size]]
  return [[u, w], [u + size, w], [u, w + size]] // 'nw'
}

export const polySignature = (poly, f = 0) => {
  const cleaned = cleanPolygon(poly)
  if (!cleaned.length) return ''
  // Rotate vertex list to lexicographically smallest start so identical polygons hash identically
  let best = 0
  for (let i = 1; i < cleaned.length; i++) {
    if (
      cleaned[i][0] < cleaned[best][0] ||
      (cleaned[i][0] === cleaned[best][0] && cleaned[i][1] < cleaned[best][1])
    ) {
      best = i
    }
  }
  const ordered = [...cleaned.slice(best), ...cleaned.slice(0, best)]
  return `${f}:${ordered.map(([u, w]) => `${u},${w}`).join(';')}`
}

export const hasFloorAtPoint = (floors, f, px, pz) =>
  floors.some(slab => (slab.f || 0) === f && pointInPolygon(px, pz, slab.poly))

// Auto-detect which wedge corner cleanly bridges a 90° jagged step notch at [u, u+size] x [w, w+size]
export const detectWedgeCorner = (floors, f, u, w, size = 1, fallback = 'nw') => {
  const mid = size * 0.5
  const hasN = hasFloorAtPoint(floors, f, u + mid, w - 0.2)
  const hasS = hasFloorAtPoint(floors, f, u + mid, w + size + 0.2)
  const hasW = hasFloorAtPoint(floors, f, u - 0.2, w + mid)
  const hasE = hasFloorAtPoint(floors, f, u + size + 0.2, w + mid)

  if (hasN && hasW && !hasS && !hasE) return 'nw'
  if (hasN && hasE && !hasS && !hasW) return 'ne'
  if (hasS && hasE && !hasN && !hasW) return 'se'
  if (hasS && hasW && !hasN && !hasE) return 'sw'
  if (hasN && hasW) return 'nw'
  if (hasN && hasE) return 'ne'
  if (hasS && hasE) return 'se'
  if (hasS && hasW) return 'sw'
  return fallback
}

// Build a right-triangle floor wedge spanning ANY multi-square diagonal (u1, w1) -> (u2, w2)
// (e.g. across 2 squares from top-right (4,0) to bottom-left (0,2))!
export const makeSpanWedgePoly = (floors, f, u1, w1, u2, w2, flip = false) => {
  if (u1 === u2 || w1 === w2) return null
  // Two candidate right-angle corners: C1 = (u1, w2) and C2 = (u2, w1)
  const c1 = [u1, w2]
  const c2 = [u2, w1]
  const scoreCorner = ([cu, cw]) => {
    // Prefer the right-angle corner that hugs existing adjacent floor slabs without overlapping an existing slab
    const centroidU = (u1 + u2 + cu) / 3
    const centroidW = (w1 + w2 + cw) / 3
    if (hasFloorAtPoint(floors, f, centroidU, centroidW)) return -10
    const leg1MidU = (u1 + cu) * 0.5
    const leg1MidW = (w1 + cw) * 0.5
    const leg2MidU = (u2 + cu) * 0.5
    const leg2MidW = (w2 + cw) * 0.5
    // Probe just outside the two orthogonal legs of the right triangle
    const outU = Math.sign(cu - centroidU) * 0.25
    const outW = Math.sign(cw - centroidW) * 0.25
    let score = 0
    if (hasFloorAtPoint(floors, f, leg1MidU + outU, leg1MidW)) score += 2
    if (hasFloorAtPoint(floors, f, leg2MidU, leg2MidW + outW)) score += 2
    return score
  }
  const s1 = scoreCorner(c1)
  const s2 = scoreCorner(c2)
  const pickFirst = flip ? s1 < s2 : s1 >= s2
  const corner = pickFirst ? c1 : c2
  return cleanPolygon([
    [u1, w1],
    [u2, w2],
    corner
  ])
}

// Sutherland-Hodgman 2D polygon clipping against half-plane (p.u - lineU)*nx + (p.w - lineW)*nz >= 0
export const clipPolygonToHalfPlane = (poly, lineU, lineW, nx, nz) => {
  if (!poly || poly.length < 3) return []
  const out = []
  const dist = pt => (pt[0] - lineU) * nx + (pt[1] - lineW) * nz
  const n = poly.length
  for (let i = 0; i < n; i++) {
    const curr = poly[i]
    const next = poly[(i + 1) % n]
    const dCurr = dist(curr)
    const dNext = dist(next)
    const currIn = dCurr >= -1e-5
    const nextIn = dNext >= -1e-5
    if (currIn && nextIn) {
      out.push(next)
    } else if (currIn && !nextIn) {
      const t = dCurr / (dCurr - dNext)
      out.push([curr[0] + (next[0] - curr[0]) * t, curr[1] + (next[1] - curr[1]) * t])
    } else if (!currIn && nextIn) {
      const t = dCurr / (dCurr - dNext)
      out.push([curr[0] + (next[0] - curr[0]) * t, curr[1] + (next[1] - curr[1]) * t])
      out.push(next)
    }
  }
  return cleanPolygon(out)
}

// Trim protruding square/tile floor corners along ANY angled exterior wall (45°, 2:1, 3:1, etc.)!
export const trimFloorsAlongDiagonalWalls = (floors, walls, plan) => {
  let nextFloors = [...floors]
  for (const edge of walls) {
    ensureLatticeCoords(edge)
    const du = edge.u2 - edge.u1
    const dw = edge.w2 - edge.w1
    if (du === 0 || dw === 0) continue
    const segLen = Math.hypot(du, dw)
    if (segLen < 0.1) continue

    const sides = plan?.wallSides?.get(key(edge))
    const hasA = Boolean(sides?.roomA)
    const hasB = Boolean(sides?.roomB)
    if (hasA === hasB) continue // Only trim exterior boundary diagonals (one side indoor, one outdoor)

    // Unit normal pointing toward the indoor room
    const indoorSign = hasA ? 1 : -1
    const inNx = (-dw / segLen) * indoorSign
    const inNz = (du / segLen) * indoorSign
    const dirU = du / segLen
    const dirW = dw / segLen

    const updated = []
    for (const slab of nextFloors) {
      if ((slab.f || 0) !== edge.f || !slab.poly || slab.poly.length < 3) {
        updated.push(slab)
        continue
      }
      const area = Math.abs(polygonAreaSigned(slab.poly))
      // Only auto-trim individual grid tiles (1m quarter-tiles up to 2m full squares <= 4.05 m²)
      // so large custom outdoor patios/plazas extending past a building are never trimmed unexpectedly
      if (area > 4.05) {
        updated.push(slab)
        continue
      }

      // Check if this tile spans across the wall segment both longitudinally and transversely
      let minSide = Infinity
      let maxSide = -Infinity
      let minAlong = Infinity
      let maxAlong = -Infinity
      for (const [pu, pw] of slab.poly) {
        const relU = pu - edge.u1
        const relW = pw - edge.w1
        const sideD = relU * inNx + relW * inNz
        const alongD = relU * dirU + relW * dirW
        if (sideD < minSide) minSide = sideD
        if (sideD > maxSide) maxSide = sideD
        if (alongD < minAlong) minAlong = alongD
        if (alongD > maxAlong) maxAlong = alongD
      }

      const overlapsSpan = maxAlong > 0.03 && minAlong < segLen - 0.03
      const straddlesWall = minSide < -0.03 && maxSide > 0.03
      if (!overlapsSpan || !straddlesWall) {
        updated.push(slab)
        continue
      }

      const clipped = clipPolygonToHalfPlane(slab.poly, edge.u1, edge.w1, inNx, inNz)
      if (clipped.length >= 3 && Math.abs(polygonAreaSigned(clipped)) > 0.08) {
        updated.push({
          ...slab,
          id: fallbackId('flr'),
          poly: clipped
        })
      }
    }
    nextFloors = updated
  }
  return nextFloors
}

// ---- Planar Half-Edge Room Cycle Detection (analyze v2) ------------------

const splitWallsAtJunctions = edges => {
  // Collect all endpoints AND interior X-intersections on this floor so arbitrary angled walls split cleanly
  const points = []
  const seenPts = new Set()
  const addPt = (u, w) => {
    const k = vertexKey(u, w)
    if (!seenPts.has(k)) {
      seenPts.add(k)
      points.push([u, w])
    }
  }
  for (const e of edges) {
    addPt(e.u1, e.w1)
    addPt(e.u2, e.w2)
  }
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i]
    const rx = a.u2 - a.u1
    const rz = a.w2 - a.w1
    for (let j = i + 1; j < edges.length; j++) {
      const b = edges[j]
      const sx = b.u2 - b.u1
      const sz = b.w2 - b.w1
      const denom = rx * sz - rz * sx
      if (Math.abs(denom) < 1e-5) continue
      const ox = b.u1 - a.u1
      const oz = b.w1 - a.w1
      const t = (ox * sz - oz * sx) / denom
      const u = (ox * rz - oz * rx) / denom
      if (t > 1e-4 && t < 1 - 1e-4 && u > 1e-4 && u < 1 - 1e-4) {
        addPt(a.u1 + rx * t, a.w1 + rz * t)
      }
    }
  }

  const subSegments = []
  for (const edge of edges) {
    const du = edge.u2 - edge.u1
    const dw = edge.w2 - edge.w1
    const lenSq = du * du + dw * dw
    if (lenSq < 1e-6) continue
    const splits = [0, 1]
    for (const [pu, pw] of points) {
      const cross = (pu - edge.u1) * dw - (pw - edge.w1) * du
      if (Math.abs(cross) > 1e-4) continue
      const t = ((pu - edge.u1) * du + (pw - edge.w1) * dw) / lenSq
      if (t > 1e-4 && t < 1 - 1e-4) splits.push(t)
    }
    splits.sort((a, b) => a - b)
    for (let i = 0; i < splits.length - 1; i++) {
      const t0 = splits[i]
      const t1 = splits[i + 1]
      if (t1 - t0 < 1e-4) continue
      subSegments.push({
        sourceEdge: edge,
        sourceKey: key(edge),
        u1: edge.u1 + du * t0,
        w1: edge.w1 + dw * t0,
        u2: edge.u1 + du * t1,
        w2: edge.w1 + dw * t1
      })
    }
  }
  return subSegments
}

const findPlanarRoomsForFloor = (allGroupWalls, f, owner, storeys) => {
  const floorWalls = allGroupWalls.filter(edge => edge.f === f && isEnclosingWall(edge))
  if (floorWalls.length < 3) return { floorRooms: [], sideMap: new Map() }

  const subSegments = splitWallsAtJunctions(floorWalls)
  if (subSegments.length < 3) return { floorRooms: [], sideMap: new Map() }

  // Build directed half-edges:
  // dir = +1: (u1,w1) -> (u2,w2), right-hand interior is faceA
  // dir = -1: (u2,w2) -> (u1,w1), right-hand interior is faceB
  const halfEdges = []
  const outgoing = new Map()

  const addHalf = he => {
    const idx = halfEdges.length
    he.index = idx
    halfEdges.push(he)
    const vk = vertexKey(he.fromU, he.fromW)
    if (!outgoing.has(vk)) outgoing.set(vk, [])
    outgoing.get(vk).push(he)
  }

  for (let s = 0; s < subSegments.length; s++) {
    const seg = subSegments[s]
    const angleFwd = Math.atan2(seg.w2 - seg.w1, seg.u2 - seg.u1)
    const angleRev = Math.atan2(seg.w1 - seg.w2, seg.u1 - seg.u2)
    addHalf({
      seg,
      side: 'A',
      twinIndex: s * 2 + 1,
      fromU: seg.u1,
      fromW: seg.w1,
      toU: seg.u2,
      toW: seg.w2,
      angle: angleFwd
    })
    addHalf({
      seg,
      side: 'B',
      twinIndex: s * 2,
      fromU: seg.u2,
      fromW: seg.w2,
      toU: seg.u1,
      toW: seg.w1,
      angle: angleRev
    })
  }

  const visited = new Uint8Array(halfEdges.length)
  const floorRooms = []
  const sideMap = new Map() // sourceKey -> { roomA: Room | null, roomB: Room | null }
  const y = elevation(floorWalls[0], storeys)
  const TWO_PI = Math.PI * 2

  for (let i = 0; i < halfEdges.length; i++) {
    if (visited[i]) continue
    const cycleHalfEdges = []
    const rawPoly = []
    let curr = halfEdges[i]
    let safety = halfEdges.length + 4
    let closed = false

    while (safety-- > 0) {
      if (visited[curr.index]) {
        closed = curr.index === i
        break
      }
      visited[curr.index] = 1
      cycleHalfEdges.push(curr)
      rawPoly.push([curr.fromU, curr.fromW])

      const candidates = outgoing.get(vertexKey(curr.toU, curr.toW)) || []
      if (!candidates.length) break

      // Angle looking back from `to` toward `from`
      const backAngle = Math.atan2(curr.fromW - curr.toW, curr.fromU - curr.toU)
      let bestNext = null
      let bestDelta = Infinity

      for (const cand of candidates) {
        if (cand.index === curr.twinIndex && candidates.length > 1) continue
        let delta = (backAngle - cand.angle) % TWO_PI
        if (delta <= 1e-7) delta += TWO_PI
        if (delta < bestDelta) {
          bestDelta = delta
          bestNext = cand
        }
      }
      if (!bestNext) bestNext = halfEdges[curr.twinIndex]
      curr = bestNext
      if (curr.index === i) {
        closed = true
        break
      }
    }

    if (!closed || rawPoly.length < 3) continue
    const area = polygonAreaSigned(rawPoly)
    // Strictly positive signed area => minimal bounded interior room!
    if (area <= 0.2) continue

    const poly = cleanPolygon(rawPoly)
    if (poly.length < 3) continue
    const bounds = getPolygonBounds(poly)
    const roomId = `room-${f}-${Math.round(poly[0][0] * 2)}_${Math.round(poly[0][1] * 2)}_${floorRooms.length}`
    const roomObj = {
      id: roomId,
      room: roomId,
      f,
      owner,
      y,
      area,
      poly,
      bounds
    }
    floorRooms.push(roomObj)

    for (const he of cycleHalfEdges) {
      const sk = he.seg.sourceKey
      if (!sideMap.has(sk)) sideMap.set(sk, { roomA: null, roomB: null })
      const entry = sideMap.get(sk)
      if (he.side === 'A') entry.roomA = roomObj
      else entry.roomB = roomObj
    }
  }

  return { floorRooms, sideMap }
}

export const analyze = (rawWalls = [], storeys = null) => {
  const walls = rawWalls.map(edge => ensureLatticeCoords(edge))
  const rooms = new Map() // Legacy 2m macro-tile lookup Map(tile(x,z,f) -> cell)
  const roomList = [] // Exact planar room polygons [{ id, f, owner, y, area, poly, bounds }]
  const wallSides = new Map() // edgeKey -> { roomA, roomB }
  const owners = new Map()
  const groups = []

  const maxFloor = walls.reduce((m, e) => Math.max(m, Number(e.f) || 0), 1)

  for (const edge of walls) {
    if (owners.has(edge)) continue
    const group = connected(walls, edge, false)
    const owner = groups.length
    for (const member of group) owners.set(member, owner)
    groups.push(group)

    for (let f = 0; f <= maxFloor; f++) {
      const { floorRooms, sideMap } = findPlanarRoomsForFloor(group, f, owner, storeys)
      for (const [k, sides] of sideMap) wallSides.set(k, sides)
      // Sort smallest area first so nested rooms win over outer shells if any
      floorRooms.sort((a, b) => a.area - b.area)
      for (const rm of floorRooms) {
        roomList.push(rm)
        const minTx = Math.floor(rm.bounds.minU / 2)
        const maxTx = Math.ceil(rm.bounds.maxU / 2)
        const minTz = Math.floor(rm.bounds.minW / 2)
        const maxTz = Math.ceil(rm.bounds.maxW / 2)
        for (let tx = minTx; tx < maxTx; tx++) {
          for (let tz = minTz; tz < maxTz; tz++) {
            const cx = tx * 2 + 1
            const cz = tz * 2 + 1
            const tk = tile(tx, tz, f)
            if (!rooms.has(tk) && pointInPolygon(cx, cz, rm.poly, 0.02)) {
              rooms.set(tk, {
                x: tx,
                z: tz,
                f,
                owner,
                y: rm.y,
                room: rm.id,
                poly: rm.poly
              })
            }
          }
        }
      }
    }
  }

  const locateRoom = (worldX, worldZ, f = 0) => {
    let best = null
    for (const rm of roomList) {
      if (rm.f !== f) continue
      if (
        worldX < rm.bounds.minU - 0.05 ||
        worldX > rm.bounds.maxU + 0.05 ||
        worldZ < rm.bounds.minW - 0.05 ||
        worldZ > rm.bounds.maxW + 0.05
      ) {
        continue
      }
      if (pointInPolygon(worldX, worldZ, rm.poly, 0.02)) {
        if (!best || rm.area < best.area) best = rm
      }
    }
    return best
  }

  return { rooms, roomList, wallSides, owners, groups, locateRoom }
}

// ---- Connected Wall-Face Pathfinding (Click-and-Drag Wallpaper) ----------

const isWallpaperableWall = (edge, f) =>
  (Number(edge.f) || 0) === f && edge.kind !== 'railing' && edge.kind !== 'fence'

const buildWallFaceGraph = (rawWalls, plan, f) => {
  const floorWalls = rawWalls
    .filter(w => isWallpaperableWall(w, f))
    .map(w => ensureLatticeCoords(w))

  const nodes = []
  const byNodeKey = new Map()
  const byEdgeKey = new Map()
  const adj = new Map()

  const addLink = (aIdx, bIdx, penalty) => {
    if (aIdx === bIdx) return
    const listA = adj.get(aIdx)
    const listB = adj.get(bIdx)
    const prevAB = listA.get(bIdx)
    if (prevAB === undefined || penalty < prevAB) listA.set(bIdx, penalty)
    const prevBA = listB.get(aIdx)
    if (prevBA === undefined || penalty < prevBA) listB.set(aIdx, penalty)
  }

  for (const edge of floorWalls) {
    const k = key(edge)
    if (byEdgeKey.has(k)) continue
    const du = edge.u2 - edge.u1
    const dw = edge.w2 - edge.w1
    const len = Math.hypot(du, dw) || 1
    const nxA = -dw / len
    const nzA = du / len
    const sides = plan?.wallSides?.get(k)

    const nodeA = {
      index: nodes.length,
      edge,
      key: k,
      side: 'A',
      fromU: edge.u1,
      fromW: edge.w1,
      toU: edge.u2,
      toW: edge.w2,
      nx: nxA,
      nz: nzA,
      len,
      roomId: sides?.roomA?.id ?? null
    }
    nodes.push(nodeA)
    adj.set(nodeA.index, new Map())
    byNodeKey.set(`${k}|A`, nodeA)

    const nodeB = {
      index: nodes.length,
      edge,
      key: k,
      side: 'B',
      fromU: edge.u2,
      fromW: edge.w2,
      toU: edge.u1,
      toW: edge.w1,
      nx: -nxA,
      nz: -nzA,
      len,
      roomId: sides?.roomB?.id ?? null
    }
    nodes.push(nodeB)
    adj.set(nodeB.index, new Map())
    byNodeKey.set(`${k}|B`, nodeB)
    byEdgeKey.set(k, { A: nodeA, B: nodeB, edge })
  }

  // Group incident wall rays by shared lattice vertex
  const raysByVertex = new Map()
  const pushRay = (vx, vz, ox, oz, departNode, arriveNode) => {
    const vk = vertexKey(vx, vz)
    if (!raysByVertex.has(vk)) raysByVertex.set(vk, { vx, vz, rays: [] })
    raysByVertex.get(vk).rays.push({
      key: departNode.key,
      angle: Math.atan2(oz - vz, ox - vx),
      depart: departNode,
      arrive: arriveNode
    })
  }

  for (const { A, B, edge } of byEdgeKey.values()) {
    pushRay(edge.u1, edge.w1, edge.u2, edge.w2, A, B)
    pushRay(edge.u2, edge.w2, edge.u1, edge.w1, B, A)
  }

  for (const { rays } of raysByVertex.values()) {
    const m = rays.length
    if (m < 2) continue
    rays.sort((a, b) => a.angle - b.angle)
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        if (i === j || rays[i].key === rays[j].key) continue
        const dep = rays[i].depart
        const arr = rays[j].arrive
        const isPlanarWedge = j === (i + 1) % m
        let penalty = 2.5
        if (isPlanarWedge) {
          penalty = dep.roomId === arr.roomId ? 0 : 0.08
        } else {
          const dot = dep.nx * arr.nx + dep.nz * arr.nz
          if (dot > 0.85) penalty = 0.35
        }
        addLink(dep.index, arr.index, penalty)
      }
    }
  }

  // Also connect mid-segment T-junctions where one wall endpoint lands inside another segment
  for (const { vx, vz, rays } of raysByVertex.values()) {
    for (const { A, B, edge } of byEdgeKey.values()) {
      const du = edge.u2 - edge.u1
      const dw = edge.w2 - edge.w1
      const lenSq = du * du + dw * dw
      if (lenSq < 1e-6) continue
      const t = ((vx - edge.u1) * du + (vz - edge.w1) * dw) / lenSq
      if (t <= 0.02 || t >= 0.98) continue
      const px = edge.u1 + du * t
      const pz = edge.w1 + dw * t
      if (Math.hypot(vx - px, vz - pz) > 0.05) continue
      for (const r of rays) {
        if (r.key === A.key) continue
        const dirX = Math.cos(r.angle)
        const dirZ = Math.sin(r.angle)
        const trunkNode = dirX * A.nx + dirZ * A.nz >= 0 ? A : B
        addLink(r.depart.index, trunkNode.index, 0.35)
        addLink(r.arrive.index, trunkNode.index, 0.35)
      }
    }
  }

  return { nodes, byNodeKey, byEdgeKey, adj }
}

export const findWallFacePath = (
  rawWalls = [],
  plan = null,
  f = 0,
  startKey,
  startSide = 'A',
  targetKey,
  targetSide = null
) => {
  if (!startKey || !targetKey) return null
  const graph = buildWallFaceGraph(rawWalls, plan, f)
  const startNode = graph.byNodeKey.get(`${startKey}|${startSide === 'B' ? 'B' : 'A'}`)
  const targetPair = graph.byEdgeKey.get(targetKey)
  if (!startNode || !targetPair) return null
  if (startKey === targetKey) {
    return [{ edge: startNode.edge, key: startNode.key, side: startNode.side }]
  }

  const n = graph.nodes.length
  const dist = new Float64Array(n).fill(Infinity)
  const prev = new Int32Array(n).fill(-1)
  const visited = new Uint8Array(n)
  dist[startNode.index] = 0

  for (let step = 0; step < n; step++) {
    let u = -1
    let best = Infinity
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i]
        u = i
      }
    }
    if (u === -1 || best === Infinity) break
    visited[u] = 1
    const neighbors = graph.adj.get(u)
    for (const [v, penalty] of neighbors) {
      if (visited[v]) continue
      const nextCost = best + graph.nodes[v].len + penalty
      if (nextCost < dist[v]) {
        dist[v] = nextCost
        prev[v] = u
      }
    }
  }

  const costA = dist[targetPair.A.index] - (targetSide === 'A' ? 0.05 : 0)
  const costB = dist[targetPair.B.index] - (targetSide === 'B' ? 0.05 : 0)
  const endNode = costA <= costB ? targetPair.A : targetPair.B
  if (!Number.isFinite(dist[endNode.index])) return null

  const path = []
  let curr = endNode.index
  while (curr !== -1) {
    const nd = graph.nodes[curr]
    path.push({ edge: nd.edge, key: nd.key, side: nd.side })
    curr = prev[curr]
  }
  path.reverse()

  // Deduplicate if both sides of an intermediate wall were ever traversed in exotic graphs
  const seen = new Set()
  return path.filter(item => {
    if (seen.has(item.key)) return false
    seen.add(item.key)
    return true
  })
}

export const extendWallFacePath = (
  rawWalls = [],
  plan = null,
  f = 0,
  currentPath = [],
  targetKey,
  targetSide = null
) => {
  if (!currentPath.length || !targetKey) return currentPath
  const last = currentPath[currentPath.length - 1]
  if (last.key === targetKey) return currentPath

  const existingIdx = currentPath.findIndex(item => item.key === targetKey)
  if (existingIdx !== -1) {
    // Wrapping all the way around a closed room back onto the start wall keeps the full loop
    if (existingIdx === 0 && currentPath.length >= 3) {
      const closeLeg = findWallFacePath(
        rawWalls,
        plan,
        f,
        last.key,
        last.side,
        currentPath[0].key,
        currentPath[0].side
      )
      if (closeLeg && closeLeg.length === 2 && closeLeg[1].side === currentPath[0].side) {
        return currentPath
      }
    }
    return currentPath.slice(0, existingIdx + 1)
  }

  // Try extending smoothly from the current tip so dragging around all 4+ walls of a room never flips
  const leg = findWallFacePath(rawWalls, plan, f, last.key, last.side, targetKey, targetSide)
  if (!leg) return currentPath

  const priorKeys = new Set(currentPath.slice(0, -1).map(item => item.key))
  const tailOverlaps = leg.slice(1).some(item => priorKeys.has(item.key))
  if (!tailOverlaps && leg.length <= 6) {
    return [...currentPath, ...leg.slice(1)]
  }

  // Fallback when flicking straight across in the opposite direction from the start wall
  const start = currentPath[0]
  const direct = findWallFacePath(rawWalls, plan, f, start.key, start.side, targetKey, targetSide)
  return direct || currentPath
}

export const clearPorts = (walls, selection) => {
  const ids = new Set(selection.map(edge => edge.port?.id).filter(Boolean))
  for (const edge of walls) {
    if (ids.has(edge.port?.id)) delete edge.port
  }
}

// Seed explicit FloorSlabs inside newly closed rooms ONLY where no floor slab already exists
export const seedRoomFloors = (existingFloors, newRooms, template = {}) => {
  const added = []
  for (const rm of newRooms) {
    // Subdivide into 1m cells or add clean room polygon directly if completely unfloored!
    const { minU, minW, maxU, maxW } = rm.bounds
    let anyOverlap = false
    for (let u = Math.floor(minU); u < Math.ceil(maxU) && !anyOverlap; u++) {
      for (let w = Math.floor(minW); w < Math.ceil(maxW); w++) {
        const cx = u + 0.5
        const cz = w + 0.5
        if (pointInPolygon(cx, cz, rm.poly) && hasFloorAtPoint(existingFloors, rm.f, cx, cz)) {
          anyOverlap = true
          break
        }
      }
    }

    if (!anyOverlap) {
      // Room was completely empty: seed as clean 2m / 1m grid + exact clipped polygon!
      // Using the room's exact polygon gives instant diagonal perfection with zero jagged edges!
      added.push({
        id: fallbackId('flr'),
        f: rm.f,
        poly: rm.poly.map(([u, w]) => [u, w]),
        base: template.base ?? rm.y - storeyOffsetY(rm.f, template.storeys) - (template.lift || 0),
        lift: template.lift || 0,
        support: template.support || 'Slab',
        finish: template.finish || 'Oak',
        color: template.color || null
      })
      continue
    }

    // Partial overlap (player pre-built a floor across part of the room): fill only uncovered 1m cells/wedges
    for (let u = Math.floor(minU); u < Math.ceil(maxU); u++) {
      for (let w = Math.floor(minW); w < Math.ceil(maxW); w++) {
        const cx = u + 0.5
        const cz = w + 0.5
        const alreadyHas =
          hasFloorAtPoint(existingFloors, rm.f, cx, cz) || hasFloorAtPoint(added, rm.f, cx, cz)
        if (alreadyHas) continue
        if (pointInPolygon(cx, cz, rm.poly)) {
          // Check if all 4 corners are inside or if a 45° wedge fits a diagonal wall
          const cNW = pointInPolygon(u + 0.08, w + 0.08, rm.poly)
          const cNE = pointInPolygon(u + 0.92, w + 0.08, rm.poly)
          const cSE = pointInPolygon(u + 0.92, w + 0.92, rm.poly)
          const cSW = pointInPolygon(u + 0.08, w + 0.92, rm.poly)
          const countIn = Number(cNW) + Number(cNE) + Number(cSE) + Number(cSW)
          let poly = null
          if (countIn === 4) poly = makeSquarePoly(u, w, 1)
          else if (countIn === 3) {
            if (!cSE) poly = makeWedgePoly(u, w, 1, 'nw')
            else if (!cSW) poly = makeWedgePoly(u, w, 1, 'ne')
            else if (!cNW) poly = makeWedgePoly(u, w, 1, 'se')
            else if (!cNE) poly = makeWedgePoly(u, w, 1, 'sw')
          }
          if (poly) {
            added.push({
              id: fallbackId('flr'),
              f: rm.f,
              poly,
              base: template.base ?? rm.y - storeyOffsetY(rm.f, template.storeys) - (template.lift || 0),
              lift: template.lift || 0,
              support: template.support || 'Slab',
              finish: template.finish || 'Oak',
              color: template.color || null
            })
          }
        }
      }
    }
  }
  return added
}

// ---- Lossless v1 -> v2 Save State Normalization --------------------------

export const normalizeHomesState = (raw, uidFn = fallbackId) => {
  const s = raw && typeof raw === 'object' ? raw : {}
  const isV2 = s.version === 2 && Array.isArray(s.floors)

  const rawWalls = Array.isArray(s.walls) ? s.walls : []
  const walls = rawWalls.map(w => {
    const edge = canonicalizeEdge(w)
    if (!edge.id) edge.id = uidFn('wal')
    return edge
  })

  // Fold legacy `railings` array into walls with kind: 'railing' | 'fence' if not already migrated
  if (Array.isArray(s.railings) && s.railings.length) {
    const existingKeys = new Set(walls.map(key))
    for (const r of s.railings) {
      const edge = canonicalizeEdge({
        ...r,
        kind: r.kind === 'fence' ? 'fence' : 'railing'
      })
      if (!edge.id) edge.id = uidFn('ral')
      const k = key(edge)
      if (!existingKeys.has(k)) {
        existingKeys.add(k)
        walls.push(edge)
      }
    }
  }

  let storeys = Array.isArray(s.storeys) && s.storeys.length
    ? s.storeys.map((st, idx) => ({
        f: typeof st.f === 'number' ? st.f : idx,
        height: Number(st.height) > 1 ? Number(st.height) : story
      }))
    : [{ f: 0, height: story }]

  let floors = []
  if (isV2) {
    floors = s.floors
      .map(fl => ({
        ...fl,
        id: fl.id || uidFn('flr'),
        f: Number(fl.f) || 0,
        poly: cleanPolygon(fl.poly),
        base: Number(fl.base) || 0,
        lift: Number(fl.lift) || 0,
        support: fl.support || 'Slab',
        finish: fl.finish || 'Oak'
      }))
      .filter(fl => fl.poly.length >= 3)
  } else {
    // Migrate v1 implicit room floors (minus v1 holes) + v1 decks into explicit v2 FloorSlabs!
    const plan = analyze(walls, storeys)
    const holes = new Set(Array.isArray(s.holes) ? s.holes : [])
    for (const [tk, cell] of plan.rooms) {
      if (holes.has(tk)) continue
      const group = plan.groups[cell.owner] || []
      const cfg = group.find(e => e.f === cell.f) ?? group[0] ?? {}
      floors.push({
        id: uidFn('flr'),
        f: cell.f,
        poly: makeSquarePoly(cell.x * 2, cell.z * 2, 2),
        base: cfg.base ?? height(cell.x * 2 + 1, cell.z * 2 + 1) + 0.12,
        lift: cfg.lift || 0,
        support: cfg.support || 'Slab',
        finish: cfg.floorFinish || 'Oak',
        color: cfg.floorColor || null
      })
    }
    if (Array.isArray(s.decks)) {
      for (const d of s.decks) {
        const f = Number(d.f) || 0
        floors.push({
          id: d.id || uidFn('flr'),
          f,
          poly: makeSquarePoly((Number(d.x) || 0) * 2, (Number(d.z) || 0) * 2, 2),
          base: Number(d.base) ?? height((d.x || 0) * 2 + 1, (d.z || 0) * 2 + 1) + 0.12,
          lift: Number(d.lift) || 0,
          support: d.support || 'Stilts',
          finish: d.finish || 'Cedar',
          color: d.floorColor || d.color || null,
          covered: Boolean(d.covered),
          roof: d.roof || 'Flat',
          roofColor: d.roofColor || null,
          steps: Boolean(d.steps)
        })
      }
    }
  }

  // Migrate v1 grid-locked stairs {x, z, dx, dz} or normalize v2 freeform stairs
  const rawStairs = Array.isArray(s.stairs) ? s.stairs : []
  const planForStairs = !isV2 && rawStairs.length ? analyze(walls, storeys) : null
  const stairs = rawStairs.map(st => {
    if (typeof st.worldX === 'number' && typeof st.worldZ === 'number') {
      return {
        id: st.id || uidFn('str'),
        f: Number(st.f) || 0,
        worldX: st.worldX,
        worldZ: st.worldZ,
        baseY: Number(st.baseY) ?? height(st.worldX, st.worldZ),
        yaw: Number(st.yaw) || 0,
        rise: Number(st.rise) || story,
        length: Number(st.length) || 4,
        width: Number(st.width) || 1.84,
        style: st.style || 'Oak',
        rail: st.rail !== false,
        cutout: st.cutout !== false
      }
    }
    // Legacy v1 stair: {x, z, dx, dz}
    const dx = Number(st.dx) || 0
    const dz = Number(st.dz) || 0
    const f = Number(st.f) || 0
    const cell = planForStairs?.rooms.get(tile(st.x, st.z, f))
    const startX = 2 * st.x + 1 - dx
    const startZ = 2 * st.z + 1 - dz
    const baseY = cell?.y ?? height(startX, startZ)
    return {
      id: st.id || uidFn('str'),
      f,
      worldX: startX,
      worldZ: startZ,
      baseY,
      yaw: Math.atan2(dx, dz),
      rise: getStoreyHeight(f, storeys),
      length: 4,
      width: 1.84,
      style: st.style || 'Oak',
      rail: st.rail !== false,
      cutout: true
    }
  })

  const supports = Array.isArray(s.supports)
    ? s.supports.map(sp => ({
        ...sp,
        id: sp.id || uidFn('sup'),
        f: Number(sp.f) || 0
      }))
    : []

  const paths = Array.isArray(s.paths) ? s.paths : []

  // Ensure `storeys` spans up to the highest referenced floor index
  const maxUsedF = Math.max(
    0,
    ...storeys.map(st => st.f),
    ...walls.map(w => w.f || 0),
    ...floors.map(fl => fl.f || 0),
    ...stairs.map(st => st.f || 0),
    ...supports.map(sp => sp.f || 0)
  )
  const storeyByF = new Map(storeys.map(st => [st.f, st]))
  const fullStoreys = []
  for (let i = 0; i <= maxUsedF; i++) {
    fullStoreys.push(storeyByF.get(i) ?? { f: i, height: story })
  }

  return {
    version: 2,
    walls,
    floors,
    stairs,
    supports,
    storeys: fullStoreys,
    paths
  }
}
