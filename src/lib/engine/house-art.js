import * as T from 'three/webgpu'
import {
  vec3,
  vec4,
  float,
  uniform,
  positionLocal,
  positionWorld,
  normalLocal,
  uv,
  smoothstep,
  step,
  fract,
  floor as tslFloor,
  abs,
  min,
  select,
  mix
} from 'three/tsl'
import {
  ensureLatticeCoords,
  key,
  elevation,
  story,
  getStoreyHeight,
  edgeLength,
  triangulatePolygon,
  pointInPolygon,
  getPolygonBounds,
  polygonAreaSigned
} from './plan.js'
import { height } from './landscape.js'
import { WALL_FINISH_PATTERN_MAP } from './wall-finish-catalog.js'
import { makePatternFace } from './wall-finish-render.js'
import { patchMaterial, addOpenOcclusion } from './lighting/materials.js'

// ---- Shared Node Materials -----------------------------------------------

const material = patchMaterial(
  new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.FrontSide })
)

const wallMaterial = patchMaterial(
  new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.FrontSide })
)
const wallBase = wallMaterial.colorNode
const wallContact = smoothstep(0.025, 0.46, positionLocal.y).mul(0.12).add(0.88)
wallMaterial.colorNode = vec4(wallBase.rgb.mul(wallContact), wallBase.a)

// World-space TSL procedural architectural flooring material:
// Slices planks, parquet, stone pavers, ceramic cafe tiles, brick & concrete
// cleanly across 45° wedges and arbitrary diagonal polygon edges with zero jaggedness!
const floorMaterial = patchMaterial(
  new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.FrontSide })
)
const floorBase = floorMaterial.colorNode
const buildFloorSurfaceFactor = () => {
  const pat = uv().x
  const isTop = step(0.75, normalLocal.y)
  const wx = positionWorld.x
  const wz = positionWorld.z

  // 1: Wood Planks (0.28m board pitch + staggered butt joints)
  const plankRow = tslFloor(wz.div(0.285))
  const plankFracZ = fract(wz.div(0.285))
  const plankJointX = fract(wx.add(plankRow.mul(0.73)).div(1.8))
  const plankSeam = smoothstep(0.0, 0.045, min(plankFracZ, float(1).sub(plankFracZ))).mul(
    smoothstep(0.0, 0.014, min(plankJointX, float(1).sub(plankJointX))).mul(0.35).add(0.65)
  )
  const plankTone = fract(plankRow.mul(0.5))
    .greaterThan(0.25)
    .select(float(0.95), float(1.03))
    .mul(plankSeam.mul(0.16).add(0.84))

  // 2: Stone Pavers (ashlar courses)
  const stoneRow = tslFloor(wz.div(0.5))
  const stoneFZ = fract(wz.div(0.5))
  const stoneFX = fract(wx.add(stoneRow.mul(0.45)).div(0.65))
  const stoneGrout = smoothstep(0.0, 0.04, min(min(stoneFZ, float(1).sub(stoneFZ)), min(stoneFX, float(1).sub(stoneFX))))
  const stoneVar = fract(stoneRow.mul(0.37).add(tslFloor(wx.add(stoneRow.mul(0.45)).div(0.65)).mul(0.61)))
  const stoneTone = mix(float(0.84), mix(float(0.96), float(1.05), stoneVar), stoneGrout)

  // 3: Ceramic / Commercial Tile (0.5m crisp grid)
  const tileFX = fract(wx.div(0.5))
  const tileFZ = fract(wz.div(0.5))
  const tileGrout = smoothstep(0.0, 0.032, min(min(tileFX, float(1).sub(tileFX)), min(tileFZ, float(1).sub(tileFZ))))
  const tileChecker = fract(tslFloor(wx.div(0.5)).add(tslFloor(wz.div(0.5))).mul(0.5))
  const tileTone = mix(
    float(0.83),
    select(tileChecker.greaterThan(0.25), float(0.97), float(1.03)),
    tileGrout
  )

  // 4: Parquet / Herringbone
  const pqU = wx.add(wz).mul(0.7071)
  const pqV = wx.sub(wz).mul(0.7071)
  const pqCell = fract(tslFloor(pqU.div(0.45)).add(tslFloor(pqV.div(0.45))).mul(0.5))
  const pqCoord = select(pqCell.greaterThan(0.25), fract(pqU.div(0.15)), fract(pqV.div(0.15)))
  const pqSeam = smoothstep(0.0, 0.06, min(pqCoord, float(1).sub(pqCoord)))
  const pqTone = mix(float(0.86), select(pqCell.greaterThan(0.25), float(0.96), float(1.04)), pqSeam)

  // 5: Brick Patio (running bond 0.25m x 0.125m)
  const brickRow = tslFloor(wz.div(0.16))
  const brickFZ = fract(wz.div(0.16))
  const brickFX = fract(wx.add(brickRow.mul(0.17)).div(0.34))
  const brickGrout = smoothstep(0.0, 0.07, min(min(brickFZ, float(1).sub(brickFZ)), min(brickFX, float(1).sub(brickFX))))
  const brickTone = mix(float(0.81), float(1.03), brickGrout)

  // 6: Brushed Concrete (large 2.0m expansion joints)
  const concFX = fract(wx.div(2.0))
  const concFZ = fract(wz.div(2.0))
  const concSeam = smoothstep(0.0, 0.012, min(min(concFX, float(1).sub(concFX)), min(concFZ, float(1).sub(concFZ))))
  const concTone = mix(float(0.88), float(1.01), concSeam)

  const byCode = select(
    pat.lessThan(0.5),
    float(1),
    select(
      pat.lessThan(1.5),
      plankTone,
      select(
        pat.lessThan(2.5),
        stoneTone,
        select(
          pat.lessThan(3.5),
          tileTone,
          select(pat.lessThan(4.5), pqTone, select(pat.lessThan(5.5), brickTone, concTone))
        )
      )
    )
  )
  return mix(float(1), byCode, isTop)
}
floorMaterial.colorNode = vec4(floorBase.rgb.mul(buildFloorSurfaceFactor()), floorBase.a)

const createGlassMaterial = (opacity = 0.26) => {
  const mat = new T.MeshPhysicalNodeMaterial({
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.06,
    transparent: true,
    opacity,
    depthWrite: false,
    side: T.DoubleSide
  })
  const glow = uniform(0)
  mat.emissiveNode = vec3(1, 0.73, 0.4).mul(glow)
  return { material: mat, glow }
}

// ---- Palettes & Architectural Catalog ------------------------------------

export const WALL_FINISH_MAP = {
  Plaster: '#e9d9b3',
  Linen: '#fff0ce',
  Sage: '#96c4a1',
  Stripe: '#eec6bb',
  Check: '#dce5d8',
  Wainscot: '#e8dec8',
  Panel: '#8baac4',
  Cedar: '#8f5d42',
  Brick: '#c96f53',
  Stone: '#a3a7a2',
  Tile: '#d7e2e0',
  Concrete: '#b8b7b0',
  Tin: '#718888'
}

export const FLOOR_FINISH_MAP = {
  Oak: { color: '#dca873', rim: '#7c553e', pattern: 1 },
  Cedar: { color: '#bd8154', rim: '#6e4531', pattern: 1 },
  Parquet: { color: '#cfa06d', rim: '#785038', pattern: 4 },
  Stone: { color: '#a7aba6', rim: '#7b807c', pattern: 2 },
  Clay: { color: '#c28d75', rim: '#875c49', pattern: 3 },
  Tile: { color: '#dfd9ce', rim: '#969188', pattern: 3 },
  Brick: { color: '#b9654b', rim: '#753f2f', pattern: 5 },
  Concrete: { color: '#bebcb4', rim: '#87857e', pattern: 6 }
}

export const WALL_FINISHES = Object.keys(WALL_FINISH_MAP)
export const FLOOR_FINISHES = Object.keys(FLOOR_FINISH_MAP)
export const ROOF_STYLES = ['Gable', 'Flat', 'Parapet', 'Shed', 'Glass', 'Skylight']
export const SUPPORT_TYPES = ['Slab', 'Stilts', 'Columns', 'Open']
export const RAILING_STYLES = ['Wood', 'White', 'Iron', 'Glass', 'Stone']
export const STAIR_STYLES = ['Oak', 'Concrete', 'Steel', 'Stone']

export const BUILDING_TINTS = [
  { label: 'Natural', color: null },
  { label: 'Cream', color: '#f5ead6' },
  { label: 'Sand', color: '#dfd0b3' },
  { label: 'Blush', color: '#e8bfc3' },
  { label: 'Terracotta', color: '#c46f55' },
  { label: 'Sage', color: '#8ab496' },
  { label: 'Sky', color: '#8baac4' },
  { label: 'Slate', color: '#5b6c75' },
  { label: 'Charcoal', color: '#39464a' }
]

export const OPENING_CATALOG = [
  { id: 'Oak', label: 'Oak door', kind: 'door', style: 'Oak', minLen: 1.35, maxBays: 1 },
  { id: 'GlassDoor', label: 'Commercial glass door', kind: 'door', style: 'Glass door', minLen: 1.35, maxBays: 1 },
  { id: 'Double', label: 'Double entry door', kind: 'door', style: 'Double', minLen: 2.6, maxBays: 2 },
  { id: 'Arch', label: 'Open archway', kind: 'arch', style: 'Arch', minLen: 1.35, maxBays: 2 },
  { id: 'Storefront', label: 'Storefront glass', kind: 'storefront', style: 'Storefront', minLen: 1.35, maxBays: 4 },
  { id: 'Picture', label: 'Picture window', kind: 'window', style: 'Picture', minLen: 0.95, maxBays: 2 },
  { id: 'Divided', label: 'Divided window', kind: 'window', style: 'Divided', minLen: 0.95, maxBays: 2 },
  { id: 'FullGlass', label: 'Full-height window', kind: 'window', style: 'Full glass', minLen: 0.95, maxBays: 2 },
  { id: 'High', label: 'Clerestory high window', kind: 'window', style: 'High', minLen: 0.95, maxBays: 2 },
  { id: 'Shutter', label: 'Rolling shutter bay', kind: 'garage', style: 'Roll', minLen: 2.6, maxBays: 4 }
]

const cube = new T.BoxGeometry(1, 1, 1).toNonIndexed().attributes.position
const corners = Array.from({ length: cube.count }, (_, index) => index)
const count = n => Array.from({ length: Math.max(0, Math.floor(n)) }).keys()
const trim = '#fff1d1'
const charcoal = '#334d50'

const colors = new Map()
const getColor = shade => {
  const keyShade = shade || trim
  const cached = colors.get(keyShade)
  if (cached) return cached
  const color = new T.Color(keyShade)
  colors.set(keyShade, color)
  return color
}

export const getWallColor = style => WALL_FINISH_MAP[style] ?? trim

// ---- Geometry Batcher (Boxes + Arbitrary Triangles/Quads) ----------------

const batch = (batchMaterial = material, withUv = false) => {
  const positions = []
  const shades = []
  const uvs = withUv ? [] : null

  const pushTri = (ax, ay, az, bx, by, bz, cx, cy, cz, shade, pat = 0) => {
    const color = getColor(shade)
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz)
    shades.push(color.r, color.g, color.b, color.r, color.g, color.b, color.r, color.g, color.b)
    if (uvs) uvs.push(pat, 0, pat, 0, pat, 0)
  }

  const quad = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, shade, pat = 0) => {
    pushTri(ax, ay, az, bx, by, bz, cx, cy, cz, shade, pat)
    pushTri(ax, ay, az, cx, cy, cz, dx, dy, dz, shade, pat)
  }

  const box = (x, y, z, w, h, d, shade, roll = 0, pat = 0) => {
    const color = getColor(shade)
    const cos = Math.cos(roll)
    const sin = Math.sin(roll)
    for (const index of corners) {
      const a = cube.getX(index) * w
      const b = cube.getY(index) * h
      positions.push(x + a * cos - b * sin, y + a * sin + b * cos, z + cube.getZ(index) * d)
      shades.push(color.r, color.g, color.b)
      if (uvs) uvs.push(pat, 0)
    }
  }

  const finish = () => {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
    if (uvs) geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    geometry.computeVertexNormals()
    const needsOcclusion =
      batchMaterial === material || batchMaterial === wallMaterial || batchMaterial === floorMaterial
    if (needsOcclusion) addOpenOcclusion(geometry)
    const mesh = new T.Mesh(geometry, batchMaterial)
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }

  return { box, pushTri, quad, finish }
}

// ---- Wall Face Cladding & Trim -------------------------------------------

const shiftShade = (hex, dl) =>
  '#' + getColor(hex).clone().offsetHSL(0, 0, dl).getHexString()

const decorateFace = (box, style, sign, x, y, w, h, tint = null, isInterior = false) => {
  if (w <= 0.02 || h <= 0.02) return
  const z = sign * 0.105
  const face = sign * 0.128
  const baseColor = tint || WALL_FINISH_MAP[style] || trim
  box(x, y, z, w, h, 0.016, baseColor)
  const left = x - w / 2
  const base = y - h / 2

  if (style === 'Cedar') {
    const rows = Math.max(1, Math.ceil(h / 0.23))
    const pitch = h / rows
    const c1 = tint ? shiftShade(tint, 0.04) : '#bd8154'
    const c2 = tint ? shiftShade(tint, 0.1) : '#d09262'
    for (const row of count(rows)) {
      box(x, base + (row + 0.5) * pitch, face, w, Math.max(0.03, pitch - 0.014), 0.045, row % 3 ? c1 : c2)
    }
  } else if (style === 'Brick' || style === 'Stone') {
    const isStone = style === 'Stone'
    const rowPitch = isStone ? 0.34 : 0.235
    const colPitch = isStone ? 0.68 : 0.52
    const rows = Math.max(1, Math.ceil(h / rowPitch))
    const c1 = tint
      ? shiftShade(tint, -0.05)
      : isStone
        ? '#929792'
        : '#b65e46'
    const c2 = tint
      ? shiftShade(tint, 0.04)
      : isStone
        ? '#b0b5b0'
        : '#ce7753'
    for (const row of count(rows)) {
      const offset = row % 2 ? -colPitch * 0.5 : 0
      for (const col of count(Math.ceil(w / colPitch) + 1)) {
        const start = offset + col * colPitch
        const a = Math.max(0, start)
        const b = Math.min(w, start + colPitch - 0.022)
        if (b <= a + 0.01) continue
        const shade = (row + col) % 3 ? c1 : c2
        box(
          left + (a + b) / 2,
          base + ((row + 0.5) * h) / rows,
          face,
          b - a,
          Math.max(0.03, h / rows - 0.018),
          0.042,
          shade
        )
      }
    }
  } else if (style === 'Tile') {
    const pitch = 0.36
    const rows = Math.max(1, Math.ceil(h / pitch))
    const cols = Math.max(1, Math.ceil(w / pitch))
    const c1 = tint ? shiftShade(tint, 0.02) : '#dfeae8'
    const c2 = tint ? shiftShade(tint, -0.03) : '#cfe0dd'
    const rh = h / rows
    const cw = w / cols
    for (const r of count(rows)) {
      for (const c of count(cols)) {
        box(
          left + (c + 0.5) * cw,
          base + (r + 0.5) * rh,
          face,
          Math.max(0.04, cw - 0.018),
          Math.max(0.04, rh - 0.018),
          0.028,
          (r + c) % 2 ? c1 : c2
        )
      }
    }
  } else if (style === 'Tin') {
    const ribs = Math.max(1, Math.ceil(w / 0.16))
    const c1 = tint ? shiftShade(tint, 0.06) : '#a8bfc0'
    const c2 = tint ? shiftShade(tint, 0.14) : '#c2d3cb'
    for (const rib of count(ribs)) {
      const center = left + ((rib + 0.5) * w) / ribs
      box(center, y, face, 0.08, h, 0.048, c1)
      box(center, y, sign * 0.155, 0.042, h, 0.022, c2)
    }
  } else if (style === 'Stripe' || style === 'Panel') {
    const stripe = style === 'Stripe'
    const spacing = stripe ? 0.19 : 0.48
    const shade = tint
      ? shiftShade(tint, stripe ? 0.12 : -0.12)
      : stripe
        ? '#fff0de'
        : '#557990'
    const barW = stripe ? 0.068 : 0.026
    const repeats = Math.max(1, Math.ceil(w / spacing))
    for (const st of count(repeats)) {
      box(left + ((st + 0.5) * w) / repeats, y, face, barW, h, 0.024, shade)
    }
  } else if (style === 'Check') {
    const pitch = 0.27
    const ribbon = tint ? shiftShade(tint, 0.11) : '#f2f6ee'
    const cols = Math.max(1, Math.ceil(w / pitch))
    const rows = Math.max(1, Math.ceil(h / pitch))
    for (const c of count(cols)) {
      box(left + ((c + 0.5) * w) / cols, y, face, 0.034, h, 0.02, ribbon)
    }
    for (const r of count(rows)) {
      box(x, base + ((r + 0.5) * h) / rows, face, w, 0.034, 0.022, ribbon)
    }
  } else if (style === 'Wainscot') {
    const chairY = 0.98
    if (base < chairY) {
      const dadoTop = Math.min(base + h, chairY)
      const dadoH = dadoTop - base
      if (dadoH > 0.04) {
        const dadoY = base + dadoH * 0.5
        box(x, dadoY, face, w, dadoH, 0.028, '#f6eedc')
        if (dadoH > 0.34 && w > 0.34) {
          const bays = Math.max(1, Math.round(w / 0.62))
          const bayW = w / bays
          for (const b of count(bays)) {
            const bx = left + (b + 0.5) * bayW
            const innerW = Math.max(0.1, bayW - 0.14)
            const innerH = Math.max(0.1, dadoH - 0.24)
            box(bx, dadoY + 0.02, sign * 0.138, innerW, innerH, 0.018, '#e7dcc6')
          }
        }
      }
    }
    if (base <= chairY && base + h >= chairY - 0.03) {
      box(x, Math.min(base + h - 0.03, chairY), sign * 0.142, w, 0.064, 0.05, trim)
    }
  } else if (style === 'Concrete') {
    const seams = Math.max(1, Math.floor(w / 1.0))
    const seamColor = tint ? shiftShade(tint, -0.08) : '#9d9c95'
    for (let s = 1; s < seams; s++) {
      box(left + (s * w) / seams, y, face, 0.022, h, 0.02, seamColor)
    }
  }

  // Crisp baseboard / plinth moulding along floor line
  if (base < 0.01 && h > 0.35) {
    const skirtColor = isInterior ? trim : style === 'Concrete' ? '#9e9d96' : trim
    box(x, 0.075, sign * 0.142, w, 0.15, 0.055, skirtColor)
  }
}

export const wallInfo = (rawEdge, plan, storeys = null) => {
  const edge = ensureLatticeCoords(rawEdge)
  const k = key(edge)
  const sides = plan?.wallSides?.get(k)
  const roomA = sides?.roomA ?? null
  const roomB = sides?.roomB ?? null
  const front = Boolean(roomA)
  const back = Boolean(roomB)
  const outside = front && !back ? -1 : 1

  const du = edge.u2 - edge.u1
  const dw = edge.w2 - edge.w1
  const length = Math.hypot(du, dw) || 2
  const axis = -Math.atan2(dw, du)
  const x = (edge.u1 + edge.u2) * 0.5
  const z = (edge.w1 + edge.w2) * 0.5
  const y = elevation(edge, storeys)
  const storeyHeight = getStoreyHeight(edge.f || 0, storeys)

  // Outward unit normal in XZ (pointing toward exterior, or +faceA when freestanding)
  const nxA = -dw / length
  const nzA = du / length
  const outwardX = nxA * outside
  const outwardZ = nzA * outside

  return {
    x,
    y,
    z,
    u1: edge.u1,
    w1: edge.w1,
    u2: edge.u2,
    w2: edge.w2,
    length,
    axis,
    outside,
    front,
    back,
    roomA,
    roomB,
    nxA,
    nzA,
    outwardX,
    outwardZ,
    storeyHeight,
    owner: plan?.owners?.get(edge) ?? -1
  }
}

export const resolveWallFaces = (edge, info) => {
  const hasRoomA = Boolean(info.roomA)
  const hasRoomB = Boolean(info.roomB)
  const styleA = edge.faceA || (hasRoomA ? edge.inner || 'Linen' : edge.outer || 'Plaster')
  const tintA =
    edge.colorA !== undefined
      ? edge.colorA
      : hasRoomA
        ? edge.innerColor ?? null
        : edge.outerColor ?? null
  const styleB =
    edge.faceB ||
    (hasRoomB ? edge.inner || 'Linen' : !hasRoomA && edge.inner && !edge.outer ? edge.inner : edge.outer || 'Plaster')
  const tintB =
    edge.colorB !== undefined
      ? edge.colorB
      : hasRoomB
        ? edge.innerColor ?? null
        : edge.outerColor ?? null
  return { styleA, tintA, styleB, tintB, hasRoomA, hasRoomB }
}

// `cuts` are rectangular holes ({ u0, u1, y0, y1 }, wall-local metres) left by placed
// door / window items. They only apply to plain full-height walls.
export const makeWall = (edge, info, cornerCaps = { start: false, end: false }, cuts = []) => {
  const art = batch(wallMaterial)
  const len = info.length
  const storeyH = info.storeyHeight
  const kind = edge.kind || (edge.wallHeight === 'Half' ? 'half' : 'full')
  const port = kind === 'full' ? edge.port : null

  const isGlassOpening = port?.kind === 'window' || port?.kind === 'storefront'
  const pane = isGlassOpening ? createGlassMaterial(port?.kind === 'storefront' ? 0.28 : 0.25) : null
  const glassArt = pane ? batch(pane.material) : null
  const box = art.box

  const { styleA, tintA, styleB, tintB, hasRoomA, hasRoomB } = resolveWallFaces(edge, info)

  const patternA = WALL_FINISH_PATTERN_MAP.get(styleA)
  const patternB = WALL_FINISH_PATTERN_MAP.get(styleB)
  const finishPanels = []
  const stubPanels = []
  // Project each edge's midpoint onto its own wall direction. Collinear
  // segments share the exact UV origin, including the header and sill.
  const runOffset = info.x * Math.cos(info.axis) - info.z * Math.sin(info.axis)
  const panel = (x, y, w, h, targetBox = art.box) => {
    if (w <= 0.01 || h <= 0.01) return
    targetBox(x, y, 0, w, h, 0.2, trim)
    if (patternA || patternB) {
      const panels = targetBox === art.box ? finishPanels : stubPanels
      panels.push({ x, y, width: w, height: h })
    }
    decorateFace(targetBox, styleA, 1, x, y, w, h, tintA, hasRoomA)
    decorateFace(targetBox, styleB, -1, x, y, w, h, tintB, hasRoomB)
  }

  const wallTop =
    kind === 'curb'
      ? 0.46
      : kind === 'half'
        ? 1.15
        : storeyH

  if (!port && cuts.length && kind === 'full') {
    let cursor = -len / 2
    for (const cut of cuts) {
      panel((cursor + cut.u0) / 2, wallTop / 2, cut.u0 - cursor, wallTop)
      const mid = (cut.u0 + cut.u1) / 2
      const width = cut.u1 - cut.u0
      panel(mid, cut.y0 / 2, width, cut.y0)
      panel(mid, (cut.y1 + wallTop) / 2, width, wallTop - cut.y1)
      cursor = cut.u1
    }
    panel((cursor + len / 2) / 2, wallTop / 2, len / 2 - cursor, wallTop)
  } else if (!port) {
    panel(0, wallTop / 2, len, wallTop)
  } else {
    const isStorefront = port.kind === 'storefront'
    const isWindow = port.kind === 'window' || isStorefront
    const isArch = port.kind === 'arch'
    const isDoor = !isWindow && !isArch
    const full = isStorefront || port.style === 'Full glass'
    const high = port.style === 'High'
    const sill = high ? Math.min(storeyH - 0.85, 1.95) : 0.83
    const bottom = full ? 0.08 : sill
    const top = isStorefront
      ? Math.max(2.75, storeyH - 0.28)
      : full
        ? Math.max(2.75, storeyH - 0.2)
        : Math.min(storeyH - 0.35, 2.75)
    const first = port.index === 0
    const last = port.index === (port.n || 1) - 1
    const lintel = isDoor || isArch ? Math.min(storeyH - 0.35, 2.72) : top

    // Upper header above lintel
    if (storeyH - lintel > 0.04) {
      panel(0, (storeyH + lintel) / 2, len, storeyH - lintel)
    }

    if (isWindow) {
      if (bottom > 0.04) panel(0, bottom / 2, len, bottom)
      const middle = (top + bottom) / 2
      const frameColor = isStorefront ? charcoal : trim
      glassArt.box(0, middle, 0, Math.max(0.2, len - 0.06), top - bottom, 0.045, isStorefront ? '#9cdbe3' : '#82cbd3')
      box(0, top - 0.1, 0.03, Math.max(0.2, len - 0.04), 0.09, 0.08, '#b0e6e5')
      box(0, bottom, 0, len, 0.1, 0.35, frameColor)
      if (isStorefront) {
        // Commercial dark architectural mullions
        const mullions = Math.max(1, Math.round(len / 1.0))
        for (let m = 1; m < mullions; m++) {
          const mx = -len / 2 + (m * len) / mullions
          box(mx, middle, 0, 0.065, top - bottom, 0.18, charcoal)
        }
        // Transom bar near top for authentic storefront look
        if (top - bottom > 1.8) {
          box(0, top - 0.55, 0, len, 0.06, 0.18, charcoal)
        }
      } else if (port.style === 'Divided') {
        box(0, middle, 0, len, 0.065, 0.14, trim)
        const panes = Math.max(2, Math.round(len / 0.68))
        for (let p = 1; p < panes; p++) {
          box(-len / 2 + (p * len) / panes, middle, 0, 0.058, top - bottom, 0.14, trim)
        }
      }
    }

    const jambColor = isStorefront ? charcoal : trim
    if (first) box(-len / 2 + 0.08, lintel / 2, 0, 0.16, lintel, 0.33, jambColor)
    if (last) box(len / 2 - 0.08, lintel / 2, 0, 0.16, lintel, 0.33, jambColor)
    box(0, lintel, 0, len, 0.13, 0.36, jambColor)

    // Subtle arched corbels inside open Archway
    if (isArch) {
      if (first) box(-len / 2 + 0.24, lintel - 0.14, 0, 0.22, 0.22, 0.28, trim, Math.PI / 4)
      if (last) box(len / 2 - 0.24, lintel - 0.14, 0, 0.22, 0.22, 0.28, trim, Math.PI / 4)
    }
  }

  // Top cap rail — slightly wider on Half walls (counter/bar top) and Curbs (coping stone)
  const capDepth = kind === 'half' ? 0.36 : kind === 'curb' ? 0.33 : 0.32
  const capColor = kind === 'curb' ? '#d8d2c5' : trim
  const cap = target => target(0, wallTop - 0.04, 0, len + 0.02, 0.12, capDepth, capColor)
  cap(box)

  // Mitered corner post filler so diagonal wall joints never show an exterior V-gap
  const postShade = tintA || WALL_FINISH_MAP[styleA] || trim
  if (cornerCaps.start) box(-len / 2, wallTop / 2, 0, 0.24, wallTop - 0.02, 0.24, postShade)
  if (cornerCaps.end) box(len / 2, wallTop / 2, 0, 0.24, wallTop - 0.02, 0.24, postShade)

  const mesh = art.finish()
  mesh.position.set(info.x, info.y, info.z)
  mesh.rotation.y = info.axis
  mesh.userData.id = key(edge)
  mesh.userData.softCorners = true

  const glass = glassArt?.finish() ?? null
  if (glass) glass.castShadow = false

  const makeStub = () => {
    const low = batch(wallMaterial)
    if (isGlassOpening) {
      panel(0, storeyH * 0.5, len, storeyH, low.box)
      cap(low.box)
      return low.finish().geometry
    }
    low.box(0, 0.2, 0, len, 0.4, 0.24, trim)
    if (patternA || patternB) stubPanels.push({ x: 0, y: 0.2, width: len, height: 0.4 })
    if (port.index === 0) low.box(-len / 2 + 0.08, storeyH / 2, 0, 0.16, storeyH, 0.33, trim)
    if (port.index === (port.n || 1) - 1) low.box(len / 2 - 0.08, storeyH / 2, 0, 0.16, storeyH, 0.33, trim)
    return low.finish().geometry
  }
  const stub = port ? makeStub() : null

  const patternMeshes = (panels, z) => [
    patternA && makePatternFace(patternA, tintA, 1, panels, runOffset, z),
    patternB && makePatternFace(patternB, tintB, -1, panels, runOffset, z)
  ].filter(Boolean)
  return {
    mesh, glass, stub, wallTop, glow: pane?.glow ?? null,
    finishes: patternMeshes(finishPanels),
    stubFinishes: patternMeshes(stubPanels, isGlassOpening ? 0.114 : 0.121)
  }
}

export const makeDoor = (port, runInfo) => {
  const art = batch()
  const fullWidth = Math.max(0.7, runInfo.totalLength - 0.32)
  const isPair = port.style === 'Double'
  const isGlassDoor = port.style === 'Glass door'
  const width = isPair ? fullWidth / 2 : fullWidth
  const garage = port.kind === 'garage'
  const doorH = Math.min(runInfo.storeyHeight - 0.42, 2.64)
  const frameColor = port.style === 'Oak' ? '#975a37' : charcoal

  if (garage) {
    art.box(0, doorH * 0.5, 0, width, doorH, 0.105, charcoal)
    const slats = 8
    for (const row of count(slats)) {
      art.box(0, 0.17 + (row * doorH) / slats, 0, width, doorH / slats - 0.03, 0.14, '#73928c')
    }
    const lights = Math.max(2, Math.round(fullWidth))
    for (const col of count(lights)) {
      art.box(
        -width / 2 + (width * (col + 0.5)) / lights,
        doorH * 0.8,
        0,
        Math.max(0.35, width / lights - 0.24),
        0.21,
        0.17,
        '#b6e6e2'
      )
    }
  } else if (isGlassDoor) {
    // Commercial storefront glass door with slim dark stile & push bar
    const stile = 0.11
    art.box(-width / 2 + stile / 2, doorH * 0.5, 0, stile, doorH, 0.1, charcoal)
    art.box(width / 2 - stile / 2, doorH * 0.5, 0, stile, doorH, 0.1, charcoal)
    art.box(0, doorH - 0.07, 0, width, 0.14, 0.1, charcoal)
    art.box(0, 0.11, 0, width, 0.22, 0.1, charcoal)
    art.box(0, doorH * 0.52, 0, Math.max(0.2, width - stile * 2), doorH - 0.34, 0.04, '#9ad9e0')
    for (const side of [-1, 1]) {
      // Horizontal commercial push bar / pull handle
      art.box(0.04, 1.08, side * 0.09, Math.max(0.25, width * 0.62), 0.045, 0.07, '#d8dde0')
    }
  } else {
    art.box(0, doorH * 0.5, 0, width, doorH, 0.105, frameColor)
    for (const side of [-1, 1]) {
      art.box(0, doorH * 0.71, side * 0.065, Math.max(0.2, width - 0.3), doorH * 0.38, 0.045, '#90c8cd')
      art.box(0, doorH * 0.28, side * 0.065, Math.max(0.2, width - 0.3), doorH * 0.3, 0.05, '#bc8653')
      art.box(width / 2 - 0.14, 1.14, side * 0.105, 0.09, 0.25, 0.1, '#ffcf68')
    }
  }

  const mesh = art.finish()
  mesh.position.set(runInfo.centerX, runInfo.y, runInfo.centerZ)
  mesh.rotation.y = runInfo.axis
  return mesh
}

// ---- Unified Polygon / Square / Quarter-Tile / Wedge Floor Slabs ---------

const pointInsideCutout = (px, pz, cutouts) => {
  for (const cut of cutouts) {
    const dx = px - cut.cx
    const dz = pz - cut.cz
    const lx = dx * cut.cos + dz * cut.sin
    const lz = -dx * cut.sin + dz * cut.cos
    if (Math.abs(lx) < cut.halfW && Math.abs(lz) < cut.halfL) return true
  }
  return false
}

export const makeFloorSlab = (slab, storeys = null, stairCutouts = []) => {
  const poly = slab.poly
  if (!poly || poly.length < 3) return null
  const f = Number(slab.f) || 0
  const y = elevation(slab, storeys)
  const bounds = getPolygonBounds(poly)
  const centerX = (bounds.minU + bounds.maxU) * 0.5
  const centerZ = (bounds.minW + bounds.maxW) * 0.5

  const finishCfg = FLOOR_FINISH_MAP[slab.finish] ?? FLOOR_FINISH_MAP.Oak
  const topColor = slab.color || finishCfg.color
  const rimColor = slab.color ? shiftShade(slab.color, -0.18) : finishCfg.rim
  const ceilingColor = '#f4ebd9'
  const pat = finishCfg.pattern

  const art = batch(floorMaterial, true)
  const slabThickness = 0.19
  const relevantCutouts = stairCutouts.filter(c => c.targetFloor === f)

  // Subdivide polygon triangles if a stairwell cutout overlaps this upper-floor slab
  let rawTris = triangulatePolygon(poly)
  if (relevantCutouts.length) {
    const overlapsAny = relevantCutouts.some(
      cut =>
        cut.cx + cut.radius >= bounds.minU &&
        cut.cx - cut.radius <= bounds.maxU &&
        cut.cz + cut.radius >= bounds.minW &&
        cut.cz - cut.radius <= bounds.maxW
    )
    if (overlapsAny) {
      // Subdivide triangles twice (down to ~0.5m) and cull triangles inside stairwell headroom
      let divided = rawTris
      for (let pass = 0; pass < 2; pass++) {
        const next = []
        for (const [a, b, c] of divided) {
          const ab = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5]
          const bc = [(b[0] + c[0]) * 0.5, (b[1] + c[1]) * 0.5]
          const ca = [(c[0] + a[0]) * 0.5, (c[1] + a[1]) * 0.5]
          const maxEdge = Math.max(
            Math.hypot(b[0] - a[0], b[1] - a[1]),
            Math.hypot(c[0] - b[0], c[1] - b[1]),
            Math.hypot(a[0] - c[0], a[1] - c[1])
          )
          if (maxEdge > 0.75) {
            next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca])
          } else {
            next.push([a, b, c])
          }
        }
        divided = next
      }
      rawTris = divided.filter(([a, b, c]) => {
        const cx = (a[0] + b[0] + c[0]) / 3
        const cz = (a[1] + b[1] + c[1]) / 3
        return !pointInsideCutout(cx, cz, relevantCutouts)
      })
    }
  }

  // Note: in Three.js Y-up, a clockwise polygon in (+X East, +Z South) needs (a, c, b) winding for +Y upward normal!
  for (const [a, b, c] of rawTris) {
    const ax = a[0] - centerX
    const az = a[1] - centerZ
    const bx = b[0] - centerX
    const bz = b[1] - centerZ
    const cx = c[0] - centerX
    const cz = c[1] - centerZ
    // Top walkable surface at local y = 0
    art.pushTri(ax, 0, az, cx, 0, cz, bx, 0, bz, topColor, pat)
    // Clean finished ceiling underside at local y = -slabThickness
    art.pushTri(ax, -slabThickness, az, bx, -slabThickness, bz, cx, -slabThickness, cz, f > 0 ? ceilingColor : rimColor, 0)
  }

  // Crisp perimeter fascia / structural rim beam along every edge (straight OR diagonal!)
  const n = poly.length
  for (let i = 0; i < n; i++) {
    const [u1, w1] = poly[i]
    const [u2, w2] = poly[(i + 1) % n]
    const ax = u1 - centerX
    const az = w1 - centerZ
    const bx = u2 - centerX
    const bz = w2 - centerZ
    // For clockwise poly in (+X, +Z), outward face normal is (-dw, 0, du) => quad (a_top, b_top, b_bot, a_bot)
    art.quad(ax, 0, az, bx, 0, bz, bx, -slabThickness, bz, ax, -slabThickness, az, rimColor, 0)
  }

  // Ground-floor foundations / stilts / columns beneath elevated slabs
  const support = slab.support || 'Slab'
  if (f === 0 && support !== 'Open') {
    if (support === 'Slab') {
      // Extrude masonry/concrete foundation skirt cleanly along exact polygon perimeter down to terrain!
      const foundationColor = '#b4afa1'
      for (let i = 0; i < n; i++) {
        const [u1, w1] = poly[i]
        const [u2, w2] = poly[(i + 1) % n]
        const d1 = Math.max(0.18, y - height(u1, w1) + 0.25)
        const d2 = Math.max(0.18, y - height(u2, w2) + 0.25)
        if (d1 <= slabThickness + 0.02 && d2 <= slabThickness + 0.02) continue
        const ax = u1 - centerX
        const az = w1 - centerZ
        const bx = u2 - centerX
        const bz = w2 - centerZ
        art.quad(ax, -slabThickness, az, bx, -slabThickness, bz, bx, -d2, bz, ax, -d1, az, foundationColor, 0)
      }
    } else {
      // Stilts or Columns placed cleanly inset from polygon corners & 2m grid intervals
      const isStilts = support === 'Stilts'
      const postSize = isStilts ? 0.18 : 0.34
      const postColor = isStilts ? '#7c513c' : trim
      const placedPosts = []
      const tryAddPost = (pu, pw) => {
        if (!pointInPolygon(pu, pw, poly, -0.05)) return
        if (placedPosts.some(([qu, qw]) => Math.hypot(pu - qu, pw - qw) < 1.35)) return
        const groundY = height(pu, pw)
        const depth = y - slabThickness - groundY + 0.2
        if (depth <= 0.12) return
        placedPosts.push([pu, pw])
        art.box(pu - centerX, -slabThickness - depth * 0.5, pw - centerZ, postSize, depth, postSize, postColor, 0, 0)
      }
      // Inset each polygon vertex slightly toward centroid
      for (let i = 0; i < n; i++) {
        const prev = poly[(i - 1 + n) % n]
        const curr = poly[i]
        const next = poly[(i + 1) % n]
        const bisX = prev[0] - curr[0] + (next[0] - curr[0])
        const bisZ = prev[1] - curr[1] + (next[1] - curr[1])
        const bLen = Math.hypot(bisX, bisZ) || 1
        tryAddPost(curr[0] + (bisX / bLen) * 0.22, curr[1] + (bisZ / bLen) * 0.22)
      }
      for (let gu = Math.ceil(bounds.minU) + 0.2; gu <= bounds.maxU - 0.2; gu += 2) {
        for (let gw = Math.ceil(bounds.minW) + 0.2; gw <= bounds.maxW - 0.2; gw += 2) {
          tryAddPost(gu, gw)
        }
      }
    }
  }

  // Porch posts when `slab.covered` is enabled
  if (slab.covered) {
    const storeyH = getStoreyHeight(f, storeys)
    const placedPorch = []
    for (const [pu, pw] of poly) {
      if (placedPorch.some(([qu, qw]) => Math.hypot(pu - qu, pw - qw) < 0.8)) continue
      placedPorch.push([pu, pw])
      const dx = Math.sign(centerX - pu) * 0.12
      const dz = Math.sign(centerZ - pw) * 0.12
      art.box(pu - centerX + dx, storeyH * 0.5, pw - centerZ + dz, 0.15, storeyH, 0.15, trim, 0, 0)
    }
  }

  const mesh = art.finish()
  mesh.position.set(centerX, y, centerZ)
  mesh.userData.softCorners = true
  return mesh
}

// ---- Freeform Stairs (Indoor, Outdoor, Grass, Deck-to-Ground) ------------

const stairPalettes = {
  Oak: { body: '#996443', tread: '#e2ac70', rail: '#7c513c' },
  Concrete: { body: '#9c9b94', tread: '#c8c6be', rail: '#475056' },
  Steel: { body: '#363f45', tread: '#cfa06d', rail: '#2d353a' },
  Stone: { body: '#858b86', tread: '#aeb4af', rail: '#747a75' }
}

export const makeSteps = stair => {
  const art = batch()
  const rise = Math.max(0.2, Number(stair.rise) || story)
  const length = Math.max(0.8, Number(stair.length) || 4)
  const width = Math.max(0.8, Number(stair.width) || 1.84)
  const stepsCount = Math.max(2, Math.round(rise / 0.2))
  const run = length / stepsCount
  const stepRise = rise / stepsCount
  const style = stair.style || 'Oak'
  const pal = stairPalettes[style] ?? stairPalettes.Oak
  const openRiser = style === 'Steel'

  if (openRiser) {
    // Sleek twin steel stringers + floating timber/steel treads
    const diagLen = Math.hypot(length, rise)
    const pitch = Math.atan2(rise, length)
    for (const side of [-1, 1]) {
      // Approximate stringer spine via stepped segments
      for (const idx of count(stepsCount)) {
        const y = (idx + 0.5) * stepRise
        const z = (idx + 0.5) * run
        art.box(side * (width * 0.44), Math.max(0.08, y - 0.08), z, 0.07, stepRise + 0.14, run + 0.06, pal.body)
      }
    }
    for (const index of count(stepsCount)) {
      const y = (index + 1) * stepRise
      const z = run * (index + 0.5)
      art.box(0, y - 0.025, z, width, 0.055, run + 0.03, pal.tread)
    }
    void diagLen
    void pitch
  } else {
    for (const index of count(stepsCount)) {
      const y = (index + 1) * stepRise
      const z = run * (index + 0.5)
      art.box(0, y / 2, z, width, y, run, pal.body)
      art.box(0, y - 0.015, z, width + 0.045, 0.05, run + 0.018, pal.tread)
    }
  }

  if (stair.rail !== false && rise >= 0.75) {
    const railH = 0.88
    const posts = Math.max(2, Math.min(6, Math.round(length / 1.1) + 1))
    for (const side of [-1, 1]) {
      const rx = side * (width * 0.5 - 0.045)
      for (let p = 0; p < posts; p++) {
        const t = p / (posts - 1)
        const pz = 0.08 + t * (length - 0.16)
        const py = t * rise
        art.box(rx, py + railH * 0.5, pz, 0.055, railH, 0.055, pal.rail)
      }
      // Stepped/ramped top handrail segments
      const segs = Math.max(4, stepsCount)
      for (let s = 0; s < segs; s++) {
        const t = (s + 0.5) / segs
        const sz = t * length
        const sy = t * rise + railH
        art.box(rx, sy, sz, 0.065, 0.065 + rise / segs, length / segs + 0.04, pal.rail)
      }
    }
  }

  const mesh = art.finish()
  mesh.position.set(stair.worldX, stair.baseY, stair.worldZ)
  mesh.rotation.y = stair.yaw || 0
  mesh.userData.softCorners = true
  return mesh
}

// ---- Standalone Columns & Overhead Beams / Pergolas ----------------------

const supportPalettes = {
  Wood: '#8a5a3a',
  White: '#f4ead6',
  Steel: '#384248',
  Concrete: '#b2b0a8',
  Brick: '#b96147'
}

export const makeSupport = (sup, storeys = null, baseY = 0) => {
  const art = batch()
  const f = Number(sup.f) || 0
  const storeyH = getStoreyHeight(f, storeys)
  const shade = sup.color || supportPalettes[sup.style] || supportPalettes.Wood

  if (sup.kind === 'beam') {
    const u1 = Number(sup.u1) || 0
    const w1 = Number(sup.w1) || 0
    const u2 = Number(sup.u2) ?? u1 + 2
    const w2 = Number(sup.w2) ?? w1
    const len = Math.max(0.4, Math.hypot(u2 - u1, w2 - w1))
    const axis = -Math.atan2(w2 - w1, u2 - u1)
    const beamH = 0.24
    const beamD = 0.22
    // Rests on the floor plane it was drawn on (i.e. on top of walls/columns below it).
    art.box(0, beamH * 0.5, 0, len + 0.18, beamH, beamD, shade)
    const mesh = art.finish()
    mesh.position.set((u1 + u2) * 0.5, baseY, (w1 + w2) * 0.5)
    mesh.rotation.y = axis
    mesh.userData.softCorners = true
    return mesh
  }

  // Column / Pillar
  const u = Number(sup.u) || 0
  const w = Number(sup.w) || 0
  const colW = sup.style === 'Steel' ? 0.2 : 0.28
  art.box(0, storeyH * 0.5, 0, colW, storeyH, colW, shade)
  if (sup.style !== 'Steel') {
    art.box(0, 0.08, 0, colW + 0.08, 0.16, colW + 0.08, shiftShade(shade, -0.05))
    art.box(0, storeyH - 0.07, 0, colW + 0.08, 0.14, colW + 0.08, shiftShade(shade, -0.05))
  }
  const mesh = art.finish()
  mesh.position.set(u, baseY, w)
  mesh.userData.softCorners = true
  return mesh
}

// ---- Railings & Fences (Orthogonal + Diagonal + Glass Balustrade) --------

const barrierStyles = {
  Wood: { post: '#8a5a3a', rail: '#b88254', picket: '#c79263' },
  White: { post: '#ece4d3', rail: '#fff4df', picket: '#faf0db' },
  Iron: { post: '#323a3f', rail: '#3d474d', picket: '#4a555c' },
  Glass: { post: '#394248', rail: '#d8dee2', picket: '#9ad8e0' },
  Stone: { post: '#9aa19c', rail: '#b1b7b2', picket: '#8e9691' }
}

export const makeRailing = (rawItem, floorY = null, storeys = null) => {
  const item = ensureLatticeCoords(rawItem)
  const art = batch()
  const isFence = item.kind === 'fence'
  const isGlass = item.style === 'Glass'
  const glassPane = isGlass ? createGlassMaterial(0.3) : null
  const glassArt = glassPane ? batch(glassPane.material) : null

  const palette = barrierStyles[item.style] ?? barrierStyles.Wood
  const postColor = item.color || item.colorA || palette.post
  const railColor =
    item.color || item.colorA ? shiftShade(item.color || item.colorA, 0.06) : palette.rail
  const picketColor =
    item.color || item.colorA ? shiftShade(item.color || item.colorA, 0.1) : palette.picket

  const du = item.u2 - item.u1
  const dw = item.w2 - item.w1
  const horizLen = Math.max(0.3, Math.hypot(du, dw))
  const axis = -Math.atan2(dw, du)
  const midX = (item.u1 + item.u2) * 0.5
  const midZ = (item.w1 + item.w2) * 0.5

  const yStart = isFence
    ? height(item.u1, item.w1)
    : floorY ?? elevation(item, storeys)
  const yEnd = isFence ? height(item.u2, item.w2) : yStart
  const yMid = (yStart + yEnd) * 0.5
  const dy = yEnd - yStart
  const slopeAngle = isFence ? Math.atan2(dy, horizLen) : 0
  const spanLen = isFence ? Math.hypot(horizLen, dy) : horizLen

  const h = isFence ? 1.12 : 0.98
  if (item.style === 'Stone') {
    art.box(0, h * 0.44, 0, spanLen, h * 0.88, 0.24, postColor, slopeAngle)
    art.box(0, h * 0.92, 0, spanLen + 0.04, 0.12, 0.3, railColor, slopeAngle)
  } else {
    const postW = item.style === 'Iron' || isGlass ? 0.075 : 0.125
    const endOffset = Math.max(0.05, horizLen * 0.5 - postW * 0.5)
    art.box(-endOffset, h * 0.5 - dy * 0.47, 0, postW, h + 0.05, postW, postColor)
    art.box(endOffset, h * 0.5 + dy * 0.47, 0, postW, h + 0.05, postW, postColor)
    const railH = item.style === 'Iron' || isGlass ? 0.055 : 0.082
    const railD = item.style === 'Iron' || isGlass ? 0.065 : 0.092
    art.box(0, h - 0.06, 0, spanLen, railH, railD, railColor, slopeAngle)
    art.box(0, isFence ? 0.32 : 0.14, 0, spanLen, railH * 0.85, railD * 0.85, railColor, slopeAngle)

    if (isGlass && glassArt) {
      glassArt.box(
        0,
        (h - 0.06 + 0.14) * 0.5,
        0,
        Math.max(0.1, horizLen - postW * 2.1),
        h - 0.28,
        0.032,
        '#9edce4',
        slopeAngle
      )
    } else {
      const balusters = Math.max(2, Math.round(horizLen * (item.style === 'Iron' ? 4.5 : 3.8)))
      const bW = item.style === 'Iron' ? 0.032 : isFence ? 0.11 : 0.058
      const bD = item.style === 'Iron' ? 0.032 : 0.045
      const bH = isFence ? h - 0.14 : h - 0.24
      const bMid = isFence ? h * 0.5 : (h - 0.06 + 0.14) * 0.5
      const usable = Math.max(0.1, horizLen - postW * 2.2)
      for (const i of count(balusters)) {
        const t = (i + 0.5) / balusters - 0.5
        art.box(t * usable, bMid + t * dy * 0.88, 0, bW, bH, bD, picketColor)
      }
    }
  }

  const mesh = art.finish()
  if (glassArt) {
    const gm = glassArt.finish()
    gm.castShadow = false
    mesh.add(gm)
  }
  mesh.position.set(midX, yMid, midZ)
  mesh.rotation.y = axis
  return mesh
}

// ---- Polygon & Pitched Roofs (Including Commercial Flat + Parapet!) ------

const expandPolygonOutward = (poly, eaves = 0.18) => {
  if (Math.abs(eaves) < 1e-4 || poly.length < 3) return poly
  const n = poly.length
  const out = []
  for (let i = 0; i < n; i++) {
    const prev = poly[(i - 1 + n) % n]
    const curr = poly[i]
    const next = poly[(i + 1) % n]
    const d1x = curr[0] - prev[0]
    const d1z = curr[1] - prev[1]
    const l1 = Math.hypot(d1x, d1z) || 1
    const d2x = next[0] - curr[0]
    const d2z = next[1] - curr[1]
    const l2 = Math.hypot(d2x, d2z) || 1
    // For clockwise poly in (+X, +Z), outward unit normal of edge is (dz/l, -dx/l)
    const n1x = d1z / l1
    const n1z = -d1x / l1
    const n2x = d2z / l2
    const n2z = -d2x / l2
    let bx = n1x + n2x
    let bz = n1z + n2z
    const bLenSq = bx * bx + bz * bz
    if (bLenSq < 1e-4) {
      out.push([curr[0] + n1x * eaves, curr[1] + n1z * eaves])
    } else {
      const bLen = Math.sqrt(bLenSq)
      bx /= bLen
      bz /= bLen
      const cosHalf = Math.max(0.45, bx * n1x + bz * n1z)
      const reach = Math.min(eaves * 2.1, eaves / cosHalf)
      out.push([curr[0] + bx * reach, curr[1] + bz * reach])
    }
  }
  return out
}

export const makePolygonRoof = (poly, yTop, style = 'Gable', roofColor = null) => {
  if (!poly || poly.length < 3) return null
  const bounds = getPolygonBounds(poly)
  const w = bounds.maxU - bounds.minU
  const d = bounds.maxW - bounds.minW
  if (w < 0.2 || d < 0.2) return null

  const centerX = (bounds.minU + bounds.maxU) * 0.5
  const centerZ = (bounds.minW + bounds.maxW) * 0.5
  const isParapet = style === 'Parapet'
  const isFlat = style === 'Flat' || isParapet
  const isGlass = style === 'Glass'
  const isSkylight = style === 'Skylight'

  const art = batch()
  const glassPane = isGlass || isSkylight ? createGlassMaterial(0.27) : null
  const glassArt = glassPane ? batch(glassPane.material) : null

  // Exact polygon extrusion for Flat, Parapet (commercial!), Glass, and Skylight
  const isAxisAlignedRect =
    poly.length === 4 && Math.abs(Math.abs(polygonAreaSigned(poly)) - w * d) < 0.05

  if (isFlat || isGlass || isSkylight || !isAxisAlignedRect) {
    const eaves = isParapet ? 0.04 : 0.18
    const outerPoly = expandPolygonOutward(poly, eaves)
    const tris = triangulatePolygon(outerPoly)
    const deckColor = roofColor || charcoal
    const baseThick = 0.18

    if (isGlass && glassArt) {
      for (const [a, b, c] of tris) {
        glassArt.pushTri(
          a[0] - centerX,
          0.11,
          a[1] - centerZ,
          c[0] - centerX,
          0.11,
          c[1] - centerZ,
          b[0] - centerX,
          0.11,
          b[1] - centerZ,
          '#9ad7de'
        )
      }
      // Perimeter mullion frame along exact polygon edges
      for (let i = 0; i < outerPoly.length; i++) {
        const a = outerPoly[i]
        const b = outerPoly[(i + 1) % outerPoly.length]
        const mx = (a[0] + b[0]) * 0.5 - centerX
        const mz = (a[1] + b[1]) * 0.5 - centerZ
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1])
        const rot = -Math.atan2(b[1] - a[1], b[0] - a[0])
        // Place solid perimeter fascia quads
        art.quad(
          a[0] - centerX,
          baseThick,
          a[1] - centerZ,
          b[0] - centerX,
          baseThick,
          b[1] - centerZ,
          b[0] - centerX,
          0,
          b[1] - centerZ,
          a[0] - centerX,
          0,
          a[1] - centerZ,
          deckColor
        )
        void mx
        void mz
        void segLen
        void rot
      }
    } else {
      const innerPoly = isSkylight ? expandPolygonOutward(poly, -Math.min(0.65, Math.min(w, d) * 0.22)) : null
      for (const [a, b, c] of tris) {
        const cx = (a[0] + b[0] + c[0]) / 3
        const cz = (a[1] + b[1] + c[1]) / 3
        const inSky = innerPoly && innerPoly.length >= 3 && pointInPolygon(cx, cz, innerPoly)
        if (inSky && glassArt) {
          glassArt.pushTri(
            a[0] - centerX,
            baseThick + 0.02,
            a[1] - centerZ,
            c[0] - centerX,
            baseThick + 0.02,
            c[1] - centerZ,
            b[0] - centerX,
            baseThick + 0.02,
            b[1] - centerZ,
            '#a8e3ea'
          )
        } else {
          // Top roof membrane
          art.pushTri(
            a[0] - centerX,
            baseThick,
            a[1] - centerZ,
            c[0] - centerX,
            baseThick,
            c[1] - centerZ,
            b[0] - centerX,
            baseThick,
            b[1] - centerZ,
            deckColor
          )
          // Soffit / ceiling underside
          art.pushTri(
            a[0] - centerX,
            0,
            a[1] - centerZ,
            b[0] - centerX,
            0,
            b[1] - centerZ,
            c[0] - centerX,
            0,
            c[1] - centerZ,
            trim
          )
        }
      }

      // Perimeter cornice / fascia + optional raised commercial Parapet wall!
      const parapetH = isParapet ? 0.56 : !isAxisAlignedRect && (style === 'Gable' || style === 'Shed') ? 0.34 : baseThick
      const fasciaShade = isParapet ? trim : trim
      for (let i = 0; i < outerPoly.length; i++) {
        const a = outerPoly[i]
        const b = outerPoly[(i + 1) % outerPoly.length]
        const ax = a[0] - centerX
        const az = a[1] - centerZ
        const bx = b[0] - centerX
        const bz = b[1] - centerZ
        art.quad(ax, parapetH, az, bx, parapetH, bz, bx, 0, bz, ax, 0, az, fasciaShade)
        if (isParapet) {
          // Inner parapet face & top coping ledge
          const du = b[0] - a[0]
          const dw = b[1] - a[1]
          const l = Math.hypot(du, dw) || 1
          const inX = (-dw / l) * 0.22
          const inZ = (du / l) * 0.22
          art.quad(
            bx + inX,
            parapetH,
            bz + inZ,
            ax + inX,
            parapetH,
            az + inZ,
            ax + inX,
            baseThick,
            az + inZ,
            bx + inX,
            baseThick,
            bz + inZ,
            deckColor
          )
          art.quad(
            ax,
            parapetH,
            az,
            ax + inX,
            parapetH,
            az + inZ,
            bx + inX,
            parapetH,
            bz + inZ,
            bx,
            parapetH,
            bz,
            '#e8e1d3'
          )
        }
      }

      // If polygon room requested Gable/Shed, add clean pitched crown inset over main body
      if (!isAxisAlignedRect && (style === 'Gable' || style === 'Shed') && w >= 2 && d >= 2) {
        const shed = style === 'Shed'
        const halfW = w * 0.5
        const peak = Math.min(2.6, halfW * 0.55)
        const pitchColor = roofColor || (shed ? '#397372' : '#ba5442')
        for (const [a, b, c] of tris) {
          const liftY = u => {
            const rel = (u - centerX) / Math.max(0.5, halfW)
            const slope = shed ? Math.max(0, (1 - rel) * 0.5) : Math.max(0, 1 - Math.abs(rel))
            return baseThick + peak * slope
          }
          const ya = liftY(a[0])
          const yb = liftY(b[0])
          const yc = liftY(c[0])
          art.pushTri(a[0] - centerX, ya, a[1] - centerZ, c[0] - centerX, yc, c[1] - centerZ, b[0] - centerX, yb, b[1] - centerZ, pitchColor)
        }
      }
    }

    const roof = art.finish()
    if (glassArt) {
      const gm = glassArt.finish()
      gm.castShadow = false
      roof.add(gm)
    }
    roof.position.set(centerX, yTop, centerZ)
    return roof
  }

  // Classic crisp pitched Gable / Shed on axis-aligned rectangular spans
  const halfW = w * 0.5
  art.box(0, 0, 0, w + 0.36, 0.18, d + 0.36, trim)
  const shed = style === 'Shed'
  const peak = Math.min(3, halfW * 0.61)
  const sides = shed ? [1] : [-1, 1]
  const run = shed ? w + 0.45 : halfW + 0.22
  const angle = Math.atan2(peak, run)
  const slopeLen = Math.hypot(peak, run)
  const color = roofColor || (shed ? '#397372' : '#ba5442')
  for (const side of sides) {
    const cx = shed ? 0 : (side * run) / 2
    art.box(cx, peak / 2 + 0.18, 0, slopeLen + 0.08, 0.17, d + 0.52, color, -angle * side)
  }
  const gableCols = Math.max(4, Math.round(8 * w))
  const colW = w / gableCols
  for (const column of count(gableCols)) {
    const cx = -halfW + (column + 0.5) * colW
    const slope = shed ? (halfW - cx) / w : 1 - Math.abs(cx) / halfW
    const h = peak * slope + 0.18
    art.box(cx, h / 2, 0, colW + 0.005, h, d, '#d8a579')
  }
  const roof = art.finish()
  roof.position.set(centerX, yTop, centerZ)
  return roof
}

// Legacy rectangular cell-list wrapper (retained so any external test callers still work)
export const makeRoofs = (cells, style, roofColor = null) => {
  if (!cells?.length) return []
  const out = []
  for (const cell of cells) {
    if (cell.poly) {
      const r = makePolygonRoof(cell.poly, cell.yTop ?? cell.y + story, style, roofColor)
      if (r) out.push(r)
    }
  }
  return out
}
