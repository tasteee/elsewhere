import {buildItemIndex,clothingSlots,defaultUnderwear,optionalSlots,slotNames,underwearPatterns} from './wardrobe.js'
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
    slots:{...preset.slots},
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

const cleanSlots = (rawSlots,fallbackSlots,itemIndex) => {
  const slots = {}
  for (const slot of slotNames) {
    const requested = rawSlots?.[slot]
    const isOptional = optionalSlots.includes(slot)
    const isLeftEmpty = isOptional && requested === null
    const isKnown = itemIndex[slot].some(item => item.id === requested)
    const isValid = isKnown || isLeftEmpty
    const fallback = fallbackSlots[slot] ?? null
    slots[slot] = isValid ? requested : fallback
  }
  return slots
}

const cleanColors = (rawColors,fallbackColors) => {
  const colors = {}
  for (const key of colorKeys) {
    const requested = rawColors?.[key]
    const isValid = typeof requested === 'string' && hexPattern.test(requested)
    colors[key] = isValid ? requested.toLowerCase() : fallbackColors[key]
  }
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

const cleanAppearance = (raw,defaults,itemIndex) => ({
  slots:cleanSlots(raw.slots,defaults.slots,itemIndex),
  colors:cleanColors(raw.colors,defaults.colors),
  dyes:cleanDyes(raw.dyes,itemIndex),
  shapes:cleanShapes(raw.shapes),
  underwear:cleanUnderwear(raw.underwear)
})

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
    looks.push({id:raw.id,name,appearance})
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
