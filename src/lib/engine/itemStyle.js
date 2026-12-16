import * as T from 'three/webgpu'

export const STYLE_FINISHES = [
  { id: 'matte', label: 'Matte', roughness: 0.85, metalness: 0 },
  { id: 'fabric', label: 'Fabric', roughness: 0.94, metalness: 0 },
  { id: 'wood', label: 'Wood', roughness: 0.66, metalness: 0 },
  { id: 'paint', label: 'Paint', roughness: 0.72, metalness: 0 },
  { id: 'tile', label: 'Tile', roughness: 0.3, metalness: 0 },
  { id: 'metal', label: 'Metal', roughness: 0.36, metalness: 0.74 },
  { id: 'glass', label: 'Glass', roughness: 0.18, metalness: 0 }
]

export const STYLE_PATTERNS = [
  { id: 'none', label: 'Solid' },
  { id: 'stripes', label: 'Stripes' },
  { id: 'plaid', label: 'Plaid' },
  { id: 'dots', label: 'Dots' },
  { id: 'checker', label: 'Checker' },
  { id: 'grain', label: 'Grain' }
]

export const STYLE_SWATCHES = [
  { name: 'Cream', color: '#f5ead6' },
  { name: 'Warm White', color: '#edece6' },
  { name: 'Sand', color: '#d8c3a5' },
  { name: 'Honey Oak', color: '#c9935d' },
  { name: 'Walnut', color: '#6f4c38' },
  { name: 'Terracotta', color: '#c66b52' },
  { name: 'Blush', color: '#dfa6a4' },
  { name: 'Sage', color: '#8ab496' },
  { name: 'Forest', color: '#476b59' },
  { name: 'Sky', color: '#8baac4' },
  { name: 'Navy', color: '#394f6b' },
  { name: 'Mustard', color: '#d8a848' },
  { name: 'Brass', color: '#cfa356' },
  { name: 'Slate', color: '#5b6770' },
  { name: 'Charcoal', color: '#333a40' }
]

const PALETTES_KEY = 'elsewhere.palettes.1'
const RECENT_KEY = 'elsewhere.recentColors.1'

const finishMap = Object.fromEntries(STYLE_FINISHES.map(f => [f.id, f]))

const friendlySlotPatterns = [
  [/upholster|cushion|seat|pillow|fabric|cloth|linen|velvet|leather|mattress|bedding/, 'Upholstery'],
  [/frame|wood|oak|walnut|cedar|pine|leg|base|body|timber|planks?/, 'Frame'],
  [/brass|gold|chrome|steel|metal|hardware|handle|knob|pull|hinge|iron/, 'Hardware'],
  [/trim|border|edge|accent|piping|rim|molding/, 'Trim'],
  [/shade|lamp|bulb|glass|pane|window|screen|display/, 'Shade'],
  [/top|tabletop|surface|counter|shelf/, 'Surface'],
  [/leaf|foliage|petal|flower|plant|moss/, 'Foliage'],
  [/pot|vase|ceramic|porcelain|stone|marble|brick|tile/, 'Stone']
]

const cleanSlotLabel = (rawName, index) => {
  const raw = String(rawName || '').trim()
  const lower = raw.toLowerCase()
  for (const [pattern, label] of friendlySlotPatterns) {
    if (pattern.test(lower)) return label
  }
  if (raw && !/^material(\.\d+)?$/i.test(raw) && !/^default/i.test(raw)) {
    const cleaned = raw
      .replace(/^(mat|m|mtl|mi)[_ -]+/i, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\.\d+$/, '')
      .trim()
    if (cleaned.length >= 2 && cleaned.length <= 20) {
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
    }
  }
  const fallbacks = ['Main', 'Accent', 'Trim', 'Detail', 'Part 5', 'Part 6']
  return fallbacks[index] ?? `Part ${index + 1}`
}

// Generate & cache repeatable grayscale/subtle pattern textures that multiply with material.color
const patternTextureCache = new Map()

const getPatternTexture = (patternId, scale = 1, rotationDeg = 0) => {
  if (!patternId || patternId === 'none') return null
  const roundedScale = Math.round(scale * 10) / 10
  const roundedRot = Math.round(rotationDeg)
  const cacheKey = `${patternId}/${roundedScale}/${roundedRot}`
  const existing = patternTextureCache.get(cacheKey)
  if (existing) return existing

  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, size, size)

  if (patternId === 'stripes') {
    ctx.fillStyle = '#d4d4d4'
    ctx.fillRect(0, 0, size / 2, size)
  } else if (patternId === 'checker') {
    ctx.fillStyle = '#d2d2d2'
    ctx.fillRect(0, 0, size / 2, size / 2)
    ctx.fillRect(size / 2, size / 2, size / 2, size / 2)
  } else if (patternId === 'plaid') {
    ctx.fillStyle = 'rgba(0,0,0,0.12)'
    ctx.fillRect(0, 0, size, 28)
    ctx.fillRect(0, 0, 28, size)
    ctx.fillStyle = 'rgba(0,0,0,0.08)'
    ctx.fillRect(0, 56, size, 12)
    ctx.fillRect(56, 0, 12, size)
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.fillRect(0, 96, size, 8)
    ctx.fillRect(96, 0, 8, size)
  } else if (patternId === 'dots') {
    ctx.fillStyle = '#cfcfcf'
    const coords = [
      [32, 32],
      [96, 96]
    ]
    for (const [cx, cy] of coords) {
      ctx.beginPath()
      ctx.arc(cx, cy, 16, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (patternId === 'grain') {
    for (let y = 0; y < size; y += 2) {
      const wave = Math.sin(y * 0.28) * 14 + Math.cos(y * 0.11) * 10
      const shade = Math.round(234 + wave)
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`
      ctx.fillRect(0, y, size, 2)
    }
  }

  const tex = new T.CanvasTexture(canvas)
  tex.wrapS = T.RepeatWrapping
  tex.wrapT = T.RepeatWrapping
  tex.repeat.set(roundedScale * 2, roundedScale * 2)
  tex.center.set(0.5, 0.5)
  tex.rotation = (roundedRot * Math.PI) / 180
  tex.colorSpace = T.SRGBColorSpace
  tex.needsUpdate = true
  patternTextureCache.set(cacheKey, tex)
  return tex
}

// Inspect a placed 3D object and build its stable list of named material slots.
export const getObjectStyleSlots = object => {
  if (!object) return []
  if (object.userData._styleSlots) return object.userData._styleSlots

  const byMaterial = new Map()
  const slots = []
  const labelCounts = new Map()

  object.traverse(mesh => {
    if (!mesh.isMesh || !mesh.material) return
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    const hasUv = Boolean(mesh.geometry?.attributes?.uv)
    mats.forEach((mat, matIndex) => {
      if (!mat) return
      let slot = byMaterial.get(mat)
      if (!slot) {
        const baseLabel = cleanSlotLabel(mat.name || mesh.name, slots.length)
        const seen = labelCounts.get(baseLabel) ?? 0
        labelCounts.set(baseLabel, seen + 1)
        const label = seen > 0 ? `${baseLabel} ${seen + 1}` : baseLabel
        const id = `slot_${slots.length}`
        const originalColor = (mat.userData?.originalColor ?? mat.color)?.clone?.() ?? new T.Color('#cccccc')
        slot = {
          id,
          label,
          originalColor: '#' + originalColor.getHexString(),
          originalFinish: mat.userData?.finish ?? 'matte',
          originalRoughness: mat.roughness ?? 0.85,
          originalMetalness: mat.metalness ?? 0,
          originalMap: mat.map ?? null,
          supportsPattern: hasUv,
          targets: []
        }
        byMaterial.set(mat, slot)
        slots.push(slot)
      }
      if (hasUv) slot.supportsPattern = true
      slot.targets.push({ mesh, matIndex, isArray: Array.isArray(mesh.material) })
    })
  })

  object.userData._styleSlots = slots
  return slots
}

// Ensure this object has its own cloned materials before mutating properties so
// other instances of the same catalog model remain untouched.
const ensureClonedMaterials = object => {
  if (object.userData._styleCloned) return
  const slots = getObjectStyleSlots(object)
  for (const slot of slots) {
    const firstTarget = slot.targets[0]
    if (!firstTarget) continue
    const sourceMat = firstTarget.isArray
      ? firstTarget.mesh.material[firstTarget.matIndex]
      : firstTarget.mesh.material
    const cloned = sourceMat.clone()
    cloned.userData = { ...sourceMat.userData }
    slot.material = cloned
    for (const target of slot.targets) {
      if (target.isArray) {
        const nextArr = [...target.mesh.material]
        nextArr[target.matIndex] = cloned
        target.mesh.material = nextArr
      } else {
        target.mesh.material = cloned
      }
    }
  }
  object.userData._styleCloned = true
}

// Optional toggleable sub-parts (e.g., asset.variants or named decorative parts)
export const getObjectOptionalParts = (object, asset) => {
  if (!object) return []
  const parts = []
  if (Array.isArray(asset?.optionalParts)) {
    for (const def of asset.optionalParts) {
      parts.push({ id: def.id, label: def.label || def.id })
    }
  }
  return parts
}

export const applyItemStyle = (object, style, canReflect = true) => {
  if (!object) return
  const slots = getObjectStyleSlots(object)
  const hasSlotEdits = style?.slots && Object.keys(style.slots).length > 0
  const hasPartEdits = style?.parts && Object.keys(style.parts).length > 0

  if (hasSlotEdits || object.userData._styleCloned) {
    ensureClonedMaterials(object)
    for (const slot of slots) {
      const mat = slot.material
      if (!mat) continue
      const override = style?.slots?.[slot.id]
      // Color
      if (override?.color) {
        mat.color.set(override.color)
      } else {
        mat.color.set(slot.originalColor)
      }
      // Finish
      if (override?.finish && finishMap[override.finish]) {
        const f = finishMap[override.finish]
        if ('roughness' in mat) mat.roughness = f.roughness
        if ('metalness' in mat) mat.metalness = canReflect ? f.metalness : f.metalness * 0.24
      } else {
        if ('roughness' in mat) mat.roughness = slot.originalRoughness
        if ('metalness' in mat) mat.metalness = slot.originalMetalness
      }
      // Pattern
      if (slot.supportsPattern && override?.pattern && override.pattern !== 'none') {
        const tex = getPatternTexture(
          override.pattern,
          override.patternScale ?? 1,
          override.patternRotation ?? 0
        )
        if (tex && mat.map !== tex) {
          mat.map = tex
          mat.needsUpdate = true
        }
      } else if (mat.map !== slot.originalMap) {
        mat.map = slot.originalMap
        mat.needsUpdate = true
      }
    }
  }

  if (hasPartEdits) {
    object.traverse(child => {
      if (!child.name) return
      if (Object.hasOwn(style.parts, child.name)) {
        child.visible = style.parts[child.name] !== false
      }
    })
  }
}

export const getSlotIdFromMesh = (object, hitMesh) => {
  if (!object || !hitMesh) return null
  const slots = getObjectStyleSlots(object)
  for (const slot of slots) {
    if (slot.targets.some(t => t.mesh === hitMesh)) return slot.id
  }
  return null
}

// Highlight a single slot gently on the 3D model while styling
let activeHighlight = null

export const clearSlotHighlight = () => {
  if (!activeHighlight) return
  for (const { mat, emissive, intensity } of activeHighlight) {
    if (mat.emissive && emissive) mat.emissive.copy(emissive)
    if ('emissiveIntensity' in mat && intensity !== undefined) mat.emissiveIntensity = intensity
  }
  activeHighlight = null
}

export const highlightStyleSlot = (object, slotId) => {
  clearSlotHighlight()
  if (!object || !slotId) return
  const slots = getObjectStyleSlots(object)
  const slot = slots.find(s => s.id === slotId)
  if (!slot) return
  ensureClonedMaterials(object)
  const mat = slot.material
  if (!mat || !mat.emissive) return
  activeHighlight = [{ mat, emissive: mat.emissive.clone(), intensity: mat.emissiveIntensity }]
  mat.emissive.set('#ffffff')
  mat.emissiveIntensity = Math.max(mat.emissiveIntensity ?? 0, 0.22)
}

// Saved palettes & recent colors persistence
export const readRecentColors = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter(c => typeof c === 'string').slice(0, 8) : []
  } catch {
    return []
  }
}

export const pushRecentColor = hex => {
  if (!hex) return readRecentColors()
  const norm = hex.toLowerCase()
  const next = [norm, ...readRecentColors().filter(c => c !== norm)].slice(0, 8)
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {}
  return next
}

export const readSavedPalettes = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(PALETTES_KEY) || '[]')
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

export const savePaletteEntry = (name, style) => {
  const list = readSavedPalettes()
  const colors = Object.values(style?.slots || {})
    .map(s => s?.color)
    .filter(Boolean)
    .slice(0, 4)
  const entry = {
    id: crypto.randomUUID?.() || String(Date.now()),
    name: name || `Palette ${list.length + 1}`,
    colors: colors.length ? colors : ['#d8c3a5'],
    style: structuredClone(style)
  }
  const next = [entry, ...list].slice(0, 16)
  try {
    localStorage.setItem(PALETTES_KEY, JSON.stringify(next))
  } catch {}
  return next
}

export const deletePaletteEntry = id => {
  const next = readSavedPalettes().filter(p => p.id !== id)
  try {
    localStorage.setItem(PALETTES_KEY, JSON.stringify(next))
  } catch {}
  return next
}
