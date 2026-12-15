/** @type {typeof import('../../../../public/avatars/v1/hair/manifest.json') | undefined} */
let manifest

export const loadHairManifest = async () => {
  if (manifest) return
  const response = await fetch(new URL('./avatars/v1/hair/manifest.json',document.baseURI))
  if (!response.ok) throw new Error('Hair manifest is missing')
  manifest = await response.json()
}

export const getHairStyles = () => manifest?.styles ?? []
export const getHairStyle = id => getHairStyles().find(style => style.id === id)
export const getHairFront = id => manifest?.fronts.find(front => front.id === id)

export const getFrontChoices = styleId => {
  const style = getHairStyle(styleId)
  return (style?.fronts ?? []).map(getHairFront).filter(front => front !== undefined)
}

export const getHairPortrait = item => new URL(
  './avatars/v1/hair/' + item.thumbnail,document.baseURI
).href

const headAccessories = new Set(['Accessory_Star_Cap','Accessory_Pearl_Band'])
export const isHeadAccessory = id => headAccessories.has(id)
export const hasHeadwear = slots => Boolean(slots.hat || isHeadAccessory(slots.accessory))

export const withoutHeadwear = slots => ({
  ...slots,hat:null,accessory:isHeadAccessory(slots.accessory) ? null : slots.accessory
})

// Use the existing authored pairing for each headpiece. Only the worn
// projection changes, so taking it off restores the player's preferences.
export const resolveStudioHair = (catalog,worn,style) => {
  if (hasHeadwear(worn)) {
    const preset = catalog.presets.find(({slots}) => worn.hat
      ? slots.hat === worn.hat : slots.accessory === worn.accessory)
    const {hair,fringe} = preset.slots
    const accessory = worn.hat && isHeadAccessory(worn.accessory) ? null : worn.accessory
    return {slots:{...worn,hair,fringe,accessory},hideCrown:false}
  }
  const front = getFrontChoices(style.id).find(item => item.preference === worn.fringe)
  return {
    slots:{...worn,hair:style.file ? style.id : null,fringe:front?.id ?? style.defaultFront ?? null},
    hideCrown:true
  }
}

export const matchesHairRig = catalog => catalog.rig === manifest?.rig
  && catalog.presets.find(preset => preset.id === catalog.defaultPreset)?.sha256 === manifest?.trackSha256

