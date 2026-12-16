export type WardrobeTab = 'looks' | 'face' | 'hair' | 'body' | 'clothes' | 'extras'
export type SheetLevel = 'peek' | 'browse' | 'library'

export type PatternChannel = 'pattern' | 'color1' | 'color2'

// What has replaced the browsing rows while one thing is being edited.
export type WardrobeDetail =
  | { kind: 'item'; slot: string; itemId: string; region: string | null; channel: PatternChannel }
  | { kind: 'underwear'; zone: 'fabric' | 'trim'; channel: PatternChannel }
  | null

export interface DyeRole {
  role: string
  label: string
  color: string
  original: string
  pattern: string
  tint: string
}

export interface WardrobeItem {
  id: string
  label: string
  presetId?: string
}

export interface WardrobePreset {
  id: string
  label: string
  file: string
  slots: Record<string, string | null>
  colors: Record<string, string>
}

export interface WardrobeCatalog {
  defaultPreset: string
  presets: WardrobePreset[]
}

export interface SavedLook {
  id: string
  name: string
  appearance: any
  scope: 'outfit' | 'full'
  includesHair: boolean
  isFavorite: boolean
}

export interface ThumbRequest {
  id: string
  crop: string
  appearance: any
}

export interface Thumb {
  key: string
  url: string
}

export const wardrobeTabs: { id: WardrobeTab; label: string; icon: string }[] = [
  { id: 'looks', label: 'Looks', icon: 'Looks' },
  { id: 'face', label: 'Face', icon: 'Face' },
  { id: 'hair', label: 'Hair', icon: 'Hair' },
  { id: 'body', label: 'Body', icon: 'Body' },
  { id: 'clothes', label: 'Clothes', icon: 'Studio hanger' },
  { id: 'extras', label: 'Extras', icon: 'Extras' }
]

export const collections: Record<WardrobeTab, { id: string; label: string }[]> = {
  looks: [
    { id: 'starters', label: 'Starters' },
    { id: 'saved', label: 'Saved' }
  ],
  face: [
    { id: 'eyes', label: 'Eyes' },
    { id: 'features', label: 'Features' },
    { id: 'skin', label: 'Skin' }
  ],
  hair: [
    { id: 'style', label: 'Styles' },
    { id: 'fringe', label: 'Fringe' }
  ],
  body: [
    { id: 'shape', label: 'Shape' },
    { id: 'skin', label: 'Skin' }
  ],
  clothes: [
    { id: 'wearing', label: 'Wearing' },
    { id: 'dress', label: 'Dresses' },
    { id: 'top', label: 'Tops' },
    { id: 'bottom', label: 'Bottoms' },
    { id: 'feet', label: 'Shoes' },
    { id: 'hosiery', label: 'Socks' },
    { id: 'tights', label: 'Tights' },
    { id: 'legLeft', label: 'Left leg' },
    { id: 'legRight', label: 'Right leg' },
    { id: 'underwear', label: 'Underwear' }
  ],
  extras: [
    { id: 'wearing', label: 'Wearing' },
    { id: 'hat', label: 'Hats' },
    { id: 'accessory', label: 'Hair clips' },
    { id: 'earrings', label: 'Earrings' },
    { id: 'neck', label: 'Necklaces' },
    { id: 'hands', label: 'Gloves' }
  ]
}

// Swatches always carry a readable name, so color is never the only cue.
export const skinTones = ['#ffe0c8', '#ffd0b0', '#ffbe98', '#e9a77f', '#c88a62', '#a56a45', '#7d4a2e', '#55301f']
export const hairColors = ['#2a2337', '#34263d', '#502932', '#7c4038', '#a8643c', '#d9a86a', '#f1dfa6', '#dbd7f1', '#efacce', '#b94c6b', '#6eaeef', '#5bbd8a']
export const eyeColors = ['#304eb1', '#3288bd', '#197e7f', '#5aa469', '#9e4631', '#73549d', '#ab395e', '#3d3a3a']
export const underwearColors = ['#f4b8cf', '#ffffff', '#2a2337', '#2f3b63', '#b8a4e3', '#9fd6c2', '#ffe08a', '#e05a7a']
export const dyeColors = ['#151420', '#faf7f3', '#9496a3', '#3a3444', '#763147', '#ec75aa', '#b2a1e1', '#4d6387', '#83b5a3', '#d7ae65']

export const colorNames: Record<string, string> = {
  '#ffe0c8': 'Porcelain', '#ffd0b0': 'Cream', '#ffbe98': 'Peach', '#e9a77f': 'Honey', '#c88a62': 'Tan', '#a56a45': 'Bronze', '#7d4a2e': 'Umber', '#55301f': 'Espresso',
  '#2a2337': 'Ink', '#34263d': 'Plum black', '#502932': 'Mahogany', '#7c4038': 'Auburn', '#a8643c': 'Copper', '#d9a86a': 'Honey blond', '#f1dfa6': 'Butter', '#dbd7f1': 'Lavender silver', '#efacce': 'Blossom', '#b94c6b': 'Raspberry', '#6eaeef': 'Sky', '#5bbd8a': 'Mint green',
  '#304eb1': 'Cobalt', '#3288bd': 'Ocean', '#197e7f': 'Teal', '#5aa469': 'Fern', '#9e4631': 'Chestnut', '#73549d': 'Violet', '#ab395e': 'Rose', '#3d3a3a': 'Charcoal',
  '#f4b8cf': 'Pink', '#ffffff': 'White', '#2f3b63': 'Navy', '#b8a4e3': 'Lilac', '#9fd6c2': 'Mint', '#ffe08a': 'Lemon', '#e05a7a': 'Coral',
  '#151420': 'Black', '#faf7f3': 'Ivory', '#9496a3': 'Silver', '#3a3444': 'Graphite', '#763147': 'Wine', '#ec75aa': 'Bubblegum', '#b2a1e1': 'Iris', '#4d6387': 'Denim', '#83b5a3': 'Sage', '#d7ae65': 'Gold'
}

export const nameColor = (hex: string) => colorNames[hex?.toLowerCase()] ?? "Custom color"

export const patternLabels: Record<string, string> = {
  solid: 'Solid',
  stripes: 'Stripes',
  plaid: 'Plaid',
  dots: 'Polka',
  gingham: 'Gingham',
  diagonal: 'Twill',
  knit: 'Knit'
}

class WardrobeState {
  isOpen = $state(false)
  isLoading = $state(false)
  isDirty = $state(false)
  statusText = $state('')
  showSessionFallback = $state(false)

  canUndo = $state(false)
  canRedo = $state(false)

  activeTab = $state<WardrobeTab>('clothes')
  collection = $state<Record<WardrobeTab, string>>({
    looks: 'starters',
    face: 'eyes',
    hair: 'style',
    body: 'shape',
    clothes: 'wearing',
    extras: 'wearing'
  })
  level = $state<SheetLevel>('browse')
  detail = $state<WardrobeDetail>(null)
  eyesTool = $state<'shape' | 'color' | 'tune'>('shape')
  hairTool = $state<'browse' | 'color'>('browse')
  query = $state('')
  isSearching = $state(false)
  isEyeLinked = $state(true)
  eyeSide = $state<'left' | 'right'>('left')
  recentColors = $state<string[]>([])

  // A short line about something the choice changed beyond the tapped piece.
  notice = $state('')
  failedKey = $state('')

  isHeadwearHidden = $state(true)
  hasHeadwear = $state(false)
  lightingLabel = $state('Lighting: Studio Soft')

  discardOpen = $state(false)
  isSaveDialogOpen = $state(false)
  renameLookId = $state<string | null>(null)

  catalog = $state.raw<WardrobeCatalog | null>(null)
  itemIndex = $state.raw<Record<string, WardrobeItem[]>>({})
  profile = $state.raw<any>(null)
  dyeRoles = $state.raw<DyeRole[]>([])
  thumbs = $state.raw<Record<string, Thumb>>({})
  revision = $state(0)

  // Bound DOM elements for camera framing & turntable pointer capture
  stageEl = $state.raw<HTMLDivElement | null>(null)
  topEl = $state.raw<HTMLDivElement | null>(null)
  trayEl = $state.raw<HTMLDivElement | null>(null)

  // Controller hooks
  onClose: () => void = () => {}
  onConfirmDiscard: () => void = () => {}
  onApply: () => void = () => {}
  onApplySession: () => void = () => {}
  onUndo: () => void = () => {}
  onRedo: () => void = () => {}
  onSelectTab: (tab: WardrobeTab) => void = () => {}
  onSelectCollection: (id: string) => void = () => {}
  onChooseLook: (preset: WardrobePreset) => void = () => {}
  onChooseItem: (slot: string, itemId: string | null) => void = () => {}
  onEditItem: (slot: string) => void = () => {}
  onEditUnderwear: () => void = () => {}
  onSelectRegion: (role: string) => void = () => {}
  onBack: () => void = () => {}
  onWearLook: (look: SavedLook) => void = () => {}
  onSaveLook: (name: string, scope: 'outfit' | 'full', includesHair: boolean) => void = () => {}
  onUpdateLook: (id: string, change: Partial<SavedLook> | 'appearance') => void = () => {}
  onDuplicateLook: (id: string) => void = () => {}
  onRemoveLook: (id: string) => void = () => {}
  onPreviewColor: (key: string, hex: string) => void = () => {}
  onPreviewDye: (slot: string, itemId: string, role: string, hex: string) => void = () => {}
  onPreviewPattern: (slot: string, itemId: string, role: string, pattern: string, tint?: string) => void = () => {}
  onResetDye: (slot: string, itemId: string, role: string | null) => void = () => {}
  onPreviewUnderwear: (change: Record<string, string>) => void = () => {}
  onResetUnderwear: () => void = () => {}
  onChooseEyeShape: (preset: { Almond: number; Upturn: number }) => void = () => {}
  onPreviewShape: (key: string, value: number) => void = () => {}
  onResetShapes: (keys: string[]) => void = () => {}
  onCommitEdit: () => void = () => {}
  onCancelEdit: () => void = () => {}
  onCycleLighting: () => void = () => {}
  onReactPose: () => void = () => {}
  onToggleHeadwear: () => void = () => {}
  onRequestThumbs: (list: ThumbRequest[]) => void = () => {}

  // Favorites are offered from the game menu while the studio is closed.
  onReadFavorites: () => Promise<SavedLook[]> = async () => []
  onWearFavorite: (id: string) => Promise<(() => void) | null> = async () => null
}

export const wardrobeState = new WardrobeState()
