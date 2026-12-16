import * as T from 'three/webgpu'
import { height, land } from './landscape.js'
import { foliage } from './plants.js'
import { samplePathSpine, getPathWidth, getPathStrokes } from './paths.js'

export const GREENERY_MIXES = [
  {
    id: 'grove',
    label: 'Woodland Grove',
    thumbnail: foliage.birches.thumbnail,
    species: [foliage.birches, foliage.maples, foliage.magnolias],
    spacing: 3.1,
    baseScale: 1.0
  },
  {
    id: 'blossom',
    label: 'Blossom Grove',
    thumbnail: foliage['cherry-blossoms'].thumbnail,
    species: [foliage['cherry-blossoms'], foliage.dogwoods, foliage.magnolias],
    spacing: 3.2,
    baseScale: 1.0
  },
  {
    id: 'wildflowers',
    label: 'Garden Shrubs',
    thumbnail: foliage.hydrangeas.thumbnail,
    species: [foliage.hydrangeas, foliage.roses, foliage.boxwoods],
    spacing: 1.75,
    baseScale: 0.92
  },
  {
    id: 'orchard',
    label: 'Orchard & Palm',
    thumbnail: foliage.apples.thumbnail,
    species: [foliage.apples, foliage['coconut-palms'], foliage.boxwoods],
    spacing: 3.3,
    baseScale: 1.0
  }
]

export const BRUSH_SIZES = [
  { id: 'S', label: 'Small brush (3 m)', radius: 3.0, dotSize: 6 },
  { id: 'M', label: 'Medium brush (5.5 m)', radius: 5.5, dotSize: 10 },
  { id: 'L', label: 'Large brush (8.5 m)', radius: 8.5, dotSize: 14 }
]

export const getMix = id => GREENERY_MIXES.find(m => m.id === id) ?? GREENERY_MIXES[0]
export const getBrushRadius = id => BRUSH_SIZES.find(b => b.id === id)?.radius ?? 5.5

// Deterministic PRNG for stable preview-to-commit placement
const mulberry32 = seed => {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const isSlopeSteep = (x, z) => {
  const c = height(x, z)
  return (
    Math.abs(height(x + 0.6, z) - c) > 0.45 ||
    Math.abs(height(x - 0.6, z) - c) > 0.45 ||
    Math.abs(height(x, z + 0.6) - c) > 0.45 ||
    Math.abs(height(x, z - 0.6) - c) > 0.45
  )
}

// Build a spatial checker for paths so brushed plants leave clear walkways
const buildPathGuard = paths => {
  const segments = []
  for (const p of paths ?? []) {
    const clearance = getPathWidth(p.width) * 0.5 + 0.95
    for (const stroke of getPathStrokes(p)) {
      const spine = samplePathSpine(stroke, 0.9)
      for (const s of spine) {
        segments.push({ x: s.x, z: s.z, r2: clearance * clearance })
      }
    }
  }
  return (x, z) => {
    for (const seg of segments) {
      const dx = x - seg.x
      const dz = z - seg.z
      if (dx * dx + dz * dz < seg.r2) return true
    }
    return false
  }
}

export const createGreeneryBrush = game => {
  const root = new T.Group()
  root.visible = false
  game.scene.add(root)

  // Brush footprint ring
  const ringSegments = 48
  const ringPositions = new Float32Array((ringSegments + 1) * 3)
  const ringGeo = new T.BufferGeometry()
  ringGeo.setAttribute('position', new T.BufferAttribute(ringPositions, 3))
  const brushRingMat = new T.LineBasicMaterial({
    color: 0xbfff64,
    transparent: true,
    opacity: 0.9,
    depthTest: false
  })
  const eraseRingMat = new T.LineBasicMaterial({
    color: 0xff6b6b,
    transparent: true,
    opacity: 0.92,
    depthTest: false
  })
  const ringLine = new T.Line(ringGeo, brushRingMat)
  ringLine.renderOrder = 48
  root.add(ringLine)

  // Preview stems/canopies for proposed scatter placements
  const previewGroup = new T.Group()
  root.add(previewGroup)
  const previewDotGeo = new T.ConeGeometry(0.42, 1.35, 7)
  previewDotGeo.translate(0, 0.68, 0)
  const previewMat = new T.MeshBasicMaterial({
    color: 0xbfff64,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  })
  const eraseHighlightMat = new T.MeshBasicMaterial({
    color: 0xff6b6b,
    transparent: true,
    opacity: 0.6,
    depthWrite: false
  })

  let strokeSeed = 1
  let strokeCandidates = []
  let eraseTargetIds = new Set()
  let lastStampPoint = null
  let pathGuard = () => false

  const clearPreviewMeshes = () => {
    while (previewGroup.children.length > 0) {
      previewGroup.remove(previewGroup.children[0])
    }
  }

  const updateRing = (cx, cz, radius, isErase) => {
    ringLine.material = isErase ? eraseRingMat : brushRingMat
    const pos = ringGeo.attributes.position
    for (let i = 0; i <= ringSegments; i++) {
      const a = (i / ringSegments) * Math.PI * 2
      const x = cx + Math.cos(a) * radius
      const z = cz + Math.sin(a) * radius
      pos.setXYZ(i, x, height(x, z) + 0.14, z)
    }
    pos.needsUpdate = true
    root.visible = true
  }

  const startStroke = (paths, seed) => {
    strokeSeed = seed ?? ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0)
    strokeCandidates = []
    eraseTargetIds = new Set()
    lastStampPoint = null
    pathGuard = buildPathGuard(paths)
    clearPreviewMeshes()
  }

  const isSpotBlocked = (x, z, minDist, existingObjects, floorAt) => {
    if (!land(x, z) || isSlopeSteep(x, z)) return true
    // Protect buildings & decks (check center + 1m margin)
    for (const [ox, oz] of [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) {
      if (floorAt?.(x + ox, z + oz, 0) !== undefined) return true
    }
    if (pathGuard(x, z)) return true
    const min2 = minDist * minDist
    // Respect already-proposed plants in this stroke
    for (const c of strokeCandidates) {
      const dx = x - c.x
      const dz = z - c.z
      if (dx * dx + dz * dz < min2) return true
    }
    // Respect existing placed/generated items & manual placements
    for (const obj of existingObjects.values()) {
      if (!obj.visible) continue
      const rec = obj.userData.record
      if (!rec) continue
      const dx = x - rec.x
      const dz = z - rec.z
      // Give manually placed non-brushed items a wider protection halo
      const margin = rec.brushed ? minDist : Math.max(minDist, 2.2)
      if (dx * dx + dz * dz < margin * margin) return true
    }
    return false
  }

  const sampleScatterAt = (cx, cz, options, existingObjects, floorAt) => {
    const mix = getMix(options.mixId)
    const speciesList = options.asset ? [options.asset] : mix.species
    const baseSpacing = options.asset ? 2.4 : mix.spacing
    const baseScale = options.asset ? 1.0 : mix.baseScale
    const radius = getBrushRadius(options.sizeId)
    const density = T.MathUtils.clamp(options.density ?? 0.6, 0.15, 1.0)
    const scaleVar = T.MathUtils.clamp(options.scaleVariation ?? 0.25, 0, 0.5)

    updateRing(cx, cz, radius, false)

    if (lastStampPoint && Math.hypot(cx - lastStampPoint.x, cz - lastStampPoint.z) < radius * 0.42) {
      return
    }
    lastStampPoint = { x: cx, z: cz }

    // Effective spacing scales inversely with density
    const spacing = baseSpacing / (0.55 + density * 0.95)
    const area = Math.PI * radius * radius
    const attempts = Math.min(28, Math.max(3, Math.round((area / (spacing * spacing)) * 1.4)))
    const rand = mulberry32(strokeSeed + Math.round(cx * 31) * 73856093 + Math.round(cz * 31) * 19349663)

    for (let i = 0; i < attempts; i++) {
      if (strokeCandidates.length >= 60) break
      const angle = rand() * Math.PI * 2
      const dist = Math.sqrt(rand()) * radius
      const px = Math.round((cx + Math.cos(angle) * dist) * 20) / 20
      const pz = Math.round((cz + Math.sin(angle) * dist) * 20) / 20
      if (isSpotBlocked(px, pz, spacing, existingObjects, floorAt)) continue

      const asset = speciesList[Math.floor(rand() * speciesList.length)]
      const scaleJitter = 1 + (rand() * 2 - 1) * scaleVar
      const scale = Math.round(baseScale * scaleJitter * 100) / 100
      const r = Math.round(rand() * Math.PI * 2 * 100) / 100

      const candidate = { asset, x: px, z: pz, r, scale }
      strokeCandidates.push(candidate)

      const marker = new T.Mesh(previewDotGeo, previewMat)
      marker.position.set(px, height(px, pz), pz)
      marker.scale.setScalar(scale)
      marker.renderOrder = 46
      previewGroup.add(marker)
    }
  }

  const sampleSingleAt = (cx, cz, options) => {
    const mix = getMix(options.mixId)
    const asset = options.asset ?? mix.species[0]
    updateRing(cx, cz, 0.72, false)
    clearPreviewMeshes()
    strokeCandidates = []
    if (!land(cx, cz)) return
    const px = Math.round(cx * 20) / 20
    const pz = Math.round(cz * 20) / 20
    const r = Math.round(((strokeSeed % 628) / 100) * 100) / 100
    strokeCandidates = [{ asset, x: px, z: pz, r, scale: 1 }]
    const marker = new T.Mesh(previewDotGeo, previewMat)
    marker.position.set(px, height(px, pz), pz)
    marker.renderOrder = 46
    previewGroup.add(marker)
  }

  const sampleEraseAt = (cx, cz, options, existingObjects) => {
    const radius = getBrushRadius(options.sizeId)
    const r2 = radius * radius
    updateRing(cx, cz, radius, true)
    for (const obj of existingObjects.values()) {
      const rec = obj.userData.record
      // Selective erase: ONLY target brushed greenery; manual placements survive!
      if (!rec?.brushed || eraseTargetIds.has(rec.uid)) continue
      const dx = rec.x - cx
      const dz = rec.z - cz
      if (dx * dx + dz * dz <= r2) {
        eraseTargetIds.add(rec.uid)
        const marker = new T.Mesh(previewDotGeo, eraseHighlightMat)
        marker.position.set(rec.x, height(rec.x, rec.z), rec.z)
        marker.scale.setScalar(rec.scale || 1)
        marker.renderOrder = 46
        previewGroup.add(marker)
      }
    }
  }

  const hover = (cx, cz, options) => {
    const radius = options.mode === 'place' ? 0.72 : getBrushRadius(options.sizeId)
    updateRing(cx, cz, radius, options.mode === 'erase')
  }

  const finishStroke = () => {
    const result = {
      placed: strokeCandidates.slice(),
      erasedIds: [...eraseTargetIds]
    }
    strokeCandidates = []
    eraseTargetIds.clear()
    lastStampPoint = null
    clearPreviewMeshes()
    return result
  }

  const cancel = () => {
    strokeCandidates = []
    eraseTargetIds.clear()
    lastStampPoint = null
    clearPreviewMeshes()
    root.visible = false
  }

  return {
    root,
    startStroke,
    sampleSingleAt,
    sampleScatterAt,
    sampleEraseAt,
    hover,
    finishStroke,
    cancel
  }
}
