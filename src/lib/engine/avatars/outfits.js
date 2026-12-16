// Pure outfit rules: which positions exist, what a choice replaces and
// what a saved outfit carries. No Three.js, no storage.

export const clothingSlots = ['dress','top','bottom','feet','hosiery','tights','legLeft','legRight','hands','hat','accessory','neck','earrings']
export const clothesSlots = ['dress','top','bottom','tights','hosiery','legLeft','legRight','feet']
export const extrasSlots = ['hat','accessory','earrings','neck','hands']
export const slotNames = [...clothingSlots,'fringe','hair']
// Outer bottoms may be empty. The fitted base underneath never is.
export const optionalSlots = ['dress','bottom','feet','hosiery','tights','legLeft','legRight','hands','hat','accessory','neck','earrings']

export const slotLabels = {
  dress:'Dress',top:'Top',bottom:'Bottoms',feet:'Shoes',hosiery:'Socks',tights:'Tights',legLeft:'Left leg',legRight:'Right leg',hands:'Gloves',
  hat:'Hat',accessory:'Hair accessory',neck:'Necklace',earrings:'Earrings',hair:'Hair',fringe:'Fringe'
}

// Duplicate shoes no longer offered. Saves and starter looks that wear
// one still load it.
export const retiredShoes = new Set(['Feet_Pearl_Bow','Feet_Punk_Lace','Feet_Candy','Feet_Petal','Feet_Nocturne'])

const earringIds = new Set(['Accessory_Star_Drops','Accessory_Nova_Drops','Accessory_Heart_Drops'])
const neckIds = new Set(['Accessory_Velvet_Bow','Accessory_Ruby_Drops'])
const headAccessories = new Set(['Accessory_Star_Cap','Accessory_Pearl_Band'])

export const isHeadAccessory = id => headAccessories.has(id)

// Earrings and neck pieces used to share the one accessory slot.
export const getAccessorySlot = id => {
  if (earringIds.has(id)) return 'earrings'
  if (neckIds.has(id)) return 'neck'
  return 'accessory'
}

// Socks and leg accessories used to ship inside the shoe or hosiery
// model. The manifest lists which separate pieces each old model held.
let legacyBundles = {}
export const setLegacyLegwear = bundles => { legacyBundles = bundles ?? {} }
const legSlots = ['hosiery','legLeft','legRight']
const legIds = {legLeft:'_L',legRight:'_R'}

// Copies the bundled pieces of an old shoe or hosiery id into any leg
// slot the save never mentioned. A saved None is null, so it stays.
const migrateLegwear = slots => {
  const next = {...slots}
  const oldHosiery = legacyBundles[next.hosiery]
  if (oldHosiery) next.hosiery = oldHosiery.hosiery ?? null
  for (const bundle of [oldHosiery,legacyBundles[next.feet]]) {
    if (!bundle) continue
    for (const slot of legSlots) {
      if (next[slot] === undefined && bundle[slot]) next[slot] = bundle[slot]
    }
  }
  for (const slot of legSlots) if (next[slot] === undefined) next[slot] = null
  if (next.tights === undefined) next.tights = null
  return next
}

// Copies garment dyes and patterns from the old model to its new pieces
// without replacing anything chosen since. Only for saves that predate
// the separate leg slots.
export const migrateLegwearStyle = styles => {
  const next = {...styles}
  const copy = (fromSlot,fromId,bundle) => {
    const source = styles?.[fromSlot]?.[fromId]
    if (!source || !bundle) return
    for (const slot of legSlots) {
      const id = bundle[slot]
      if (!id || next[slot]?.[id]) continue
      next[slot] = {...next[slot],[id]:source}
    }
  }
  for (const [id,bundle] of Object.entries(legacyBundles)) {
    copy('feet',id,bundle)
    copy('hosiery',id,bundle)
  }
  return next
}

// Older catalogs and saves keep every extra under `accessory`.
export const normalizeSlots = slots => {
  const id = slots?.accessory
  const target = id ? getAccessorySlot(id) : 'accessory'
  const base = migrateLegwear(slots ?? {})
  if (target === 'accessory') return base
  return {...base,accessory:null,[target]:base[target] ?? id}
}

export const normalizeDyes = dyes => {
  const moved = {...(dyes ?? {})}
  for (const [id,roles] of Object.entries(dyes?.accessory ?? {})) {
    const target = getAccessorySlot(id)
    if (target === 'accessory') continue
    moved[target] = {...moved[target],[id]:roles}
  }
  return moved
}

export const normalizePatterns = patterns => {
  if (!patterns || typeof patterns !== 'object') return {}
  const moved = {...patterns}
  for (const [id,roles] of Object.entries(patterns?.accessory ?? {})) {
    const target = getAccessorySlot(id)
    if (target === 'accessory') continue
    moved[target] = {...moved[target],[id]:roles}
  }
  return moved
}

// Returns the new slots plus the pieces the choice took off, so the
// player can be told about anything beyond the one they tapped.
export const wearItem = (current,slot,itemId,defaultTop) => {
  const slots = {...current}
  const removed = []
  const clear = name => {
    if (!slots[name]) return
    removed.push({slot:name,id:slots[name]})
    slots[name] = null
  }
  if (slot === 'dress' && itemId) {
    clear('bottom')
    if (!current.dress) removed.push({slot:'top',id:current.top})
  }
  const isSeparate = slot === 'top' || slot === 'bottom'
  if (isSeparate && itemId && current.dress) {
    clear('dress')
    // The top under a dress is only a preference. A dress never leaves a bottom.
    if (slot === 'top') slots.bottom = null
    if (slot === 'bottom') slots.top = slots.top ?? defaultTop
  }
  if (slot === 'dress' && !itemId) slots.top = slots.top ?? defaultTop
  const wantsHighBun = slot === 'hair' && itemId === 'Hair_Bun'
  if (wantsHighBun || (slot === 'accessory' && isHeadAccessory(itemId))) clear('hat')
  if (slot === 'hat' && itemId && isHeadAccessory(slots.accessory)) clear('accessory')
  slots[slot] = itemId
  return {slots,removed:removed.filter(entry => entry.id)}
}

const clone = value => structuredClone(value)

export const applyClothing = (active,slots) => {
  const next = {...active.slots}
  const wanted = normalizeSlots(slots)
  for (const slot of clothingSlots) {
    // A dress keeps the player's top preference for later.
    if (slot === 'top' && wanted.dress) continue
    next[slot] = wanted[slot] ?? null
  }
  active.slots = next
}

// An outfit changes clothes and, if saved that way, hair. A full look
// changes everything about the character.
export const applyLook = (active,look) => {
  const saved = look.appearance
  if (look.scope === 'full') return clone(saved)
  const next = clone(active)
  applyClothing(next,saved.slots)
  next.underwear = clone(saved.underwear)
  for (const slot of clothingSlots) {
    const id = next.slots[slot]
    if (!id) continue
    const dyes = saved.dyes?.[slot]?.[id]
    next.dyes[slot] = {...next.dyes[slot]}
    if (dyes) next.dyes[slot][id] = clone(dyes)
    else delete next.dyes[slot][id]
    const patterns = saved.patterns?.[slot]?.[id]
    if (patterns) {
      next.patterns = next.patterns ?? {}
      next.patterns[slot] = {...next.patterns[slot],[id]:clone(patterns)}
    } else if (next.patterns?.[slot]?.[id]) {
      next.patterns[slot] = {...next.patterns[slot]}
      delete next.patterns[slot][id]
    }
  }
  if (!look.includesHair) return next
  next.slots.hair = saved.slots.hair
  next.slots.fringe = saved.slots.fringe
  next.colors.hair = saved.colors.hair
  return next
}

// Key order, empty records and null entries do not change what is worn.
const canonical = value => {
  if (!value || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(canonical)
  const entries = Object.keys(value).sort().map(key => [key,canonical(value[key])])
  const isEmpty = item => item === null || item === undefined || (typeof item === 'object' && !Object.keys(item).length)
  return Object.fromEntries(entries.filter(([,item]) => !isEmpty(item)))
}

export const isSameAppearance = (first,second) =>
  JSON.stringify(canonical(first)) === JSON.stringify(canonical(second))

export const isWearingLook = (active,look) => isSameAppearance(applyLook(active,look),active)
