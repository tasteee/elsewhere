import { groupColorways, searchCatalog } from '../engine/catalog.js'

export type EditorMode = 'play' | 'build' | 'furnish'
export type WallView = 'Cutaway' | 'Full' | 'Down'
export type InspectorView = 'selection' | 'studio' | 'origin' | 'style'

export type BuildToolId =
  | 'Select'
  | 'Floors'
  | 'Walls'
  | 'Openings'
  | 'Structure'
  | 'Wallpaper'
  | 'Ground'

export type FloorDrawMode = 'tile' | 'shape'
export type FloorPieceKind = 'full' | 'quarter' | 'wedge'
export type WallProfileKind = 'full' | 'half' | 'curb' | 'railing' | 'fence'
export type WallDrawMode = 'line' | 'box' | 'trace'
export type StructureSubKind = 'stairs' | 'columns' | 'roofs'
export type GroundSubKind = 'paths' | 'greenery'

export interface StoreyInfo {
  f: number
  height: number
}

export interface StructureInspectorAction {
  id: string
  label: string
  icon?: string
  active?: boolean
  swatch?: string | null
  tone?: 'danger'
  onClick: () => void
}

export interface StructureSelectionState {
  title: string
  subtitle: string
  count: number
  kind: 'wall' | 'floor' | 'railing' | 'stair' | 'support' | 'path' | 'mixed'
  subPage: string
  swatchColor: string | null
  // Slider state when subPage === 'lift'
  liftValue?: number
  supportType?: string
  isCovered?: boolean
  hasSteps?: boolean
  // Active finish/tint choices when editing a surface subPage
  surfaceChoices?: Array<{ id: string; label: string; color: string; active: boolean }>
  tintChoices?: Array<{ label: string; color: string | null; active: boolean }>
  activeWallProfile?: WallProfileKind
  actions: StructureInspectorAction[]
}

export interface StyleSlotInfo {
  id: string
  label: string
  color: string
  originalColor: string
  finish: string
  originalFinish: string
  pattern: string
  patternScale: number
  patternRotation: number
  supportsPattern: boolean
  isOverridden: boolean
}

export interface SavedPalette {
  id: string
  name: string
  colors: string[]
  style: any
}

export interface StyleState {
  slots: StyleSlotInfo[]
  activeSlotId: string
  hasAnyOverride: boolean
  canPaste: boolean
  isNeutralPreview: boolean
  recentColors: string[]
  savedPalettes: SavedPalette[]
}

export interface BuildChoiceItem {
  label: string
  active: boolean
  swatch?: string
  skin?: string
  onClick: () => void
}

export interface CatalogFinish {
  label: string
  color: string
  asset: CatalogAsset
}

export interface ColorwayGroup {
  name: string
  finishes: CatalogFinish[]
}

export interface CatalogAsset {
  id: string
  name: string
  icon?: string
  model?: string
  thumbnail?: string
  local?: boolean
  category?: string
  collection?: string
  tags?: string[]
  searchText?: string
  [key: string]: unknown
}

export interface LightState {
  schedule: 'off' | 'night' | 'always'
  color: string
  intensity: number
  glow: number
  kind: string
  hasAnchor: boolean
}

export interface TelemetryState {
  visible: boolean
  text: string
  x: number
  y: number
}

export const CATALOG_CHIPS = ['All', 'Seating', 'Lighting', 'Decor', 'Vehicles', 'Outdoor'] as const

class EditorState {
  // History & Structural View (Top-Center)
  canUndo = $state(false)
  canRedo = $state(false)
  onUndo: () => void = () => {}
  onRedo: () => void = () => {}

  // Studio / Mode (Top-Left, Top-Center, Top-Right)
  mode = $state<EditorMode>('play')
  // The lattice Build mode is parked while the Catalog (free placement) is developed.
  // Flip to true to bring it back; saved wall/floor data keeps rendering either way.
  buildModeEnabled = false
  storey = $state(0)
  storeys = $state<StoreyInfo[]>([{ f: 0, height: 3.2 }])
  hasUpperFloor = $state(false)
  showBlueprintGuide = $state(true)
  canTraceFloorBelow = $state(false)
  wallView = $state<WallView>('Cutaway')
  isGridEnabled = $state(true)

  onSetMode: (mode: EditorMode) => void = () => {}
  onToggleStorey: () => void = () => {}
  onSelectStorey: (f: number) => void = () => {}
  onAddStorey: () => void = () => {}
  onSetStoreyHeight: (height: number) => void = () => {}
  onToggleBlueprintGuide: () => void = () => {}
  onTraceFloorBelow: () => void = () => {}
  onCycleWallView: () => void = () => {}
  onToggleGrid: () => void = () => {}
  onOrbitStep: (direction: number) => void = () => {}

  // Build Dock State
  buildTool = $state<BuildToolId>('Walls')
  selectFilter = $state('')
  isMultiSelect = $state(false)
  selectionCount = $state(0)
  structureSelection = $state.raw<StructureSelectionState | null>(null)

  // Floors tool state
  floorDrawMode = $state<FloorDrawMode>('tile')
  floorPiece = $state<FloorPieceKind>('full')
  wedgeCorner = $state('nw')
  shapePointCount = $state(0)
  activeFloorFinish = $state('Oak')
  activeFloorTint = $state<string | null>(null)

  // Walls tool state
  wallProfile = $state<WallProfileKind>('full')
  wallDrawMode = $state<WallDrawMode>('line')

  // Openings tool state
  activeOpeningId = $state('Oak')

  // Structure tool state (Stairs, Columns/Beams, Roofs)
  structureKind = $state<StructureSubKind>('stairs')
  stairStyle = $state('Oak')
  stairWidth = $state<'narrow' | 'standard' | 'wide'>('standard')
  supportKind = $state<'column' | 'beam'>('column')
  supportStyle = $state('Wood')
  activeRoofStyle = $state('Gable')
  activeRoofTint = $state<string | null>(null)

  // Wallpaper brush state
  isEyedropper = $state(false)
  activeWallFinish = $state('Plaster')
  activeWallTint = $state<string | null>(null)

  // Ground (Paths & Greenery) state
  groundKind = $state<GroundSubKind>('paths')
  pathSurface = $state('Dirt')
  pathWidth = $state('Standard')
  hasSelectedPath = $state(false)
  canMergePaths = $state(false)
  greeneryMix = $state('grove')
  greeneryAssetId = $state('')
  greeneryMode = $state<'place' | 'brush' | 'erase'>('place')
  greenerySize = $state('M')
  greeneryDensity = $state(0.6)
  greeneryScaleVar = $state(0.25)

  // Legacy compat hooks & fields
  deckTool = $state('Deck')
  isRoomTool = $state(false)
  buildCaption = $state('')
  buildCaptionHidden = $state(false)
  buildDetails = $state.raw<BuildChoiceItem[]>([])

  // Build Tool Callbacks
  onSelectBuildTool: (tool: BuildToolId | string) => void = () => {}
  onToggleSelect: () => void = () => {}
  onSetSelectFilter: (noun: string) => void = () => {}
  onToggleMultiSelect: () => void = () => {}
  onClearBuildSelection: () => void = () => {}
  onDeleteBuildSelection: () => void = () => {}
  onSetInspectorSubPage: (page: string) => void = () => {}
  onApplyInspectorSurface: (id: string) => void = () => {}
  onApplyInspectorTint: (color: string | null) => void = () => {}
  onSetSelectionLift: (lift: number) => void = () => {}
  onSetSelectionSupport: (support: string) => void = () => {}
  onSetSelectionWallProfile: (profile: WallProfileKind) => void = () => {}
  onOutlineSelectedFloors: (profile: WallProfileKind) => void = () => {}

  onSetFloorDrawMode: (mode: FloorDrawMode) => void = () => {}
  onSetFloorPiece: (piece: FloorPieceKind) => void = () => {}
  onRotateWedge: () => void = () => {}
  onUndoShapePoint: () => void = () => {}
  onCloseShape: () => void = () => {}
  onCancelShape: () => void = () => {}
  onSetActiveFloorFinish: (finish: string) => void = () => {}
  onSetActiveFloorTint: (color: string | null) => void = () => {}

  onSetWallProfile: (profile: WallProfileKind) => void = () => {}
  onSetWallDrawMode: (mode: WallDrawMode) => void = () => {}
  onSetActiveOpening: (id: string) => void = () => {}

  onSetStructureKind: (kind: StructureSubKind) => void = () => {}
  onSetStairStyle: (style: string) => void = () => {}
  onSetStairWidth: (width: 'narrow' | 'standard' | 'wide') => void = () => {}
  onSetSupportKind: (kind: 'column' | 'beam') => void = () => {}
  onSetSupportStyle: (style: string) => void = () => {}
  onSetActiveRoofStyle: (style: string) => void = () => {}
  onSetActiveRoofTint: (color: string | null) => void = () => {}

  onToggleEyedropper: () => void = () => {}
  onSetActiveWallFinish: (finish: string) => void = () => {}
  onSetActiveWallTint: (color: string | null) => void = () => {}

  onSetGroundKind: (kind: GroundSubKind) => void = () => {}
  onSetDeckTool: (tool: string) => void = () => {}
  onSetPathSurface: (surface: string) => void = () => {}
  onSetPathWidth: (width: string) => void = () => {}
  onEraseSelectedPath: () => void = () => {}
  onClearPathSelection: () => void = () => {}
  onMergeSelectedPaths: () => void = () => {}
  onSetGreeneryMix: (mix: string) => void = () => {}
  onSetGreeneryAsset: (asset: CatalogAsset) => void = () => {}
  onSetGreeneryMode: (mode: 'place' | 'brush' | 'erase') => void = () => {}
  onSetGreenerySize: (size: string) => void = () => {}
  onSetGreeneryDensity: (density: number) => void = () => {}
  onSetGreeneryScaleVar: (scaleVar: number) => void = () => {}
  onToggleRoomTool: () => void = () => {}

  // Furnish Dock & Catalog
  furnishOpen = $state(false)
  catalogAssets = $state.raw<CatalogAsset[]>([])
  colorways = $state.raw<Map<string, ColorwayGroup>>(new Map())
  categoryChip = $state('')
  searchOpen = $state(false)
  searchQuery = $state('')
  filtersOpen = $state(false)
  selectedCategory = $state('')
  selectedTag = $state('')
  itemLimit = $state(40)
  isKeyboardOpen = $state(false)

  // Selected Item Inspector (Furnish)
  selectedRecord = $state.raw<any>(null)
  // Records are edited in place; this bumps whenever the builder re-announces the selection.
  selectionRevision = $state(0)
  // Wide screens (desktop) get the side-nav catalog and right-hand item panel.
  isWide = $state(false)
  selectedName = $state('')
  selectedFinishes = $state.raw<CatalogFinish[]>([])
  canResetTransform = $state(false)
  telemetry = $state.raw<TelemetryState>({ visible: false, text: '', x: 0, y: 0 })

  // Light Studio & Style Studio
  inspectorView = $state<InspectorView>('selection')
  selectedLight = $state.raw<LightState | null>(null)
  selectedStyle = $state.raw<StyleState | null>(null)
  isNightPreview = $state(false)

  // Builder action hooks
  getAssetBase: (asset: CatalogAsset) => string = () => document.baseURI
  onCardPointerDown: (event: PointerEvent, asset: CatalogAsset) => void = () => {}
  onCardPointerMove: (event: PointerEvent) => void = () => {}
  onCardPointerUp: (event: PointerEvent) => void = () => {}
  onCardPointerCancel: (event: PointerEvent) => void = () => {}
  onDropAtCenter: (asset: CatalogAsset) => void = () => {}
  // Stamp mode: the armed model follows the cursor and re-places on every click.
  armedAsset = $state.raw<CatalogAsset | null>(null)
  onArmAsset: (asset: CatalogAsset) => void = () => {}
  onDisarm: () => void = () => {}
  // Placement snap density: 1 = default grid, 2/4/8 = progressively finer cells.
  snapDensity = $state(1)
  onCycleSnap: () => void = () => {}
  onEditTransform: (change: Partial<{ x: number; z: number; r: number; lift: number; scale: number }>) => void =
    () => {}
  // Resizes the selected wall item (docs/wall-openings.md).
  onEditWall: (change: Partial<{ width: number; height: number }>) => void = () => {}
  onDeselect: () => void = () => {}
  onDuplicate: () => void = () => {}
  onResetTransform: () => void = () => {}
  onRemoveItem: () => void = () => {}
  onChangeAsset: (asset: CatalogAsset) => void = () => {}

  // Light Studio hooks
  onSetInspectorView: (view: InspectorView) => void = () => {}
  onPreviewLight: (property: string, value: unknown) => void = () => {}
  onChangeLight: (property: string, value: unknown) => void = () => {}
  onCommitLightPreview: () => void = () => {}
  onToggleNightPreview: () => void = () => {}
  onResetAnchor: () => void = () => {}

  // Style Studio hooks
  onSelectStyleSlot: (slotId: string) => void = () => {}
  onPreviewStyleSlot: (slotId: string, patch: Record<string, unknown>) => void = () => {}
  onChangeStyleSlot: (slotId: string, patch: Record<string, unknown>) => void = () => {}
  onCommitStylePreview: () => void = () => {}
  onResetStyleSlot: (slotId: string) => void = () => {}
  onResetAllStyle: () => void = () => {}
  onCopyStyle: () => void = () => {}
  onPasteStyle: () => void = () => {}
  onSaveStylePalette: (name: string) => void = () => {}
  onApplyStylePalette: (palette: SavedPalette) => void = () => {}
  onRemoveStylePalette: (id: string) => void = () => {}
  onToggleNeutralPreview: () => void = () => {}

  // Derived catalog filtering
  categories = $derived.by(() => {
    const unique = new Set<string>()
    for (const asset of this.catalogAssets) {
      if (asset.category) unique.add(asset.category)
    }
    return [...unique].sort()
  })

  tags = $derived.by(() => {
    const unique = new Set<string>()
    for (const asset of this.catalogAssets) {
      if (this.selectedCategory && asset.category !== this.selectedCategory) continue
      for (const tag of asset.tags ?? []) unique.add(tag)
    }
    return [...unique].sort()
  })

  activeFilterCount = $derived(
    Number(Boolean(this.selectedCategory)) + Number(Boolean(this.selectedTag))
  )

  filteredItems = $derived.by(() => {
    if (!this.furnishOpen) return []
    let base = this.catalogAssets
    if (this.categoryChip === 'Seating') {
      base = base.filter(
        a =>
          a.category === 'furniture' &&
          /\b(sofa|couch|seat|chair|bench|stool|loveseat|recliner|ottoman)\b/i.test(a.name)
      )
    } else if (this.categoryChip === 'Lighting') {
      base = base.filter(a => a.category === 'lighting')
    } else if (this.categoryChip === 'Decor') {
      base = base.filter(a => a.category === 'decoration')
    } else if (this.categoryChip === 'Vehicles') {
      base = base.filter(a => a.category === 'vehicles')
    } else if (this.categoryChip === 'Outdoor') {
      base = base.filter(
        a =>
          ['vegetation', 'terrain', 'natural-objects'].includes(a.category ?? '') ||
          /outdoor|patio|garden/i.test(a.name)
      )
    }

    const matches = searchCatalog(
      base,
      this.searchQuery,
      this.selectedCategory,
      this.selectedTag
    ) as CatalogAsset[]

    const found: { asset: CatalogAsset; group?: ColorwayGroup }[] = []
    const seen = new Set<ColorwayGroup>()
    for (const asset of matches) {
      const group = this.colorways.get(asset.id)
      if (group && seen.has(group)) continue
      if (group) seen.add(group)
      found.push({ asset, group })
    }
    return found
  })

  setCatalog = (assets: CatalogAsset[]) => {
    this.catalogAssets = assets
    this.colorways = groupColorways(assets) as Map<string, ColorwayGroup>
  }

  closeSearch = () => {
    this.searchOpen = false
    this.filtersOpen = false
    this.isKeyboardOpen = false
  }

  clearFilters = () => {
    this.selectedCategory = ''
    this.selectedTag = ''
    this.itemLimit = 40
  }
}

export const editorState = new EditorState()
