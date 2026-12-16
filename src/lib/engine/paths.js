import * as T from 'three/webgpu'
import { height, land } from './landscape.js'
import { patchMaterial, addOpenOcclusion } from './lighting/materials.js'

export const PATH_MAP_SIZE = 285
export const PATH_MAP_HALF = PATH_MAP_SIZE / 2
const PATH_CANVAS_RES = 2048
const PX_PER_METER = PATH_CANVAS_RES / PATH_MAP_SIZE
const STYLE_MASK_RES = 1024
const MASK_PX_PER_METER = STYLE_MASK_RES / PATH_MAP_SIZE

export const PATH_SURFACES = [
  { id: 'Dirt', label: 'Dirt', swatch: '#b98b60', mode: 'ground' },
  { id: 'Gravel', label: 'Gravel', swatch: '#a8a49c', mode: 'ground' },
  { id: 'Concrete', label: 'Concrete', swatch: '#c6c4bc', mode: 'ground' },
  { id: 'Asphalt', label: 'Asphalt', swatch: '#4a4f55', mode: 'ground' },
  { id: 'Stone', label: 'Stone', swatch: '#9da5a0', mode: 'ground' },
  { id: 'Planks', label: 'Planks', swatch: '#b98253', mode: 'hybrid' }
]

export const PATH_WIDTHS = [
  { id: 'Narrow', label: 'Narrow', width: 1.3 },
  { id: 'Standard', label: 'Standard', width: 2.1 },
  { id: 'Wide', label: 'Wide', width: 3.1 }
]

const createPathMapResources = () => {
  if (typeof document === 'undefined') {
    const empty = new T.DataTexture(new Uint8Array(4), 1, 1, T.RGBAFormat)
    empty.needsUpdate = true
    return { canvas: null, ctx: null, texture: empty }
  }
  const canvas = document.createElement('canvas')
  canvas.width = PATH_CANVAS_RES
  canvas.height = PATH_CANVAS_RES
  const ctx = canvas.getContext('2d')
  const texture = new T.CanvasTexture(canvas)
  texture.flipY = false
  texture.colorSpace = T.NoColorSpace
  texture.wrapS = T.ClampToEdgeWrapping
  texture.wrapT = T.ClampToEdgeWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return { canvas, ctx, texture }
}

const createStyleMaskResources = () => {
  if (typeof document === 'undefined') {
    const empty = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, T.RGBAFormat)
    empty.needsUpdate = true
    return { canvas: null, ctx: null, texture: empty }
  }
  const canvas = document.createElement('canvas')
  canvas.width = STYLE_MASK_RES
  canvas.height = STYLE_MASK_RES
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, STYLE_MASK_RES, STYLE_MASK_RES)
  const texture = new T.CanvasTexture(canvas)
  texture.flipY = false
  texture.colorSpace = T.NoColorSpace
  texture.wrapS = T.ClampToEdgeWrapping
  texture.wrapT = T.ClampToEdgeWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return { canvas, ctx, texture }
}

const pathMap = createPathMapResources()
export const pathMapTexture = pathMap.texture

const styleMask = createStyleMaskResources()
export const pathStyleMaskTexture = styleMask.texture

const styleMaskB = createStyleMaskResources()
export const pathStyleMaskBTexture = styleMaskB.texture

const createWoodPlankTexture = () => {
  if (typeof document === 'undefined') {
    const fallback = new T.DataTexture(new Uint8Array([235, 226, 215, 255]), 1, 1, T.RGBAFormat)
    fallback.needsUpdate = true
    return fallback
  }
  const w = 256
  const h = 128
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  // Neutral-warm pale wood base so vertex colors tint each plank naturally
  ctx.fillStyle = '#ebe4da'
  ctx.fillRect(0, 0, w, h)

  // Deterministic PRNG for organic wood fibers and subtle knots
  let seed = 4192
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }

  // Lengthwise wavy wood grain fibers
  for (let i = 0; i < 48; i++) {
    const yBase = rand() * h
    const amp = 1.2 + rand() * 3.4
    const freq = 0.015 + rand() * 0.025
    const phase = rand() * Math.PI * 2
    const dark = rand() > 0.35
    ctx.strokeStyle = dark
      ? `rgba(118, 86, 56, ${(0.06 + rand() * 0.12).toFixed(3)})`
      : `rgba(255, 248, 236, ${(0.08 + rand() * 0.1).toFixed(3)})`
    ctx.lineWidth = 0.8 + rand() * 2.2
    ctx.beginPath()
    for (let x = 0; x <= w; x += 8) {
      const y = yBase + Math.sin(x * freq + phase) * amp
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  // Subtle elongated grain rings / knots
  for (let k = 0; k < 2; k++) {
    const kx = 54 + rand() * (w - 108)
    const ky = 26 + rand() * (h - 52)
    for (let ring = 3; ring >= 1; ring--) {
      ctx.strokeStyle = `rgba(104, 72, 44, ${(0.09 + (4 - ring) * 0.04).toFixed(2)})`
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.ellipse(kx, ky, ring * 11, ring * 3.2, (rand() - 0.5) * 0.12, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.fillStyle = 'rgba(92, 62, 38, 0.22)'
    ctx.beginPath()
    ctx.ellipse(kx, ky, 4.5, 2.2, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Soft plank edge bevel highlight & shadow along long sides
  const edgeGrad = ctx.createLinearGradient(0, 0, 0, h)
  edgeGrad.addColorStop(0, 'rgba(255, 250, 242, 0.28)')
  edgeGrad.addColorStop(0.08, 'rgba(255, 250, 242, 0)')
  edgeGrad.addColorStop(0.91, 'rgba(72, 48, 28, 0)')
  edgeGrad.addColorStop(1, 'rgba(72, 48, 28, 0.26)')
  ctx.fillStyle = edgeGrad
  ctx.fillRect(0, 0, w, h)

  // Subtle end-grain weathering at both plank ends
  const endLeft = ctx.createLinearGradient(0, 0, 18, 0)
  endLeft.addColorStop(0, 'rgba(78, 54, 34, 0.28)')
  endLeft.addColorStop(1, 'rgba(78, 54, 34, 0)')
  ctx.fillStyle = endLeft
  ctx.fillRect(0, 0, 18, h)

  const endRight = ctx.createLinearGradient(w - 18, 0, w, 0)
  endRight.addColorStop(0, 'rgba(78, 54, 34, 0)')
  endRight.addColorStop(1, 'rgba(78, 54, 34, 0.28)')
  ctx.fillStyle = endRight
  ctx.fillRect(w - 18, 0, 18, h)

  // Subtle recessed nail heads near the stringer rails
  const nails = [
    [22, 34],
    [22, h - 34],
    [w - 22, 34],
    [w - 22, h - 34]
  ]
  for (const [nx, ny] of nails) {
    ctx.fillStyle = 'rgba(58, 44, 34, 0.5)'
    ctx.beginPath()
    ctx.arc(nx, ny, 3.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(220, 208, 194, 0.25)'
    ctx.beginPath()
    ctx.arc(nx - 0.8, ny - 0.8, 1.3, 0, Math.PI * 2)
    ctx.fill()
  }

  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = T.RepeatWrapping
  texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

const woodPlankTexture = createWoodPlankTexture()

const plankMaterial = patchMaterial(
  new T.MeshLambertNodeMaterial({ vertexColors: true, map: woodPlankTexture })
)

const previewMaterial = new T.MeshBasicMaterial({
  color: 0xbfff64,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
  side: T.DoubleSide
})

const highlightMaterial = new T.MeshBasicMaterial({
  color: 0xb8ff59,
  transparent: true,
  opacity: 0.35,
  depthWrite: false,
  side: T.DoubleSide
})

const colorCache = new Map()
const getColor = hex => {
  let c = colorCache.get(hex)
  if (!c) {
    c = new T.Color(hex)
    colorCache.set(hex, c)
  }
  return c
}

const hash2 = (x, z) => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return n - Math.floor(n)
}

export const getPathWidth = widthId =>
  PATH_WIDTHS.find(w => w.id === widthId)?.width ?? (typeof widthId === 'number' ? widthId : 2.1)

const getSurfaceSpec = surfaceId =>
  PATH_SURFACES.find(s => s.id === surfaceId) ?? PATH_SURFACES[0]

export const getPathStrokes = item => {
  if (!item) return []
  const strokes = []
  if (Array.isArray(item.points) && item.points.length >= 2) strokes.push(item.points)
  if (Array.isArray(item.branches)) {
    for (const branch of item.branches) {
      if (Array.isArray(branch) && branch.length >= 2) strokes.push(branch)
    }
  }
  return strokes
}

export const pathsOverlap = (a, b) => {
  if (!a || !b || a.id === b.id) return false
  const strokesA = getPathStrokes(a)
  const strokesB = getPathStrokes(b)
  if (!strokesA.length || !strokesB.length) return false

  const spinesA = strokesA.map(pts => samplePathSpine(pts, 0.6)).filter(s => s.length >= 2)
  const spinesB = strokesB.map(pts => samplePathSpine(pts, 0.6)).filter(s => s.length >= 2)
  if (!spinesA.length || !spinesB.length) return false

  const reach = getPathWidth(a.width) * 0.5 + getPathWidth(b.width) * 0.5 + 0.15
  const reachSq = reach * reach

  for (const sa of spinesA) {
    for (const sb of spinesB) {
      for (const pa of sa) {
        for (const pb of sb) {
          const dx = pa.x - pb.x
          const dz = pa.z - pb.z
          if (dx * dx + dz * dz <= reachSq) return true
        }
      }
    }
  }
  return false
}

const clonePoints = pts => pts.map(p => ({ x: p.x, z: p.z }))

export const mergeTwoPaths = (a, b) => {
  const hasBranches = (a.branches?.length ?? 0) > 0 || (b.branches?.length ?? 0) > 0
  if (!hasBranches && a.points?.length >= 2 && b.points?.length >= 2) {
    const a0 = a.points[0]
    const a1 = a.points.at(-1)
    const b0 = b.points[0]
    const b1 = b.points.at(-1)
    const endPairs = [
      { d: Math.hypot(a1.x - b0.x, a1.z - b0.z), revA: false, revB: false },
      { d: Math.hypot(a1.x - b1.x, a1.z - b1.z), revA: false, revB: true },
      { d: Math.hypot(a0.x - b0.x, a0.z - b0.z), revA: true, revB: false },
      { d: Math.hypot(a0.x - b1.x, a0.z - b1.z), revA: true, revB: true }
    ]
    endPairs.sort((u, v) => u.d - v.d)
    const best = endPairs[0]
    const endThreshold = (getPathWidth(a.width) + getPathWidth(b.width)) * 0.65 + 0.6
    if (best.d <= endThreshold) {
      const ptsA = clonePoints(best.revA ? [...a.points].reverse() : a.points)
      const ptsB = clonePoints(best.revB ? [...b.points].reverse() : b.points)
      if (best.d < 0.6) {
        const lastA = ptsA.at(-1)
        const firstB = ptsB[0]
        ptsA[ptsA.length - 1] = { x: (lastA.x + firstB.x) * 0.5, z: (lastA.z + firstB.z) * 0.5 }
        ptsB.shift()
      }
      return {
        id: a.id,
        points: [...ptsA, ...ptsB],
        surface: a.surface,
        width: a.width
      }
    }
  }

  return {
    id: a.id,
    points: clonePoints(a.points),
    branches: [
      ...(a.branches ?? []).map(clonePoints),
      clonePoints(b.points),
      ...(b.branches ?? []).map(clonePoints)
    ],
    surface: a.surface,
    width: a.width
  }
}

// Simplify raw pointer trail into smooth control points spaced ~1.6m apart
export const simplifyPathPoints = (rawPoints, minSpacing = 1.6) => {
  if (!rawPoints || rawPoints.length < 2) return []
  const result = [{ x: rawPoints[0].x, z: rawPoints[0].z }]
  for (let i = 1; i < rawPoints.length - 1; i++) {
    const prev = result.at(-1)
    const pt = rawPoints[i]
    if (Math.hypot(pt.x - prev.x, pt.z - prev.z) >= minSpacing) {
      result.push({ x: pt.x, z: pt.z })
    }
  }
  const last = rawPoints.at(-1)
  const prev = result.at(-1)
  if (Math.hypot(last.x - prev.x, last.z - prev.z) >= 0.45) {
    result.push({ x: last.x, z: last.z })
  } else if (result.length > 1) {
    result[result.length - 1] = { x: last.x, z: last.z }
  }
  return result.length >= 2 ? result : []
}

// Sample Catmull-Rom curve into dense evenly-spaced spine points with tangents
export const samplePathSpine = (points, stepSize = 0.45) => {
  if (!points || points.length < 2) return []
  const vecs = points.map(p => new T.Vector3(p.x, 0, p.z))
  const curve = new T.CatmullRomCurve3(vecs, false, 'centripetal', 0.5)
  const totalLen = curve.getLength()
  if (totalLen < 0.3) return []
  const divisions = Math.max(4, Math.min(240, Math.ceil(totalLen / stepSize)))
  const spaced = curve.getSpacedPoints(divisions)
  const spine = []
  for (let i = 0; i < spaced.length; i++) {
    const p = spaced[i]
    const prev = spaced[Math.max(0, i - 1)]
    const next = spaced[Math.min(spaced.length - 1, i + 1)]
    let tx = next.x - prev.x
    let tz = next.z - prev.z
    const len = Math.hypot(tx, tz) || 1
    tx /= len
    tz /= len
    // Right perpendicular
    const nx = -tz
    const nz = tx
    spine.push({
      x: p.x,
      z: p.z,
      tx,
      tz,
      nx,
      nz,
      dist: (i / Math.max(1, spaced.length - 1)) * totalLen
    })
  }
  return spine
}

const toCanvasX = x => (x + PATH_MAP_HALF) * PX_PER_METER
const toCanvasY = z => (z + PATH_MAP_HALF) * PX_PER_METER

const strokeSpine = (ctx, spine, widthMeters, style, lineCap = 'round') => {
  ctx.beginPath()
  ctx.moveTo(toCanvasX(spine[0].x), toCanvasY(spine[0].z))
  for (let i = 1; i < spine.length; i++) {
    ctx.lineTo(toCanvasX(spine[i].x), toCanvasY(spine[i].z))
  }
  ctx.lineWidth = widthMeters * PX_PER_METER
  ctx.lineCap = lineCap
  ctx.lineJoin = 'round'
  ctx.strokeStyle = style
  ctx.stroke()
}

const toMaskX = x => (x + PATH_MAP_HALF) * MASK_PX_PER_METER
const toMaskY = z => (z + PATH_MAP_HALF) * MASK_PX_PER_METER

const strokeMaskSpine = (ctx, spine, widthMeters, style) => {
  ctx.beginPath()
  ctx.moveTo(toMaskX(spine[0].x), toMaskY(spine[0].z))
  for (let i = 1; i < spine.length; i++) {
    ctx.lineTo(toMaskX(spine[i].x), toMaskY(spine[i].z))
  }
  ctx.lineWidth = widthMeters * MASK_PX_PER_METER
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = style
  ctx.stroke()
}

// Opaque RGB style masks:
// Mask A: R = Stone, G = Gravel, B = Concrete
// Mask B: R = Asphalt, G = Planks shaded under-bed (all zero = Dirt)
const paintPathToStyleMasks = (ctxA, ctxB, spine, width, surface) => {
  // Expand slightly beyond the SDF edge so style IDs stay crisp across the entire path border
  const maskWidth = width + 0.56
  strokeMaskSpine(ctxA, spine, maskWidth, '#000000')
  strokeMaskSpine(ctxB, spine, maskWidth, '#000000')
  if (surface === 'Stone') {
    strokeMaskSpine(ctxA, spine, maskWidth, '#ff0000')
  } else if (surface === 'Gravel') {
    strokeMaskSpine(ctxA, spine, maskWidth, '#00ff00')
  } else if (surface === 'Concrete') {
    strokeMaskSpine(ctxA, spine, maskWidth, '#0000ff')
  } else if (surface === 'Asphalt') {
    strokeMaskSpine(ctxB, spine, maskWidth, '#ff0000')
  } else if (surface === 'Planks') {
    strokeMaskSpine(ctxB, spine, maskWidth, '#00ff00')
  }
}

// Paint a smooth, monotonic SDF-like coverage field into pathMap alpha (0 outside -> ~0.5 at edge -> 1 inside)
// Fragment shader in soil.js turns this into razor-sharp curbs, whole-stone borders, or organic dirt edges.
const paintPathToGroundMap = (ctx, spine, width, surface) => {
  const isSharp = surface === 'Concrete' || surface === 'Asphalt'
  if (isSharp) {
    // Tight smooth ramp for razor-sharp SDF edge + analytical curb bevel in soil.js
    strokeSpine(ctx, spine, width + 0.42, 'rgba(255, 255, 255, 0.22)')
    strokeSpine(ctx, spine, width + 0.24, 'rgba(255, 255, 255, 0.32)')
    strokeSpine(ctx, spine, width + 0.08, 'rgba(255, 255, 255, 0.48)')
    strokeSpine(ctx, spine, Math.max(0.4, width - 0.10), '#ffffff')
  } else if (surface === 'Planks') {
    // Soft shaded earth strip under the 3D boardwalk
    strokeSpine(ctx, spine, width + 0.28, 'rgba(255, 255, 255, 0.26)')
    strokeSpine(ctx, spine, width * 0.96, 'rgba(255, 255, 255, 0.68)')
  } else {
    // Wide smooth ramp for height-based stone/pebble/clod edge breakup in soil.js
    strokeSpine(ctx, spine, width + 0.56, 'rgba(255, 255, 255, 0.20)')
    strokeSpine(ctx, spine, width + 0.34, 'rgba(255, 255, 255, 0.30)')
    strokeSpine(ctx, spine, width + 0.14, 'rgba(255, 255, 255, 0.46)')
    strokeSpine(ctx, spine, Math.max(0.4, width - 0.14), '#ffffff')
  }
}

const pushTexturedQuad = (positions, colors, uvs, a, b, c, d, color, ua = 0, ub = 1, va = 0, vb = 1) => {
  positions.push(...a, ...b, ...c, ...b, ...d, ...c)
  for (let i = 0; i < 6; i++) {
    colors.push(color.r, color.g, color.b)
  }
  uvs.push(
    ua, va,
    ub, va,
    ua, vb,
    ub, va,
    ub, vb,
    ua, vb
  )
}

const pushPlankBox = (positions, colors, uvs, tl0, tr0, tl1, tr1, bl0, br0, bl1, br1, topColor, sideColor, flipU, flipV) => {
  const ua = flipU ? 1 : 0
  const ub = flipU ? 0 : 1
  const va = flipV ? 1 : 0
  const vb = flipV ? 0 : 1
  // Top face (+Y)
  pushTexturedQuad(positions, colors, uvs, tl0, tr0, tl1, tr1, topColor, ua, ub, va, vb)
  // Back long side (-t)
  pushTexturedQuad(positions, colors, uvs, bl0, br0, tl0, tr0, sideColor, ua, ub, 0.1, 0.35)
  // Front long side (+t)
  pushTexturedQuad(positions, colors, uvs, br1, bl1, tr1, tl1, sideColor, ua, ub, 0.65, 0.9)
  // Left end (-n)
  pushTexturedQuad(positions, colors, uvs, bl1, bl0, tl1, tl0, sideColor, 0.02, 0.12, va, vb)
  // Right end (+n)
  pushTexturedQuad(positions, colors, uvs, br0, br1, tr0, tr1, sideColor, 0.88, 0.98, va, vb)
}

const sampleGroundY = (x, z, floorAt) => {
  const f0 = floorAt?.(x, z, 0)
  const terrainY = height(x, z)
  if (f0 !== undefined && Math.abs(f0 - terrainY) < 0.35) return Math.max(f0, terrainY)
  return terrainY
}

// Handcrafted 3D boardwalk planks with wood grain UVs, real thickness, and subtle per-plank tilts
const appendRaisedPlanks = (positions, colors, uvs, spine, halfWidth, floorAt, lift = 0.045) => {
  if (spine.length < 2) return

  const railTop = getColor('#7e5438')
  const railSide = getColor('#5d3c27')
  const plankShades = [
    getColor('#c99260'),
    getColor('#b68052'),
    getColor('#d29e6d'),
    getColor('#a87448'),
    getColor('#bf8b5c'),
    getColor('#c6996e')
  ]
  const plankSideShades = plankShades.map(c => c.clone().multiplyScalar(0.72))

  // Two boxed timber stringer rails underneath the planks
  const railHalf = 0.07
  const railHeight = 0.065
  for (const railCenter of [-halfWidth * 0.72, halfWidth * 0.72]) {
    const oL = railCenter - railHalf
    const oR = railCenter + railHalf
    const rings = spine.map(s => {
      const lx = s.x + s.nx * oL
      const lz = s.z + s.nz * oL
      const rx = s.x + s.nx * oR
      const rz = s.z + s.nz * oR
      const topY = Math.max(sampleGroundY(lx, lz, floorAt), sampleGroundY(rx, rz, floorAt)) + lift
      const botY = topY - railHeight
      return {
        tl: [lx, topY, lz],
        tr: [rx, topY, rz],
        bl: [lx, botY, lz],
        br: [rx, botY, rz]
      }
    })
    for (let i = 0; i < rings.length - 1; i++) {
      const r0 = rings[i]
      const r1 = rings[i + 1]
      pushTexturedQuad(positions, colors, uvs, r0.tl, r0.tr, r1.tl, r1.tr, railTop, 0, 1, 0.2, 0.8)
      pushTexturedQuad(positions, colors, uvs, r1.bl, r0.bl, r1.tl, r0.tl, railSide, 0, 1, 0.2, 0.5)
      pushTexturedQuad(positions, colors, uvs, r0.br, r1.br, r0.tr, r1.tr, railSide, 0, 1, 0.5, 0.8)
    }
  }

  // Individual 3D wooden planks with subtle roll/pitch/yaw/height variation
  const totalLen = spine.at(-1).dist
  const pitch = 0.40
  const plankDepth = 0.33
  const plankThick = 0.048
  const count = Math.max(2, Math.floor(totalLen / pitch))

  for (let p = 0; p < count; p++) {
    const targetDist = (p + 0.5) * pitch
    const idx = Math.min(spine.length - 1, Math.floor((targetDist / Math.max(0.01, totalLen)) * (spine.length - 1)))
    const s = spine[idx]

    const h1 = hash2(p * 11.3 + s.x * 2.1, s.z * 3.7 + 1.1)
    const h2 = hash2(p * 5.7 + s.z * 2.9, s.x * 4.3 + 2.7)
    const h3 = hash2(p * 17.1 + s.x * 1.3, s.z * 1.9 + 5.3)
    const h4 = hash2(p * 3.1 + s.z * 5.1, s.x * 2.7 + 8.9)
    const h5 = hash2(p * 7.9 + s.x * 3.3, s.z * 4.1 + 13.1)

    // Subtle organic yaw wiggle in XZ plane
    const yaw = (h3 - 0.5) * 0.055
    const cy = Math.cos(yaw)
    const sy = Math.sin(yaw)
    const nx = s.nx * cy - s.nz * sy
    const nz = s.nx * sy + s.nz * cy
    const tx = s.tx * cy - s.tz * sy
    const tz = s.tx * sy + s.tz * cy

    // Subtle per-plank length & depth variation
    const hwL = halfWidth * (0.97 + (h5 - 0.5) * 0.07)
    const hwR = halfWidth * (0.97 + (h1 - 0.5) * 0.07)
    const hd = plankDepth * (0.5 + (h2 - 0.5) * 0.03)

    const pLx = s.x - nx * hwL
    const pLz = s.z - nz * hwL
    const pRx = s.x + nx * hwR
    const pRz = s.z + nz * hwR

    // Follow ground slope across the plank + subtle handcrafted roll, pitch, and vertical offset
    const yGroundL = sampleGroundY(pLx, pLz, floorAt)
    const yGroundR = sampleGroundY(pRx, pRz, floorAt)
    const yLift = lift + plankThick + (h4 - 0.5) * 0.022
    const rollDelta = (h1 - 0.5) * 0.048 * halfWidth // slight left/right tilt
    const pitchDelta = (h2 - 0.5) * 0.045 * plankDepth // slight forward/backward tilt

    const yL0 = yGroundL + yLift - rollDelta - pitchDelta
    const yR0 = yGroundR + yLift + rollDelta - pitchDelta
    const yL1 = yGroundL + yLift - rollDelta + pitchDelta
    const yR1 = yGroundR + yLift + rollDelta + pitchDelta

    const tl0 = [pLx - tx * hd, yL0, pLz - tz * hd]
    const tr0 = [pRx - tx * hd, yR0, pRz - tz * hd]
    const tl1 = [pLx + tx * hd, yL1, pLz + tz * hd]
    const tr1 = [pRx + tx * hd, yR1, pRz + tz * hd]

    const bl0 = [tl0[0], tl0[1] - plankThick, tl0[2]]
    const br0 = [tr0[0], tr0[1] - plankThick, tr0[2]]
    const bl1 = [tl1[0], tl1[1] - plankThick, tl1[2]]
    const br1 = [tr1[0], tr1[1] - plankThick, tr1[2]]

    const shadeIdx = (p + Math.floor(h5 * plankShades.length)) % plankShades.length
    pushPlankBox(
      positions,
      colors,
      uvs,
      tl0, tr0, tl1, tr1,
      bl0, br0, bl1, br1,
      plankShades[shadeIdx],
      plankSideShades[shadeIdx],
      h3 > 0.5,
      h4 > 0.5
    )
  }
}

const buildRaisedDetailGeometry = (spines, halfWidth, surface, floorAt, lift = 0.045) => {
  if (surface !== 'Planks') return null
  const positions = []
  const colors = []
  const uvs = []
  for (const spine of spines) {
    appendRaisedPlanks(positions, colors, uvs, spine, halfWidth, floorAt, lift)
  }
  if (!positions.length) return null
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geometry.computeVertexNormals()
  addOpenOcclusion(geometry)
  return geometry
}

const appendPreviewPositions = (positions, points, hw, floorAt) => {
  const spine = samplePathSpine(points, 0.55)
  if (spine.length < 2) return
  for (let i = 0; i < spine.length - 1; i++) {
    const a = spine[i]
    const b = spine[i + 1]
    const ax0 = a.x - a.nx * hw
    const az0 = a.z - a.nz * hw
    const ax1 = a.x + a.nx * hw
    const az1 = a.z + a.nz * hw
    const bx0 = b.x - b.nx * hw
    const bz0 = b.z - b.nz * hw
    const bx1 = b.x + b.nx * hw
    const bz1 = b.z + b.nz * hw
    const ay0 = sampleGroundY(ax0, az0, floorAt) + 0.11
    const ay1 = sampleGroundY(ax1, az1, floorAt) + 0.11
    const by0 = sampleGroundY(bx0, bz0, floorAt) + 0.11
    const by1 = sampleGroundY(bx1, bz1, floorAt) + 0.11
    positions.push(
      ax0, ay0, az0, ax1, ay1, az1, bx0, by0, bz0,
      ax1, ay1, az1, bx1, by1, bz1, bx0, by0, bz0
    )
  }
}

export const buildPreviewPathGeometry = (points, widthId, floorAt) => {
  const hw = getPathWidth(widthId) * 0.5
  const positions = []
  appendPreviewPositions(positions, points, hw, floorAt)
  if (!positions.length) return null
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

const buildMultiStrokeHighlightGeometry = (strokes, widthId, floorAt) => {
  const hw = getPathWidth(widthId) * 0.5
  const positions = []
  for (const pts of strokes) {
    appendPreviewPositions(positions, pts, hw, floorAt)
  }
  if (!positions.length) return null
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

const distToSegmentSq = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax
  const dz = bz - az
  const lenSq = dx * dx + dz * dz
  if (lenSq < 1e-6) {
    const ex = px - ax
    const ez = pz - az
    return ex * ex + ez * ez
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq))
  const cx = ax + dx * t
  const cz = az + dz * t
  const ex = px - cx
  const ez = pz - cz
  return ex * ex + ez * ez
}

export const createPaths = game => {
  const root = new T.Group()
  game.scene.add(root)

  const meshes = new Map()
  const highlights = new Map()
  const records = []
  const solids = []

  const previewMesh = new T.Mesh(new T.BufferGeometry(), previewMaterial)
  previewMesh.visible = false
  previewMesh.renderOrder = 42
  game.scene.add(previewMesh)

  const clearMeshes = () => {
    for (const mesh of meshes.values()) {
      mesh.geometry?.dispose()
      root.remove(mesh)
    }
    for (const hl of highlights.values()) {
      hl.geometry?.dispose()
      root.remove(hl)
    }
    meshes.clear()
    highlights.clear()
    records.length = 0
    solids.length = 0
  }

  const rebuild = (pathList = [], floorAt) => {
    clearMeshes()

    if (pathMap.ctx) {
      pathMap.ctx.clearRect(0, 0, PATH_CANVAS_RES, PATH_CANVAS_RES)
    }
    if (styleMask.ctx) {
      styleMask.ctx.fillStyle = '#000000'
      styleMask.ctx.fillRect(0, 0, STYLE_MASK_RES, STYLE_MASK_RES)
    }
    if (styleMaskB.ctx) {
      styleMaskB.ctx.fillStyle = '#000000'
      styleMaskB.ctx.fillRect(0, 0, STYLE_MASK_RES, STYLE_MASK_RES)
    }

    for (const item of pathList) {
      const strokes = getPathStrokes(item)
      if (!strokes.length) continue
      const spines = strokes.map(pts => samplePathSpine(pts, 0.45)).filter(s => s.length >= 2)
      if (!spines.length) continue
      const width = getPathWidth(item.width)
      const halfWidth = width * 0.5
      const spec = getSurfaceSpec(item.surface || 'Dirt')

      // Every path stroke paints its SDF coverage + style masks
      if (pathMap.ctx) {
        for (const spine of spines) {
          paintPathToGroundMap(pathMap.ctx, spine, width, spec.id)
        }
      }
      if (styleMask.ctx && styleMaskB.ctx) {
        for (const spine of spines) {
          paintPathToStyleMasks(styleMask.ctx, styleMaskB.ctx, spine, width, spec.id)
        }
      }

      // Compute quick 2D AABB across all strokes for spline-based picking
      let minX = Infinity
      let maxX = -Infinity
      let minZ = Infinity
      let maxZ = -Infinity
      for (const spine of spines) {
        for (const s of spine) {
          if (s.x < minX) minX = s.x
          if (s.x > maxX) maxX = s.x
          if (s.z < minZ) minZ = s.z
          if (s.z > maxZ) maxZ = s.z
        }
      }
      const pad = halfWidth + 0.22
      records.push({
        id: item.id,
        spines,
        halfWidth,
        minX: minX - pad,
        maxX: maxX + pad,
        minZ: minZ - pad,
        maxZ: maxZ + pad
      })

      // Hybrid styles also build raised 3D detail geometry and walkable solids
      if (spec.mode === 'hybrid') {
        const geometry = buildRaisedDetailGeometry(spines, halfWidth, spec.id, floorAt)
        if (geometry) {
          const mesh = new T.Mesh(geometry, plankMaterial)
          mesh.receiveShadow = true
          mesh.castShadow = false
          mesh.userData.pathId = item.id
          mesh.userData.isPath = true
          root.add(mesh)
          meshes.set(item.id, mesh)
        }

        for (const spine of spines) {
          const stepStride = Math.max(1, Math.floor(spine.length / 24))
          for (let i = 0; i < spine.length; i += stepStride) {
            const s = spine[i]
            const y = sampleGroundY(s.x, s.z, floorAt) + 0.05
            const r = halfWidth + 0.12
            solids.push({
              bottom: y - 0.35,
              top: y,
              touches: (ex, ez) => {
                const dx = ex - s.x
                const dz = ez - s.z
                return dx * dx + dz * dz < r * r
              }
            })
          }
        }
      }

      const hlGeo = buildMultiStrokeHighlightGeometry(strokes, item.width, floorAt)
      if (hlGeo) {
        const hl = new T.Mesh(hlGeo, highlightMaterial)
        hl.visible = false
        hl.renderOrder = 40
        root.add(hl)
        highlights.set(item.id, hl)
      }
    }

    if (pathMap.ctx) {
      pathMap.texture.needsUpdate = true
    }
    if (styleMask.ctx) {
      styleMask.texture.needsUpdate = true
    }
    if (styleMaskB.ctx) {
      styleMaskB.texture.needsUpdate = true
    }
  }

  const setPreview = (points, widthId, floorAt) => {
    if (!points || points.length < 2) {
      previewMesh.visible = false
      return
    }
    const geo = buildPreviewPathGeometry(points, widthId, floorAt)
    if (!geo) {
      previewMesh.visible = false
      return
    }
    previewMesh.geometry?.dispose()
    previewMesh.geometry = geo
    previewMesh.visible = true
  }

  const clearPreview = () => {
    previewMesh.visible = false
  }

  const highlight = selectedPathIds => {
    for (const [id, hl] of highlights) {
      hl.visible = Boolean(selectedPathIds?.has?.(id))
    }
  }

  const pick = ray => {
    if (!root.visible || !records.length) return null

    // First check raised 3D path meshes if present
    const candidates = [...meshes.values()].filter(m => m.visible)
    if (candidates.length) {
      const meshHit = ray.intersectObjects(candidates, false)[0]
      if (meshHit?.object?.userData?.pathId) {
        return meshHit.object.userData.pathId
      }
    }

    // Spline-based ground picking works uniformly for every path style
    const groundHit = game.ground ? ray.intersectObject(game.ground, false)[0] : null
    if (!groundHit) return null
    const px = groundHit.point.x
    const pz = groundHit.point.z

    for (let i = records.length - 1; i >= 0; i--) {
      const rec = records[i]
      if (px < rec.minX || px > rec.maxX || pz < rec.minZ || pz > rec.maxZ) continue
      const maxDistSq = (rec.halfWidth + 0.18) ** 2
      for (const spine of rec.spines) {
        for (let j = 0; j < spine.length - 1; j++) {
          const a = spine[j]
          const b = spine[j + 1]
          if (distToSegmentSq(px, pz, a.x, a.z, b.x, b.z) <= maxDistSq) {
            return rec.id
          }
        }
      }
    }
    return null
  }

  const isDryPoint = (x, z) => land(x, z)

  return {
    root,
    rebuild,
    setPreview,
    clearPreview,
    highlight,
    pick,
    solids,
    isDryPoint
  }
}
