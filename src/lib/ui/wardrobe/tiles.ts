import { applyClothing, applyLook, clothingSlots, isSameAppearance, isWearingLook, optionalSlots, slotLabels } from '../../engine/avatars/outfits.js'
import { defaultUnderwear, getWornSlots, underwearPatterns } from '../../engine/avatars/wardrobe.js'
import { getFrontChoices, getHairStyle } from '../../engine/avatars/hair.js'
import { eyeShapes, eyeTilt, shapeControls } from '../../engine/avatars/shapes.js'
import { maxSavedLooks } from '../../engine/avatars/profile.js'
import { patternLabels, wardrobeState, type SavedLook, type ThumbRequest } from '../../state/wardrobe.svelte'

export interface Tile {
  id: string
  label: string
  // The full name announced to assistive technology.
  description?: string
  selected?: boolean
  // A selected tile with an editor opens it on the next tap.
  canEdit?: boolean
  isAction?: boolean
  isFavorite?: boolean
  icon?: string
  value?: string
  failed?: boolean
  thumb?: Omit<ThumbRequest, 'id'>
  onPick: () => void
}

const faceKeys = new Set(['FaceWidth', 'Chin'])
export const faceControls = shapeControls.filter((control: any) => faceKeys.has(control.key))
export const bodyControls = shapeControls.filter((control: any) => !faceKeys.has(control.key))
export const allControls = [...shapeControls, eyeTilt] as { key: string; label: string; min?: number; max: number }[]

// Proportions read as a share of their range, with the starting shape at zero.
export const formatShape = (value: number, max: number) => {
  const share = Math.round((value / max) * 100)
  return share > 0 ? `+${share}` : String(share)
}

const emptySlots = () => Object.fromEntries(clothingSlots.map(slot => [slot, null]))

// A portrait of one thing: the player's own face, hair and shape with
// nothing else on that could hide it.
const portrait = (active: any, slots: Record<string, string | null> = {}, change: any = {}) => ({
  ...active,
  missing: undefined,
  dyes: {},
  slots: { ...emptySlots(), hair: active.slots.hair, fringe: active.slots.fringe, ...slots },
  ...change
})

// Head tiles keep the current top so the character is not bare in them.
const headPortrait = (active: any, slots: Record<string, string | null> = {}, change: any = {}) => {
  const worn = getWornSlots(active.slots)
  return portrait(active, { dress: worn.dress ?? null, top: worn.top ?? null, ...slots }, { dyes: active.dyes, ...change })
}

const lookTiles = (active: any): Tile[] => {
  const catalog = wardrobeState.catalog!
  if (wardrobeState.collection.looks === 'starters') {
    return catalog.presets.map(preset => {
      const next = structuredClone(active)
      applyClothing(next, preset.slots)
      return {
        id: preset.id,
        label: preset.label,
        selected: isSameAppearance(next.slots, active.slots),
        thumb: { crop: 'look', appearance: next },
        onPick: () => wardrobeState.onChooseLook(preset)
      }
    })
  }
  const looks: SavedLook[] = wardrobeState.profile.looks
  const saved: Tile[] = [...looks]
    .sort((first, second) => Number(second.isFavorite) - Number(first.isFavorite))
    .map(look => {
      const next = applyLook(active, look)
      const selected = isWearingLook(active, look)
      const openActions = () => (wardrobeState.detail = { kind: 'look', lookId: look.id, view: 'actions' })
      return {
        id: look.id,
        label: look.name,
        description: `${look.name}, ${look.scope === 'full' ? 'full look' : 'outfit'}`,
        selected,
        canEdit: true,
        isFavorite: look.isFavorite,
        thumb: { crop: 'look', appearance: next },
        onPick: () => {
          if (selected) return openActions()
          wardrobeState.onWearLook(look)
          openActions()
        }
      }
    })
  if (looks.length >= maxSavedLooks) return saved
  const save: Tile = {
    id: 'save-look',
    label: 'Save look',
    icon: 'Plus',
    isAction: true,
    onPick: () => (wardrobeState.isSaveDialogOpen = true)
  }
  return [save, ...saved]
}

const shapeTile = (active: any, control: { key: string; label: string; max: number }, crop: string): Tile => {
  const value = active.shapes[control.key] ?? 0
  return {
    id: control.key,
    label: control.label,
    value: formatShape(value, control.max),
    description: `Adjust ${control.label}, ${formatShape(value, control.max)}`,
    thumb: { crop, appearance: headPortrait(active) },
    onPick: () => wardrobeState.onAdjust(control.key)
  }
}

const faceTiles = (active: any): Tile[] => {
  if (wardrobeState.collection.face === 'features') {
    return faceControls.map((control: any) => shapeTile(active, control, 'face'))
  }
  const shapes: Tile[] = eyeShapes.map(preset => ({
    id: preset.label,
    label: preset.label,
    selected:
      preset.Almond === (active.shapes.Almond ?? 0) && preset.Upturn === (active.shapes.Upturn ?? 0),
    thumb: {
      crop: 'eyes',
      appearance: headPortrait(active, {}, { shapes: { ...active.shapes, Almond: preset.Almond, Upturn: preset.Upturn } })
    },
    onPick: () => wardrobeState.onChooseEyeShape(preset)
  }))
  const tilt: Tile = {
    id: eyeTilt.key,
    label: 'Tilt',
    value: formatShape(active.shapes[eyeTilt.key] ?? 0, eyeTilt.max),
    icon: 'Edit',
    isAction: true,
    onPick: () => wardrobeState.onAdjust(eyeTilt.key)
  }
  return [...shapes, tilt]
}

const hairTiles = (active: any): Tile[] => {
  const isStyle = wardrobeState.collection.hair === 'style'
  const slot = isStyle ? 'hair' : 'fringe'
  const studio = getHairStyle(active.slots.hair)
  const fronts = getFrontChoices(active.slots.hair)
  const useStudioFronts = !isStyle && studio
  const items = useStudioFronts
    ? fronts.map(front => ({ id: front.preference, label: front.label }))
    : wardrobeState.itemIndex[slot] ?? []
  const preferred = fronts.find(front => front.preference === active.slots.fringe)
    ?? fronts.find(front => front.id === studio?.defaultFront)
  const chosen = useStudioFronts ? preferred?.preference : active.slots[slot]
  return items.map(item => ({
    id: item.id,
    label: item.label,
    selected: chosen === item.id,
    failed: wardrobeState.failedKey === `${slot}:${item.id}`,
    thumb: { crop: 'hair', appearance: headPortrait(active, { [slot]: item.id }) },
    onPick: () => wardrobeState.onChooseItem(slot, item.id)
  }))
}

const underwearTiles = (active: any): Tile[] => {
  const underwear = active.underwear ?? defaultUnderwear
  return underwearPatterns.map(pattern => ({
    id: pattern,
    label: patternLabels[pattern] ?? pattern,
    description: `${patternLabels[pattern]} underwear`,
    selected: underwear.pattern === pattern,
    canEdit: true,
    thumb: { crop: 'underwear', appearance: portrait(active, {}, { underwear: { ...underwear, pattern } }) },
    onPick: () => {
      if (underwear.pattern === pattern) return wardrobeState.onEditUnderwear()
      wardrobeState.onPreviewUnderwear({ pattern })
      wardrobeState.onCommitEdit()
    }
  }))
}

const itemThumb = (active: any, slot: string, id: string) => {
  const dyes = active.dyes[slot]?.[id]
  return {
    crop: slot,
    appearance: portrait(active, { [slot]: id }, { dyes: dyes ? { [slot]: { [id]: dyes } } : {} })
  }
}

const wearingTiles = (active: any): Tile[] => {
  const worn = getWornSlots(active.slots)
  const pieces: Tile[] = clothingSlots
    .filter(slot => worn[slot])
    .map(slot => {
      const id = worn[slot] as string
      const item = wardrobeState.itemIndex[slot]?.find(entry => entry.id === id)
      const category = slotLabels[slot as keyof typeof slotLabels]
      return {
        id: `wearing-${slot}`,
        label: category,
        description: `Edit ${item?.label ?? ''} ${category}`,
        canEdit: true,
        thumb: itemThumb(active, slot, id),
        onPick: () => wardrobeState.onEditItem(slot)
      }
    })
  // The fitted base is always worn, even under a dress.
  const base: Tile = {
    id: 'wearing-underwear',
    label: 'Underwear',
    description: 'Edit underwear',
    canEdit: true,
    thumb: { crop: 'underwear', appearance: portrait(active) },
    onPick: () => wardrobeState.onEditUnderwear()
  }
  return [...pieces, base]
}

const clothesTiles = (active: any): Tile[] => {
  const slot = wardrobeState.collection.clothes
  if (slot === 'wearing') return wearingTiles(active)
  if (slot === 'underwear') return underwearTiles(active)
  const worn = getWornSlots(active.slots)[slot] ?? null
  const items: Tile[] = (wardrobeState.itemIndex[slot] ?? []).map(item => {
    const selected = worn === item.id
    const failed = wardrobeState.failedKey === `${slot}:${item.id}`
    return {
      id: item.id,
      label: item.label,
      description: `${item.label} ${slotLabels[slot as keyof typeof slotLabels].toLowerCase()}`,
      selected,
      canEdit: true,
      failed,
      thumb: itemThumb(active, slot, item.id),
      onPick: () => (selected ? wardrobeState.onEditItem(slot) : wardrobeState.onChooseItem(slot, item.id))
    }
  })
  if (!optionalSlots.includes(slot)) return items
  const none: Tile = {
    id: 'none',
    label: 'None',
    description: `No ${slotLabels[slot as keyof typeof slotLabels].toLowerCase()}`,
    icon: 'Clear',
    selected: !worn,
    onPick: () => wardrobeState.onChooseItem(slot, null)
  }
  return [none, ...items]
}

export const getTiles = (): Tile[] => {
  const active = wardrobeState.profile?.active
  if (!active || !wardrobeState.catalog) return []
  const tab = wardrobeState.activeTab
  if (tab === 'looks') return lookTiles(active)
  if (tab === 'face') return faceTiles(active)
  if (tab === 'hair') return hairTiles(active)
  if (tab === 'body') return bodyControls.map((control: any) => shapeTile(active, control, control.key))
  return clothesTiles(active)
}
