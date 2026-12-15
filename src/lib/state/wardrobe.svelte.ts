export type WardrobeTab = 'looks' | 'face' | 'hair' | 'body' | 'clothes'
export type DrawerLevel = 'peek' | 'normal' | 'expanded'

export interface DyeRole {
  role: string
  color: string
  original: string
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

export const wardrobeTabs: { id: WardrobeTab; label: string }[] = [
  { id: 'looks', label: 'Looks' },
  { id: 'face', label: 'Face' },
  { id: 'hair', label: 'Hair' },
  { id: 'body', label: 'Body' },
  { id: 'clothes', label: 'Clothes' }
]

export const lookSections = [
  { id: 'presets', label: 'Presets' },
  { id: 'saved', label: 'Saved' }
] as const

export const faceSections = [
  { id: 'eyes', label: 'Eyes' },
  { id: 'features', label: 'Features' },
  { id: 'skin', label: 'Skin' }
] as const

export const hairSections = [
  { id: 'style', label: 'Style' },
  { id: 'fringe', label: 'Fringe' },
  { id: 'color', label: 'Color' }
] as const

export const clothingCategories = [
  { id: 'dress', label: 'Dresses' },
  { id: 'hosiery', label: 'Hosiery' },
  { id: 'hat', label: 'Hats' },
  { id: 'top', label: 'Tops' },
  { id: 'bottom', label: 'Bottoms' },
  { id: 'feet', label: 'Shoes' },
  { id: 'hands', label: 'Gloves' },
  { id: 'accessory', label: 'Extras' },
  { id: 'underwear', label: 'Underwear' }
] as const

export const hairThumbnails = [
  'Hair_Bun',
  'Hair_Bob',
  'Hair_Waves',
  'Hair_Straight',
  'Hair_Ponytail',
  'Hair_Low_Bun',
  'Hair_Sweep',
  'Hair_Bangs'
]

export const skinTones = ['#ffe0c8', '#ffd0b0', '#ffbe98', '#e9a77f', '#c88a62', '#a56a45', '#7d4a2e', '#55301f']
export const hairColors = ['#2a2337', '#34263d', '#502932', '#7c4038', '#a8643c', '#d9a86a', '#f1dfa6', '#dbd7f1', '#efacce', '#b94c6b', '#6eaeef', '#5bbd8a']
export const eyeColors = ['#304eb1', '#3288bd', '#197e7f', '#5aa469', '#9e4631', '#73549d', '#ab395e', '#3d3a3a']
export const underwearColors = ['#f4b8cf', '#ffffff', '#2a2337', '#2f3b63', '#b8a4e3', '#9fd6c2', '#ffe08a', '#e05a7a']
export const dyeColors = ['#151420', '#faf7f3', '#9496a3', '#3a3444', '#763147', '#ec75aa', '#b2a1e1', '#4d6387', '#83b5a3', '#d7ae65']

export const patternLabels: Record<string, string> = {
  solid: 'Solid',
  stripes: 'Stripes',
  dots: 'Dots',
  gingham: 'Gingham'
}

export const underwearParts = [
  { key: 'color', label: 'Main' },
  { key: 'accent', label: 'Trim' }
] as const

class WardrobeState {
  isOpen = $state(false)
  isLoading = $state(false)
  isSwitchingHair = $state(false)
  isDirty = $state(false)
  statusText = $state('')
  showSessionFallback = $state(false)

  canUndo = $state(false)
  canRedo = $state(false)

  activeTab = $state<WardrobeTab>('looks')
  looksSection = $state<'presets' | 'saved'>('presets')
  faceSection = $state<'eyes' | 'features' | 'skin'>('eyes')
  hairSection = $state<'style' | 'fringe' | 'color'>('style')
  clothesCategory = $state<string>('dress')
  dyeChannel = $state<string | null>(null)
  includesPresetAppearance = $state(false)

  isHeadwearHidden = $state(true)
  hasHeadwear = $state(false)
  lightingLabel = $state('Lighting: Studio Soft')
  drawerLevel = $state<DrawerLevel>('normal')

  discardOpen = $state(false)
  nameDialogOpen = $state(false)

  catalog = $state.raw<WardrobeCatalog | null>(null)
  itemIndex = $state.raw<Record<string, WardrobeItem[]>>({})
  profile = $state.raw<any>(null)
  dyeRoles = $state.raw<DyeRole[]>([])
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
  onSelectClothesCategory: (category: string) => void = () => {}
  onChooseLook: (preset: WardrobePreset) => void = () => {}
  onChooseItem: (slot: string, itemId: string | null) => void = () => {}
  onLoadSavedLook: (appearance: any) => void = () => {}
  onSaveNamedLook: (name: string) => void = () => {}
  onRemoveNamedLook: (id: string) => void = () => {}
  onPreviewAppearanceColor: (key: string, hex: string) => void = () => {}
  onCommitEdit: () => void = () => {}
  onSelectDyeChannel: (slot: string, role: string) => void = () => {}
  onPreviewDye: (slot: string, itemId: string, role: string, hex: string) => void = () => {}
  onResetDye: (slot: string, itemId: string) => void = () => {}
  onPreviewUnderwear: (change: Record<string, string>) => void = () => {}
  onSaveUnderwear: (change: Record<string, string>) => void = () => {}
  onChooseEyeShape: (preset: { label: string; Almond: number; Upturn: number }) => void = () => {}
  onPreviewShape: (key: string, value: number) => void = () => {}
  onResetShapes: (keys: string[]) => void = () => {}
  onCycleLighting: () => void = () => {}
  onReactPose: () => void = () => {}
  onToggleHeadwear: () => void = () => {}
  onResize: () => void = () => {}
}

export const wardrobeState = new WardrobeState()
