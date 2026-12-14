// What a player can do with a placed object. Each option is
// {id, label, icon}. An empty list means the object is just decor.

const couchWords = /\b(sofa|couch|loveseat|settee|daybed|futon|sectional)s?\b/
const bedWords = /\b(bed|cot|bunk|hammock|mattress)s?\b/
const seatWords = /\b(chair|stool|bench|recliner|armchair|ottoman|pew|throne)s?\b/

const wardrobePattern = /dresser|wardrobe/i
const wardrobeOption = {id:'wardrobe',label:'Change outfit',icon:'hanger'}
const sitOption = {id:'sit',label:'Sit',icon:'sit'}
const lieOption = {id:'lie',label:'Lie down',icon:'lie'}

const getSeatOptions = name => {
  const isCouch = couchWords.test(name)
  const isBed = bedWords.test(name)
  const isSeat = seatWords.test(name)
  if (isCouch) return [sitOption,lieOption]
  if (isBed) return [lieOption,sitOption]
  if (isSeat) return [sitOption]
  return []
}

const getLightOptions = (record,lights,night) => {
  const light = lights.getLight(record)
  if (!light) return []
  const isLit = lights.isLit(record,night)
  const isFire = light.kind === 'fire'
  const offLabel = isFire ? 'Put out' : 'Turn off'
  const onLabel = isFire ? 'Light' : 'Turn on'
  if (isLit) return [{id:'light-off',label:offLabel,icon:'light-off'}]
  return [{id:'light-on',label:onLabel,icon:'light-on'}]
}

// Only real furniture opens the fitting room. A photo pinned to a
// dresser mirror is a decoration, not a place to change clothes.
export const isWardrobeRecord = record => {
  const asset = record?.asset
  if (!asset) return false
  const isFurniture = asset.category === 'furniture'
  const hasWardrobeName = wardrobePattern.test(asset.name || '')
  return isFurniture && hasWardrobeName
}

// The first option is the main action. It is what a single tap
// or the E key does.
export const getInteractions = (record,context) => {
  const name = String(record.asset?.name ?? '').toLowerCase()
  const wardrobeOptions = isWardrobeRecord(record) ? [wardrobeOption] : []
  const lightOptions = getLightOptions(record,context.lights,context.night)
  const seatOptions = getSeatOptions(name)
  return [...wardrobeOptions,...lightOptions,...seatOptions]
}

export const getDoorInteractions = entry => {
  const isGarage = entry.port.kind === 'garage'
  const noun = isGarage ? 'garage' : 'door'
  if (entry.open) return [{id:'door',label:`Close ${noun}`,icon:'door-close'}]
  return [{id:'door',label:`Open ${noun}`,icon:'door-open'}]
}

// Applies a light option. Seats and doors are handled by the game.
export const applyLightOption = (record,optionId,lights) => {
  const isOn = optionId === 'light-on'
  const schedule = isOn ? 'always' : 'off'
  lights.edit(record,{schedule})
}
