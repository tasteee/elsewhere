import {buildItemIndex,defaultUnderwear,garmentPatterns,underwearPatterns} from './wardrobe.js'
import {clothingSlots,migrateLegwearStyle,normalizeDyes,normalizePatterns,normalizeSlots,optionalSlots,slotNames} from './outfits.js'
import {cleanShapes} from './shapes.js'

const storageKey = 'elsewhere-avatar-v1'
const hexPattern = /^#[0-9a-f]{6}$/i
const namePattern = /^[A-Za-z0-9_]{1,40}$/
const colorKeys = ['skin','hair','iris']
const maxDyedRoles = 32
export const maxSavedLooks = 12
export const maxLookNameLength = 32

export const createProfileFromPreset = (catalog,preset) => ({
  version:1,
  rig:catalog.rig,
  active:{
    slots:normalizeSlots(preset.slots),
    colors:{...preset.colors},
    dyes:{},
    shapes:{},
    underwear:{...defaultUnderwear}
  },
  looks:[]
})

export const createDefaultProfile = catalog => {
  const fallback = catalog.presets[0]
  const preset = catalog.presets.find(item => item.id === catalog.defaultPreset) ?? fallback
  return createProfileFromPreset(catalog,preset)
}

// An empty optional slot stays empty. A missing item is remembered in
// `missing` so it returns once the catalog has it again, and a missing
// outer bottom never turns into a default pair of shorts.
const cleanSlots = (rawSlots,fallbackSlots,itemIndex,missing) => {
  const slots = {}
  const raw = normalizeSlots(rawSlots ?? {})
  for (const slot of slotNames) {
    const requested = raw[slot] === null || raw[slot] === undefined ? missing[slot] ?? raw[slot] : raw[slot]
    const isOptional = optionalSlots.includes(slot)
    const isLeftEmpty = isOptional && (requested === null || requested === undefined)
    const isKnown = itemIndex[slot].some(item => item.id === requested)
    if (isKnown || isLeftEmpty) {
      slots[slot] = requested ?? null
      delete missing[slot]
      continue
    }
    const isLost = typeof requested === 'string' && namePattern.test(requested)
    if (isLost) missing[slot] = requested
    slots[slot] = slot === 'bottom' && isLost ? null : fallbackSlots[slot] ?? null
  }
  // Older saves remembered separates under a dress. Those were not worn.
  if (slots.dress) slots.bottom = null
  return slots
}

const cleanMissing = rawMissing => Object.fromEntries(
  Object.entries(rawMissing ?? {}).filter(([slot,id]) =>
    slotNames.includes(slot) && typeof id === 'string' && namePattern.test(id))
)

const cleanColors = (rawColors,fallbackColors) => {
  const colors = {}
  for (const key of colorKeys) {
    const requested = rawColors?.[key]
    const isValid = typeof requested === 'string' && hexPattern.test(requested)
    colors[key] = isValid ? requested.toLowerCase() : fallbackColors[key]
  }
  const right = cleanHex(rawColors?.irisRight,null)
  if (right) colors.irisRight = right
  return colors
}

const cleanHex = (requested,fallback) => {
  const isValid = typeof requested === 'string' && hexPattern.test(requested)
  return isValid ? requested.toLowerCase() : fallback
}

const cleanUnderwear = rawUnderwear => {
  const requestedPattern = rawUnderwear?.pattern
  const isKnownPattern = underwearPatterns.includes(requestedPattern)
  return {
    pattern:isKnownPattern ? requestedPattern : defaultUnderwear.pattern,
    color:cleanHex(rawUnderwear?.color,defaultUnderwear.color),
    accent:cleanHex(rawUnderwear?.accent,defaultUnderwear.accent)
  }
}

const cleanRoles = rawRoles => {
  const roles = {}
  const entries = Object.entries(rawRoles ?? {}).slice(0,maxDyedRoles)
  for (const [role,hex] of entries) {
    const isValid = namePattern.test(role) && typeof hex === 'string' && hexPattern.test(hex)
    if (isValid) roles[role] = hex.toLowerCase()
  }
  return roles
}

const cleanPatternRoles = rawRoles => {
  const roles = {}
  const entries = Object.entries(rawRoles ?? {}).slice(0,maxDyedRoles)
  for (const [role,entry] of entries) {
    if (!namePattern.test(role) || !entry || typeof entry !== 'object') continue
    const pattern = garmentPatterns.includes(entry.pattern) ? entry.pattern : 'solid'
    if (pattern === 'solid') continue
    roles[role] = {
      pattern,
      tint:cleanHex(entry.tint,'#ffffff')
    }
  }
  return roles
}

const cleanPatterns = (rawPatterns,itemIndex) => {
  const patterns = {}
  for (const slot of clothingSlots) {
    const rawItems = rawPatterns?.[slot]
    if (!rawItems || typeof rawItems !== 'object') continue
    const items = {}
    for (const [itemId,rawRoles] of Object.entries(rawItems)) {
      const isKnown = itemIndex[slot].some(item => item.id === itemId)
      if (!isKnown) continue
      const cleaned = cleanPatternRoles(rawRoles)
      if (Object.keys(cleaned).length) items[itemId] = cleaned
    }
    if (Object.keys(items).length) patterns[slot] = items
  }
  return patterns
}

const cleanDyes = (rawDyes,itemIndex) => {
  const dyes = {}
  for (const slot of clothingSlots) {
    const rawItems = rawDyes?.[slot]
    if (!rawItems || typeof rawItems !== 'object') continue
    const items = {}
    const entries = Object.entries(rawItems)
    for (const [itemId,rawRoles] of entries) {
      const isKnown = itemIndex[slot].some(item => item.id === itemId)
      if (isKnown) items[itemId] = cleanRoles(rawRoles)
    }
    dyes[slot] = items
  }
  return dyes
}

const readStored = () => {
  try {
    return JSON.parse(localStorage.getItem(storageKey))
  } catch (error) {
    console.warn('Unable to read the saved look',error)
  }
  return null
}

// Anything unreadable falls back to the default look. A save from
// a newer version is left alone so it is never overwritten.
export const readProfile = catalog => {
  const fallback = createDefaultProfile(catalog)
  const stored = readStored()
  const isObject = stored && typeof stored === 'object'
  if (!isObject) return fallback
  const isFuture = stored.version > 1
  if (isFuture) return fallback
  const isCurrent = stored.version === 1 && stored.active
  if (!isCurrent) return fallback
  const itemIndex = buildItemIndex(catalog)
  const defaults = fallback.active
  fallback.active = cleanAppearance(stored.active,defaults,itemIndex)
  fallback.looks = cleanLooks(stored.looks,defaults,itemIndex)
  return fallback
}

const cleanAppearance = (raw,defaults,itemIndex) => {
  const missing = cleanMissing(raw.missing)
  const isPreLegwear = raw.slots?.tights === undefined
  const upgrade = styles => isPreLegwear ? migrateLegwearStyle(styles) : styles
  const patterns = cleanPatterns(upgrade(normalizePatterns(raw.patterns)),itemIndex)
  const appearance = {
    slots:cleanSlots(raw.slots,defaults.slots,itemIndex,missing),
    colors:cleanColors(raw.colors,defaults.colors),
    dyes:cleanDyes(upgrade(normalizeDyes(raw.dyes)),itemIndex),
    shapes:cleanShapes(raw.shapes),
    underwear:cleanUnderwear(raw.underwear)
  }
  if (Object.keys(patterns).length) appearance.patterns = patterns
  if (Object.keys(missing).length) appearance.missing = missing
  return appearance
}

const cleanLooks = (rawLooks,defaults,itemIndex) => {
  const isList = Array.isArray(rawLooks)
  if (!isList) return []
  const looks = []
  const ids = new Set()
  for (const raw of rawLooks) {
    const name = typeof raw?.name === 'string' ? raw.name.trim().slice(0,maxLookNameLength) : ''
    const isValid = name && typeof raw.id === 'string' && raw.id.length <= 64 && !ids.has(raw.id)
    const hasAppearance = raw?.appearance && typeof raw.appearance === 'object'
    if (!isValid || !hasAppearance) continue
    const appearance = cleanAppearance(raw.appearance,defaults,itemIndex)
    // Looks saved before scopes existed applied everything.
    const scope = raw.scope === 'outfit' ? 'outfit' : 'full'
    const includesHair = scope === 'full' || raw.includesHair === true
    const isFavorite = raw.isFavorite === true
    looks.push({id:raw.id,name,appearance,scope,includesHair,isFavorite})
    ids.add(raw.id)
    const isFull = looks.length === maxSavedLooks
    if (isFull) break
  }
  return looks
}

export const writeProfile = profile => {
  const stored = readStored()
  const isFuture = stored?.version > 1
  if (isFuture) return false
  try {
    localStorage.setItem(storageKey,JSON.stringify(profile))
    return true
  } catch (error) {
    console.warn('Unable to save the look',error)
  }
  return false
}
