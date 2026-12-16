import * as T from 'three/webgpu'
import { height, land } from './landscape.js'
import { patchMaterial, addOpenOcclusion } from './lighting/materials.js'

export const PATH_SURFACES = [
  { id: 'Dirt', label: 'Dirt', swatch: '#b98b60' },
  { id: 'Stone', label: 'Stone', swatch: '#9da5a0' },
  { id: 'Planks', label: 'Planks', swatch: '#b98253' }
]

export const PATH_WIDTHS = [
  { id: 'Narrow', label: 'Narrow', width: 1.3 },
  { id: 'Standard', label: 'Standard', width: 2.1 },
  { id: 'Wide', label: 'Wide', width: 3.1 }
]

const pathMaterial = patchMaterial(
  new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide })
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

const pushQuad = (positions, colors, a, b, c, d, ca, cb, cc, cd) => {
  positions.push(...a, ...b, ...c, ...b, ...d, ...c)
  colors.push(
    ca.r, ca.g, ca.b,
    cb.r, cb.g, cb.b,
    cc.r, cc.g, cc.b,
    cb.r, cb.g, cb.b,
    cd.r, cd.g, cd.b,
    cc.r, cc.g, cc.b
  )
}

const sampleGroundY = (x, z, floorAt) => {
  const f0 = floorAt?.(x, z, 0)
  const terrainY = height(x, z)
  if (f0 !== undefined && Math.abs(f0 - terrainY) < 0.35) return Math.max(f0, terrainY)
  return terrainY
}

const buildRibbonGeometry = (spine, halfWidth, surface, floorAt, lift = 0.055) => {
  const positions = []
  const colors = []
  if (spine.length < 2) return null

  const dirtCenter = getColor('#c5986e')
  const dirtMid = getColor('#b6875e')
  const dirtEdge = getColor('#946b48')

  const stoneBase = getColor('#858c88')
  const stoneEdge = getColor('#707874')
  const stoneShades = [getColor('#b4bab5'), getColor('#a3aaa5'), getColor('#c2c7c1'), getColor('#959d98')]

  const plankRail = getColor('#7d5237')
  const plankShades = [getColor('#c08959'), getColor('#b07a4c'), getColor('#ca9564'), getColor('#a36e42')]

  // Cross-section offsets: outer-left skirt, left top, center, right top, outer-right skirt
  const offsets = [-halfWidth - 0.16, -halfWidth, 0, halfWidth, halfWidth + 0.16]
  const yOffsets = [-0.08, lift, lift + 0.02, lift, -0.08]

  const rings = spine.map(s => {
    return offsets.map((off, idx) => {
      const px = s.x + s.nx * off
      const pz = s.z + s.nz * off
      const gy = sampleGroundY(px, pz, floorAt)
      return [px, gy + yOffsets[idx], pz]
    })
  })

  // Base continuous ribbon for Dirt and Stone mortar bed (and subtle under-bed for Planks)
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i]
    const r1 = rings[i + 1]
    const s = spine[i]
    const jitter = (hash2(Math.round(s.x * 2), Math.round(s.z * 2)) - 0.5) * 0.06
    for (let k = 0; k < 4; k++) {
      let cA, cB
      if (surface === 'Dirt') {
        cA = k === 0 ? dirtEdge : k === 1 ? dirtMid : k === 2 ? dirtCenter : dirtMid
        cB = k === 0 ? dirtMid : k === 1 ? dirtCenter : k === 2 ? dirtMid : dirtEdge
        cA = cA.clone().offsetHSL(0, 0, jitter)
        cB = cB.clone().offsetHSL(0, 0, jitter)
      } else if (surface === 'Stone') {
        cA = k === 0 || k === 3 ? stoneEdge : stoneBase
        cB = k === 0 || k === 3 ? stoneEdge : stoneBase
      } else {
        // Planks: dark timber stringer bed slightly lower
        const lowA0 = [r0[k][0], r0[k][1] - 0.035, r0[k][2]]
        const lowA1 = [r0[k + 1][0], r0[k + 1][1] - 0.035, r0[k + 1][2]]
        const lowB0 = [r1[k][0], r1[k][1] - 0.035, r1[k][2]]
        const lowB1 = [r1[k + 1][0], r1[k + 1][1] - 0.035, r1[k + 1][2]]
        pushQuad(positions, colors, lowA0, lowA1, lowB0, lowB1, plankRail, plankRail, plankRail, plankRail)
        continue
      }
      pushQuad(positions, colors, r0[k], r0[k + 1], r1[k], r1[k + 1], cA, cB, cA, cB)
    }
  }

  // Surface-specific raised geometry for Stone flagstones and Wood planks
  if (surface === 'Planks') {
    const totalLen = spine.at(-1).dist
    const pitch = 0.42
    const plankDepth = 0.34
    const plankThick = 0.055
    const count = Math.max(2, Math.floor(totalLen / pitch))
    for (let p = 0; p < count; p++) {
      const targetDist = (p + 0.5) * pitch
      const idx = Math.min(spine.length - 1, Math.floor((targetDist / Math.max(0.01, totalLen)) * (spine.length - 1)))
      const s = spine[idx]
      const shade = plankShades[p % plankShades.length]
      const hw = halfWidth * 0.98
      const hd = plankDepth * 0.5
      const pL = [s.x - s.nx * hw, s.z - s.nz * hw]
      const pR = [s.x + s.nx * hw, s.z + s.nz * hw]
      const yL = sampleGroundY(pL[0], pL[1], floorAt) + lift + plankThick
      const yR = sampleGroundY(pR[0], pR[1], floorAt) + lift + plankThick
      const fl = [pL[0] - s.tx * hd, yL, pL[1] - s.tz * hd]
      const fr = [pR[0] - s.tx * hd, yR, pR[1] - s.tz * hd]
      const bl = [pL[0] + s.tx * hd, yL, pL[1] + s.tz * hd]
      const br = [pR[0] + s.tx * hd, yR, pR[1] + s.tz * hd]
      pushQuad(positions, colors, fl, fr, bl, br, shade, shade, shade, shade)
    }
  } else if (surface === 'Stone') {
    const totalLen = spine.at(-1).dist
    const rowPitch = 0.68
    const rows = Math.max(2, Math.floor(totalLen / rowPitch))
    const cols = Math.max(2, Math.round(halfWidth * 2 / 0.72))
    for (let r = 0; r < rows; r++) {
      const targetDist = (r + 0.5) * rowPitch
      const idx = Math.min(spine.length - 1, Math.floor((targetDist / Math.max(0.01, totalLen)) * (spine.length - 1)))
      const s = spine[idx]
      const stagger = (r % 2) * 0.18
      for (let c = 0; c < cols; c++) {
        const u0 = -1 + (2 * c) / cols + (c === 0 ? 0.04 : 0.06) + (c > 0 ? stagger * 0.12 : 0)
        const u1 = -1 + (2 * (c + 1)) / cols - (c === cols - 1 ? 0.04 : 0.06) + (c < cols - 1 ? stagger * 0.12 : 0)
        if (u1 <= u0 + 0.08) continue
        const offL = u0 * halfWidth * 0.94
        const offR = u1 * halfWidth * 0.94
        const hd = rowPitch * 0.41
        const shade = stoneShades[(r * 3 + c * 5) % stoneShades.length]
        const lx = s.x + s.nx * offL
        const lz = s.z + s.nz * offL
        const rx = s.x + s.nx * offR
        const rz = s.z + s.nz * offR
        const yL = sampleGroundY(lx, lz, floorAt) + lift + 0.045
        const yR = sampleGroundY(rx, rz, floorAt) + lift + 0.045
        const fl = [lx - s.tx * hd, yL, lz - s.tz * hd]
        const fr = [rx - s.tx * hd, yR, rz - s.tz * hd]
        const bl = [lx + s.tx * hd, yL, lz + s.tz * hd]
        const br = [rx + s.tx * hd, yR, rz + s.tz * hd]
        pushQuad(positions, colors, fl, fr, bl, br, shade, shade, shade, shade)
      }
    }
  }

  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  addOpenOcclusion(geometry)
  return geometry
}

export const buildPreviewPathGeometry = (points, widthId, floorAt) => {
  const spine = samplePathSpine(points, 0.55)
  if (spine.length < 2) return null
  const hw = getPathWidth(widthId) * 0.5
  const positions = []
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
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

export const createPaths = game => {
  const root = new T.Group()
  game.scene.add(root)

  const meshes = new Map()
  const highlights = new Map()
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
    solids.length = 0
  }

  const rebuild = (pathList = [], floorAt) => {
    clearMeshes()
    for (const item of pathList) {
      if (!item?.points || item.points.length < 2) continue
      const spine = samplePathSpine(item.points, 0.45)
      if (spine.length < 2) continue
      const halfWidth = getPathWidth(item.width) * 0.5
      const geometry = buildRibbonGeometry(spine, halfWidth, item.surface || 'Dirt', floorAt)
      if (!geometry) continue
      const mesh = new T.Mesh(geometry, pathMaterial)
      mesh.receiveShadow = true
      mesh.castShadow = false
      mesh.userData.pathId = item.id
      mesh.userData.isPath = true
      root.add(mesh)
      meshes.set(item.id, mesh)

      const hlGeo = buildPreviewPathGeometry(item.points, item.width, floorAt)
      if (hlGeo) {
        const hl = new T.Mesh(hlGeo, highlightMaterial)
        hl.visible = false
        hl.renderOrder = 40
        root.add(hl)
        highlights.set(item.id, hl)
      }

      // Register walkable surface colliders along the path so steps/thresholds stay smooth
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
    const candidates = [...meshes.values()].filter(m => m.visible)
    if (!candidates.length) return null
    const hit = ray.intersectObjects(candidates, false)[0]
    return hit?.object?.userData?.pathId ?? null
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
