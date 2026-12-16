<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-popover'
  import '@tasteee/zest/z-separator'
  import '@tasteee/zest/z-slider'
  import '@tasteee/zest/z-toggle-button-group'
  import '@tasteee/zest/z-toggle-button-group-item'
  import { tick } from 'svelte'
  import { rail } from './rail'
  import {
    editorState,
    type BuildToolId,
    type CatalogAsset,
    type FloorDrawMode,
    type FloorPieceKind,
    type GroundSubKind,
    type StructureSubKind,
    type WallDrawMode,
    type WallProfileKind
  } from '../state/editor.svelte'
  import {
    BUILDING_TINTS,
    FLOOR_FINISHES,
    FLOOR_FINISH_MAP,
    OPENING_CATALOG,
    ROOF_STYLES,
    STAIR_STYLES,
    SUPPORT_TYPES,
    WALL_FINISHES,
    WALL_FINISH_MAP
  } from '../engine/house-art.js'
  import {
    WALL_FINISH_PATTERNS, WALL_FINISH_PATTERN_MAP, WALL_FINISH_SWATCH_ATLAS
  } from '../engine/wall-finish-catalog.js'
  import { GREENERY_MIXES, BRUSH_SIZES } from '../engine/greenery.js'
  import { foliage } from '../engine/plants.js'
  import EditorDock from './EditorDock.svelte'
  import Icon from './Icon.svelte'

  const buildTools: Array<{ id: BuildToolId; label: string }> = [
    { id: 'Select', label: 'Select' },
    { id: 'Floors', label: 'Floors' },
    { id: 'Walls', label: 'Walls' },
    { id: 'Openings', label: 'Openings' },
    { id: 'Structure', label: 'Structure' },
<<<<<<< HEAD
    { id: 'Wallpaper', label: 'Wallpaper' },
=======
    { id: 'Wallpaper', label: 'Finishes' },
>>>>>>> a1403c06cad0377bb26f40ba8caa8e0e44eebd0f
    { id: 'Ground', label: 'Ground' }
  ]

  const selectFilters = [
    { id: '', label: 'All' },
    { id: 'Floors', label: 'Floors' },
    { id: 'Walls', label: 'Walls' },
    { id: 'Structure', label: 'Structure' },
    { id: 'Ground', label: 'Paths' }
  ] as const

  const greeneryChips = ['All', 'Trees', 'Blossoms', 'Bushes', 'Flowers', 'Mixes'] as const
  const localPlants: CatalogAsset[] = Object.values(foliage) as CatalogAsset[]
  const pathSurfaces = [
    { id: 'Dirt', label: 'Dirt path' },
    { id: 'Gravel', label: 'Gravel path' },
    { id: 'Concrete', label: 'Concrete path' },
    { id: 'Asphalt', label: 'Asphalt path' },
    { id: 'Stone', label: 'Stone path' },
    { id: 'Planks', label: 'Plank path' }
  ] as const
  const pathWidths = [
    { id: 'Narrow', label: 'Narrow width (1.3 m)', barWidth: 3 },
    { id: 'Standard', label: 'Standard width (2.1 m)', barWidth: 7 },
    { id: 'Wide', label: 'Wide width (3.1 m)', barWidth: 12 }
  ] as const

  const supportStyles = [
    { id: 'Wood', color: '#8a5a3a' },
    { id: 'White', color: '#f4ead6' },
    { id: 'Steel', color: '#384248' },
    { id: 'Concrete', color: '#b2b0a8' },
    { id: 'Brick', color: '#b96147' }
  ] as const

  const stairStyleColors: Record<string, string> = {
    Oak: '#e2ac70',
    Concrete: '#c8c6be',
    Steel: '#363f45',
    Stone: '#aeb4af'
  }

  const floorSwatch = (id: string): string =>
    (FLOOR_FINISH_MAP as Record<string, { color: string }>)[id]?.color ?? '#dca873'
  const wallSwatch = (id: string): string =>
    (WALL_FINISH_MAP as Record<string, string>)[id] ?? '#e9d9b3'

  const patternFamilies: Record<string, string> = {
    damask: 'Damask', chevron: 'Chevron', checks: 'Checks',
    botanical: 'Botanical', retro: 'Retro prints', 'linen-and-classics': 'Linen & classics',
    'wood-slats': 'Wood slats', 'vintage-paneling': 'Vintage paneling',
    'castle-and-dungeon': 'Castle & dungeon', 'tile-brick-and-plaster': 'Tile, brick & plaster'
  }
  const families = [...new Set(WALL_FINISH_PATTERNS.map(pattern => pattern.family))]
  const familyName = (family: string) => patternFamilies[family] ?? family
  let patternsOpen = $state(false)
  let patternFamily = $state(families[0])
  let activePattern = $derived(WALL_FINISH_PATTERN_MAP.get(editorState.activeWallFinish))
  let patternStrip = $derived(WALL_FINISH_PATTERNS.filter(pattern => pattern.family === patternFamily))
  let patternButton = $state<HTMLElement>()
  const closePatterns = async () => {
    patternsOpen = false
    await tick()
    const focusable = patternButton?.shadowRoot?.querySelector('button') ?? patternButton
    focusable?.focus()
  }

  let greeneryChip = $state('All')
  let greenerySearchOpen = $state(false)
  let greeneryQuery = $state('')
  let brokenPlantThumbs = $state<Record<string, boolean>>({})

  let selection = $derived(editorState.structureSelection)
  let isInspectorOpen = $derived(Boolean(selection) && selection?.kind !== 'path')
  let isPathSelected = $derived(selection?.kind === 'path')

  let isGreeneryBrowserVisible = $derived(
    !isInspectorOpen &&
      editorState.buildTool === 'Ground' &&
      editorState.groundKind === 'greenery' &&
      editorState.greeneryMode !== 'erase'
  )

  let greeneryAssets = $derived.by(() => {
    const byId = new Map<string, CatalogAsset>()
    for (const plant of localPlants) byId.set(plant.id, plant)
    for (const asset of editorState.catalogAssets) {
      if (asset.category === 'vegetation' || asset.local) {
        if (!byId.has(asset.id)) byId.set(asset.id, asset)
      }
    }
    return [...byId.values()]
  })

  let filteredGreeneryAssets = $derived.by(() => {
    if (greeneryChip === 'Mixes') return []
    const q = greeneryQuery.trim().toLowerCase()
    return greeneryAssets.filter(asset => {
      const text = `${asset.name} ${(asset.tags ?? []).join(' ')}`.toLowerCase()
      if (q && !text.includes(q)) return false
      if (greeneryChip === 'Trees') {
        return /\b(tree|maple|birch|palm|oak|pine|spruce|willow|cypress|cedar|elm|apple|magnolia|aspen|banyan|sycamore)\b/.test(
          text
        )
      }
      if (greeneryChip === 'Blossoms') {
        return /\b(blossom|cherry|dogwood|magnolia|flowering)\b/.test(text)
      }
      if (greeneryChip === 'Bushes') {
        return /\b(bush|shrub|boxwood|hedge|fern|ivy|grass|tuft|reed|bamboo)\b/.test(text)
      }
      if (greeneryChip === 'Flowers') {
        return /\b(flower|rose|hydrangea|lavender|tulip|daisy|sunflower|lily|azalea|bloom|petal)\b/.test(
          text
        )
      }
      return true
    })
  })

  let showMixCards = $derived(
    greeneryChip === 'Mixes' || (greeneryChip === 'All' && !greeneryQuery.trim())
  )

  const getPlantThumbSrc = (asset: CatalogAsset): string => {
    if (!asset.thumbnail) return ''
    return new URL(asset.thumbnail, editorState.getAssetBase(asset)).href
  }

  const readGroupVal = (event: Event): string | undefined => {
    const target = event.currentTarget as HTMLElement & { value?: string[] }
    return target.value?.[0]
  }

  const readSliderVal = (event: Event): number => {
    const custom = event as CustomEvent<{ value?: unknown }>
    if (custom.detail && 'value' in custom.detail) return Number(custom.detail.value)
    return Number((event.currentTarget as HTMLElement & { value?: unknown }).value ?? 0)
  }
</script>

<EditorDock
  id="houseTray"
  class="build-dock {isInspectorOpen ? 'isInspecting' : ''} {greenerySearchOpen ? 'isKeyboardDock' : ''}"
  hidden={editorState.mode !== 'build'}
>
  {#if isInspectorOpen && selection}
    <!-- IN-PLACE 2-ROW STRUCTURE INSPECTOR (Matches Furnish ItemInspector rhythm) -->
    <div class="structure-inspector">
      <div class="structure-header">
        {#if selection.subPage}
          <z-button
            kind="ghost"
            size="sm"
            onclick={() => editorState.onSetInspectorSubPage('')}
          >
            ‹ Back
          </z-button>
        {:else}
          <z-button
            kind="ghost"
            size="sm"
            onclick={() => editorState.onClearBuildSelection()}
          >
            ✓ Done
          </z-button>
        {/if}

        <div class="structure-title-wrap">
          {#if selection.swatchColor}
            <span
              class="structure-swatch-dot"
              style:background-color={selection.swatchColor}
              aria-hidden="true"
            ></span>
          {/if}
          <strong class="structure-title">{selection.title}</strong>
        </div>

        {#if !selection.subPage}
          <z-button
            class="touch-only-multi"
            kind={editorState.isMultiSelect ? 'soft' : 'ghost'}
            size="sm"
            is-icon
            aria-label="Add to selection"
            aria-pressed={editorState.isMultiSelect}
            onclick={() => editorState.onToggleMultiSelect()}
          >
            <Icon name="Plus" class="float-icon" />
          </z-button>
          <z-button
            kind="soft"
            size="sm"
            tone="danger"
            onclick={() => editorState.onDeleteBuildSelection()}
          >
            Delete
          </z-button>
        {:else}
          <z-button
            kind="ghost"
            size="sm"
            onclick={() => editorState.onSetInspectorSubPage('')}
          >
            ✓ Done
          </z-button>
        {/if}
      </div>

      <!-- Row 2: Contextual Actions or In-Place Property Controls -->
      {#if selection.subPage === 'lift'}
        <div use:rail class="structure-subrow">
          <div class="inline-lift-slider">
            <span class="inline-lift-label">Lift</span>
            <z-slider
              aria-label="Foundation height"
              min={0}
              max={4}
              step={0.25}
              value={selection.liftValue ?? 0}
              oninput={(e: Event) => editorState.onSetSelectionLift(readSliderVal(e))}
            ></z-slider>
            <output class="inline-lift-out">{(selection.liftValue ?? 0).toFixed(2)} m</output>
          </div>
          <z-separator is-vertical class="float-sep"></z-separator>
          <z-toggle-button-group
            class="build-toggle-group"
            kind="outline"
            size="xs"
            value={[selection.supportType ?? 'Slab']}
            aria-label="Foundation support style"
            onchange={(e: Event) => {
              const v = readGroupVal(e)
              if (v) editorState.onSetSelectionSupport(v)
            }}
          >
            {#each SUPPORT_TYPES as sup (sup)}
              <z-toggle-button-group-item value={sup}>{sup}</z-toggle-button-group-item>
            {/each}
          </z-toggle-button-group>
        </div>
      {:else if selection.subPage === 'outline'}
        <div use:rail class="structure-subrow">
          <z-button kind="soft" size="sm" onclick={() => editorState.onOutlineSelectedFloors('full')}>
            <Icon name="Full wall" class="float-icon" />
            <span>Full walls</span>
          </z-button>
          <z-button kind="soft" size="sm" onclick={() => editorState.onOutlineSelectedFloors('half')}>
            <Icon name="Half wall" class="float-icon" />
            <span>Half walls</span>
          </z-button>
          <z-button kind="soft" size="sm" onclick={() => editorState.onOutlineSelectedFloors('curb')}>
            <Icon name="Parapet" class="float-icon" />
            <span>Parapet curb</span>
          </z-button>
          <z-button kind="soft" size="sm" onclick={() => editorState.onOutlineSelectedFloors('railing')}>
            <Icon name="Decks" class="float-icon" />
            <span>Railing</span>
          </z-button>
        </div>
      {:else if selection.subPage === 'wall-profile'}
        <div use:rail class="structure-subrow">
          <z-toggle-button-group
            class="build-toggle-group"
            kind="outline"
            size="xs"
            value={[selection.activeWallProfile ?? 'full']}
            aria-label="Wall profile"
            onchange={(e: Event) => {
              const v = readGroupVal(e) as WallProfileKind | undefined
              if (v) editorState.onSetSelectionWallProfile(v)
            }}
          >
            <z-toggle-button-group-item value="full">Full wall</z-toggle-button-group-item>
            <z-toggle-button-group-item value="half">Half wall</z-toggle-button-group-item>
            <z-toggle-button-group-item value="curb">Parapet curb</z-toggle-button-group-item>
            <z-toggle-button-group-item value="railing">Railing</z-toggle-button-group-item>
          </z-toggle-button-group>
        </div>
      {:else if selection.surfaceChoices}
        <div use:rail class="structure-subrow">
          {#each selection.surfaceChoices as surf (surf.id)}
            <button
              type="button"
              class="mat-chip"
              class:is-active={surf.active}
              data-skin={surf.id}
              aria-label={surf.label}
              aria-pressed={surf.active}
              title={surf.label}
              onclick={() => editorState.onApplyInspectorSurface(surf.id)}
            >
              <span class="mat-chip-swatch" data-skin={surf.id} style:background-color={surf.color}></span>
              <span>{surf.label}</span>
            </button>
          {/each}
          {#if selection.tintChoices}
            <z-separator is-vertical class="float-sep"></z-separator>
            {#each selection.tintChoices as tint (tint.label)}
              <button
                type="button"
                class="tint-dot"
                class:is-natural={tint.color === null}
                aria-label="{tint.label} tint"
                aria-pressed={tint.active}
                title={tint.label}
                style:--swatch={tint.color ?? '#8c8c92'}
                onclick={() => editorState.onApplyInspectorTint(tint.color)}
              ></button>
            {/each}
          {/if}
        </div>
      {:else}
        <div use:rail class="structure-actions">
          {#each selection.actions as act (act.id)}
            <z-button
              kind={act.active ? 'soft' : 'ghost'}
              size="sm"
              aria-pressed={act.active}
              onclick={act.onClick}
            >
              {#if act.swatch}
                <span class="detail-swatch-mini" style:background-color={act.swatch}></span>
              {:else if act.icon}
                <Icon name={act.icon} class="float-icon" />
              {/if}
              <span>{act.label}</span>
            </z-button>
          {/each}
        </div>
      {/if}
    </div>
  {:else}
    <!-- ROW 1: CONTEXTUAL TOOL SUB-STRIP (Strictly 1 compact row; hidden when idle!) -->
    {#if editorState.buildTool === 'Select' && !isPathSelected}
      <div use:rail class="tool-subbar" role="group" aria-label="Selection filter">
        {#each selectFilters as filt (filt.id)}
          <z-button
            kind={editorState.selectFilter === filt.id ? 'soft' : 'ghost'}
            size="xs"
            aria-pressed={editorState.selectFilter === filt.id}
            onclick={() => editorState.onSetSelectFilter(filt.id)}
          >
            {filt.label}
          </z-button>
        {/each}
        <z-button
          class="touch-only-multi"
          kind={editorState.isMultiSelect ? 'soft' : 'ghost'}
          size="xs"
          aria-pressed={editorState.isMultiSelect}
          onclick={() => editorState.onToggleMultiSelect()}
        >
          <Icon name="Plus" class="float-icon" />
          <span>Multi</span>
        </z-button>
      </div>
    {:else if editorState.buildTool === 'Floors'}
      {#if editorState.floorDrawMode === 'shape' && editorState.shapePointCount > 0}
        <div use:rail class="tool-subbar" aria-label="Polygon floor drawing">
          <z-button kind="ghost" size="xs" onclick={() => editorState.onUndoShapePoint()}>
            <Icon name="Undo" class="float-icon" />
            <span>Undo point</span>
          </z-button>
          <span class="shape-counter">{editorState.shapePointCount} pts</span>
          <z-button
            kind={editorState.shapePointCount >= 3 ? 'solid' : 'soft'}
            size="xs"
            isDisabled={editorState.shapePointCount < 3}
            onclick={() => editorState.onCloseShape()}
          >
            ✓ Fill shape
          </z-button>
          <z-button kind="ghost" size="xs" onclick={() => editorState.onCancelShape()}>
            Cancel
          </z-button>
        </div>
      {:else}
        <div use:rail class="tool-subbar" aria-label="Floor controls">
          <z-toggle-button-group
            class="build-toggle-group"
            kind="outline"
            size="xs"
            value={[editorState.floorDrawMode]}
            aria-label="Floor placement method"
            onchange={(e: Event) => {
              const v = readGroupVal(e) as FloorDrawMode | undefined
              if (v) editorState.onSetFloorDrawMode(v)
            }}
          >
            <z-toggle-button-group-item value="tile">Tile</z-toggle-button-group-item>
            <z-toggle-button-group-item value="shape">Shape</z-toggle-button-group-item>
          </z-toggle-button-group>

          {#if editorState.floorDrawMode === 'tile'}
            <z-separator is-vertical class="float-sep"></z-separator>
            <z-toggle-button-group
              class="build-toggle-group"
              kind="outline"
              size="xs"
              value={[editorState.floorPiece]}
              aria-label="Floor tile size"
              onchange={(e: Event) => {
                const v = readGroupVal(e) as FloorPieceKind | undefined
                if (v) editorState.onSetFloorPiece(v)
              }}
            >
              <z-toggle-button-group-item value="full" title="Full 2 m × 2 m tile">Full</z-toggle-button-group-item>
              <z-toggle-button-group-item value="quarter" title="Quarter 1 m × 1 m piece">¼</z-toggle-button-group-item>
              <z-toggle-button-group-item value="wedge" title="Diagonal edge wedge (drag along steps to smooth)">◢ Edge</z-toggle-button-group-item>
            </z-toggle-button-group>
            {#if editorState.floorPiece === 'wedge'}
              <z-button
                kind="ghost"
                size="xs"
                is-icon
                aria-label="Rotate diagonal wedge (R)"
                title="Rotate wedge (R)"
                onclick={() => editorState.onRotateWedge()}
              >
                <Icon name="Orbit" class="float-icon" />
              </z-button>
            {/if}
          {/if}

          <z-separator is-vertical class="float-sep"></z-separator>

          {#each FLOOR_FINISHES as fin (fin)}
            {@const isFinActive = editorState.activeFloorFinish === fin}
            <button
              type="button"
              class="surface-tile"
              class:is-active={isFinActive}
              data-skin={fin}
              aria-label="{fin} flooring"
              aria-pressed={isFinActive}
              title={fin}
              style:--tile-color={floorSwatch(fin)}
              onclick={() => editorState.onSetActiveFloorFinish(fin)}
            ></button>
          {/each}
        </div>
      {/if}
    {:else if editorState.buildTool === 'Walls'}
      <div use:rail class="tool-subbar" aria-label="Wall controls">
        <z-toggle-button-group
          class="build-toggle-group"
          kind="outline"
          size="xs"
          value={[editorState.wallProfile]}
          aria-label="Wall profile"
          onchange={(e: Event) => {
            const v = readGroupVal(e) as WallProfileKind | undefined
            if (v) editorState.onSetWallProfile(v)
          }}
        >
          <z-toggle-button-group-item value="full">Full</z-toggle-button-group-item>
          <z-toggle-button-group-item value="half">Half</z-toggle-button-group-item>
          <z-toggle-button-group-item value="curb">Curb</z-toggle-button-group-item>
          <z-toggle-button-group-item value="railing">Rail</z-toggle-button-group-item>
          <z-toggle-button-group-item value="fence">Fence</z-toggle-button-group-item>
        </z-toggle-button-group>

        <z-separator is-vertical class="float-sep"></z-separator>

        <z-toggle-button-group
          class="build-toggle-group"
          kind="outline"
          size="xs"
          value={[editorState.wallDrawMode]}
          aria-label="Wall drawing method"
          onchange={(e: Event) => {
            const v = readGroupVal(e) as WallDrawMode | undefined
            if (v) editorState.onSetWallDrawMode(v)
          }}
        >
          <z-toggle-button-group-item value="line">Line</z-toggle-button-group-item>
          <z-toggle-button-group-item value="box">Room</z-toggle-button-group-item>
          <z-toggle-button-group-item value="trace" title="Snap walls along floor edges">Trace floor</z-toggle-button-group-item>
        </z-toggle-button-group>
      </div>
    {:else if editorState.buildTool === 'Openings'}
      <!-- VISUAL-FIRST 1:1 ARCHITECTURAL OPENING TILES (No printed filename labels!) -->
      <div use:rail class="tool-subbar opening-rail" role="group" aria-label="Doors and windows">
        {#each OPENING_CATALOG as op (op.id)}
          {@const active = editorState.activeOpeningId === op.id}
          <button
            type="button"
            class="opening-tile"
            class:is-active={active}
            aria-label={op.label}
            aria-pressed={active}
            title={op.label}
            onclick={() => editorState.onSetActiveOpening(op.id)}
          >
            <svg viewBox="0 0 40 40" aria-hidden="true">
              {#if op.id === 'Oak'}
                <rect x="11" y="6" width="18" height="29" rx="1.5" fill="#975a37" stroke="#fff1d1" stroke-width="2" />
                <rect x="14" y="9" width="12" height="10" fill="#90c8cd" />
                <circle cx="25.5" cy="22.5" r="1.4" fill="#ffcf68" />
              {:else if op.id === 'GlassDoor'}
                <rect x="11" y="6" width="18" height="29" rx="1.5" fill="#8ad2dc" fill-opacity="0.45" stroke="#334d50" stroke-width="2.4" />
                <line x1="13" y1="21" x2="27" y2="21" stroke="#d8dde0" stroke-width="2" />
              {:else if op.id === 'Double'}
                <rect x="6" y="6" width="28" height="29" rx="1.5" fill="#3b5357" stroke="#fff1d1" stroke-width="2" />
                <line x1="20" y1="6" x2="20" y2="35" stroke="#fff1d1" stroke-width="1.6" />
                <rect x="9" y="9" width="8" height="11" fill="#90c8cd" />
                <rect x="23" y="9" width="8" height="11" fill="#90c8cd" />
              {:else if op.id === 'Arch'}
                <path d="M9 35V16a11 11 0 0 1 22 0v19" fill="none" stroke="#fff1d1" stroke-width="2.6" />
              {:else if op.id === 'Storefront'}
                <rect x="5" y="6" width="30" height="28" rx="1" fill="#8ad2dc" fill-opacity="0.45" stroke="#334d50" stroke-width="2.4" />
                <line x1="15" y1="6" x2="15" y2="34" stroke="#334d50" stroke-width="1.6" />
                <line x1="25" y1="6" x2="25" y2="34" stroke="#334d50" stroke-width="1.6" />
                <line x1="5" y1="13" x2="35" y2="13" stroke="#334d50" stroke-width="1.6" />
              {:else if op.id === 'Picture'}
                <rect x="7" y="10" width="26" height="19" rx="1.5" fill="#82cbd3" fill-opacity="0.55" stroke="#fff1d1" stroke-width="2.2" />
                <line x1="12" y1="23" x2="18" y2="15" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.5" />
              {:else if op.id === 'Divided'}
                <rect x="7" y="9" width="26" height="21" rx="1.5" fill="#82cbd3" fill-opacity="0.55" stroke="#fff1d1" stroke-width="2.2" />
                <line x1="20" y1="9" x2="20" y2="30" stroke="#fff1d1" stroke-width="1.6" />
                <line x1="7" y1="19.5" x2="33" y2="19.5" stroke="#fff1d1" stroke-width="1.6" />
              {:else if op.id === 'FullGlass'}
                <rect x="9" y="5" width="22" height="30" rx="1.5" fill="#82cbd3" fill-opacity="0.55" stroke="#fff1d1" stroke-width="2.2" />
                <line x1="14" y1="27" x2="24" y2="13" stroke="#ffffff" stroke-opacity="0.6" stroke-width="1.5" />
              {:else if op.id === 'High'}
                <rect x="6" y="9" width="28" height="10" rx="1.5" fill="#82cbd3" fill-opacity="0.55" stroke="#fff1d1" stroke-width="2.2" />
              {:else}
                <rect x="6" y="8" width="28" height="27" rx="1.5" fill="#73928c" stroke="#fff1d1" stroke-width="2" />
                <line x1="6" y1="15" x2="34" y2="15" stroke="#334d50" stroke-width="1.5" />
                <line x1="6" y1="21" x2="34" y2="21" stroke="#334d50" stroke-width="1.5" />
                <line x1="6" y1="27" x2="34" y2="27" stroke="#334d50" stroke-width="1.5" />
              {/if}
            </svg>
          </button>
        {/each}
      </div>
    {:else if editorState.buildTool === 'Structure'}
      <div use:rail class="tool-subbar" aria-label="Stairs, pillars and roofs">
        <z-toggle-button-group
          class="build-toggle-group"
          kind="outline"
          size="xs"
          value={[editorState.structureKind]}
          aria-label="Structural element"
          onchange={(e: Event) => {
            const v = readGroupVal(e) as StructureSubKind | undefined
            if (v) editorState.onSetStructureKind(v)
          }}
        >
          <z-toggle-button-group-item value="stairs">Stairs</z-toggle-button-group-item>
          <z-toggle-button-group-item value="columns">Pillars</z-toggle-button-group-item>
          <z-toggle-button-group-item value="roofs">Roofs</z-toggle-button-group-item>
        </z-toggle-button-group>

        <z-separator is-vertical class="float-sep"></z-separator>

        {#if editorState.structureKind === 'stairs'}
          {#each STAIR_STYLES as st (st)}
            {@const isStActive = editorState.stairStyle === st}
            <button
              type="button"
              class="mat-chip"
              class:is-active={isStActive}
              aria-pressed={isStActive}
              onclick={() => editorState.onSetStairStyle(st)}
            >
              <span class="mat-chip-swatch" style:background-color={stairStyleColors[st]}></span>
              <span>{st}</span>
            </button>
          {/each}
          <z-separator is-vertical class="float-sep"></z-separator>
          <z-toggle-button-group
            class="build-toggle-group"
            kind="outline"
            size="xs"
            value={[editorState.stairWidth]}
            aria-label="Stair width"
            onchange={(e: Event) => {
              const v = readGroupVal(e) as 'narrow' | 'standard' | 'wide' | undefined
              if (v) editorState.onSetStairWidth(v)
            }}
          >
            <z-toggle-button-group-item value="narrow">1.1 m</z-toggle-button-group-item>
            <z-toggle-button-group-item value="standard">1.8 m</z-toggle-button-group-item>
            <z-toggle-button-group-item value="wide">2.8 m</z-toggle-button-group-item>
          </z-toggle-button-group>
        {:else if editorState.structureKind === 'columns'}
          <z-toggle-button-group
            class="build-toggle-group"
            kind="outline"
            size="xs"
            value={[editorState.supportKind]}
            aria-label="Support type"
            onchange={(e: Event) => {
              const v = readGroupVal(e) as 'column' | 'beam' | undefined
              if (v) editorState.onSetSupportKind(v)
            }}
          >
            <z-toggle-button-group-item value="column">Column</z-toggle-button-group-item>
            <z-toggle-button-group-item value="beam">Beam</z-toggle-button-group-item>
          </z-toggle-button-group>
          <z-separator is-vertical class="float-sep"></z-separator>
          {#each supportStyles as sp (sp.id)}
            <button
              type="button"
              class="surface-tile"
              class:is-active={editorState.supportStyle === sp.id}
              aria-label="{sp.id} finish"
              aria-pressed={editorState.supportStyle === sp.id}
              title={sp.id}
              style:--tile-color={sp.color}
              onclick={() => editorState.onSetSupportStyle(sp.id)}
            ></button>
          {/each}
        {:else}
          {#each [...ROOF_STYLES, 'None'] as rf (rf)}
            {@const isRfActive = editorState.activeRoofStyle === rf}
            <z-button
              kind={isRfActive ? 'soft' : 'ghost'}
              size="xs"
              aria-pressed={isRfActive}
              onclick={() => editorState.onSetActiveRoofStyle(rf)}
            >
              {rf === 'None' ? 'Open' : rf}
            </z-button>
          {/each}
          <z-separator is-vertical class="float-sep"></z-separator>
          {#each BUILDING_TINTS as tint (tint.label)}
            <button
              type="button"
              class="tint-dot"
              class:is-natural={tint.color === null}
              aria-label="{tint.label} roof tint"
              aria-pressed={editorState.activeRoofTint === tint.color}
              title={tint.label}
              style:--swatch={tint.color ?? '#334d50'}
              onclick={() => editorState.onSetActiveRoofTint(tint.color)}
            ></button>
          {/each}
        {/if}
      </div>
    {:else if editorState.buildTool === 'Wallpaper'}
<<<<<<< HEAD
      <div use:rail class="tool-subbar" role="group" aria-label="Wallpaper patterns and colors">
        {#each WALL_FINISHES as wf (wf)}
          {@const isWfActive = editorState.activeWallFinish === wf && !editorState.isEyedropper}
          <button
            type="button"
            class="surface-tile"
            class:is-active={isWfActive}
            data-skin={wf}
            aria-label="{wf} wallpaper"
            aria-pressed={isWfActive}
            title={wf}
            style:--tile-color={wallSwatch(wf)}
            onclick={() => {
              if (editorState.isEyedropper) editorState.onToggleEyedropper()
              editorState.onSetActiveWallFinish(wf)
            }}
          ></button>
        {/each}

        <z-separator is-vertical class="float-sep"></z-separator>

        {#each BUILDING_TINTS as tint (tint.label)}
          <button
            type="button"
            class="tint-dot"
            class:is-natural={tint.color === null}
            aria-label="{tint.label} tint"
            aria-pressed={editorState.activeWallTint === tint.color}
            title={tint.label}
            style:--swatch={tint.color ?? '#8c8c92'}
            onclick={() => editorState.onSetActiveWallTint(tint.color)}
          ></button>
        {/each}

        <z-separator is-vertical class="float-sep"></z-separator>

        <z-button
          kind={editorState.isEyedropper ? 'solid' : 'ghost'}
          size="xs"
          is-icon
          aria-label="Sample wallpaper from a wall"
          aria-pressed={editorState.isEyedropper}
          title="Sample wallpaper"
          onclick={() => editorState.onToggleEyedropper()}
        >
          <Icon name="Eyedropper" class="float-icon" />
        </z-button>
      </div>
=======
      {#if patternsOpen && editorState.finishTarget === 'wall'}
        <div use:rail class="tool-subbar" role="group" aria-label="Wall finish library">
          <z-button size="sm" kind="ghost" onclick={closePatterns}>Back</z-button>
          <z-popover placement="top-start" aria-label="Wall finish families">
            <z-button slot="trigger" size="sm" kind="soft">{familyName(patternFamily)}</z-button>
            <div class="pattern-family-menu">
              {#each families as family (family)}
                <z-button
                  size="sm"
                  kind={patternFamily === family ? 'soft' : 'ghost'}
                  aria-pressed={patternFamily === family}
                  onclick={(event: MouseEvent) => {
                    patternFamily = family
                    const popover = (event.currentTarget as HTMLElement).closest('z-popover') as
                      (HTMLElement & { isOpen?: boolean }) | null
                    const trigger = popover?.querySelector<HTMLElement>('[slot=trigger]')
                    if (popover) popover.isOpen = false
                    const focusable = trigger?.shadowRoot?.querySelector('button') ?? trigger
                    focusable?.focus()
                  }}
                >{familyName(family)}</z-button>
              {/each}
            </div>
          </z-popover>
          {#each patternStrip as pattern (pattern.id)}
            <z-button
              size="md"
              kind={editorState.activeWallFinish === pattern.id ? 'solid' : 'ghost'}
              aria-pressed={editorState.activeWallFinish === pattern.id}
              aria-label={pattern.name}
              title={pattern.name}
              onclick={() => {
                if (editorState.activeWallFinish !== pattern.id) editorState.onSetActiveWallTint(null)
                editorState.onSetActiveWallFinish(pattern.id)
              }}
            >
              <span
                class="pattern-swatch-image"
                style:background-image={'url(' + WALL_FINISH_SWATCH_ATLAS + ')'}
                style:background-position={((pattern.index % 10) * 100 / 9) + '% ' +
                  (Math.floor(pattern.index / 10) * 100 / 9) + '%'}
                aria-hidden="true"
              ></span>
            </z-button>
          {/each}
        </div>
      {:else}
        <div use:rail class="tool-subbar" aria-label="Surface paint brush">
          <z-toggle-button-group
            class="build-toggle-group"
            kind="outline"
            size="xs"
            value={[editorState.finishScope]}
            aria-label="Paint scope"
            onchange={(e: Event) => {
              const v = readGroupVal(e) as FinishScopeKind | undefined
              if (v) editorState.onSetFinishScope(v)
            }}
          >
            <z-toggle-button-group-item value="face">Side</z-toggle-button-group-item>
            <z-toggle-button-group-item value="room">Room</z-toggle-button-group-item>
            <z-toggle-button-group-item value="exterior">Exterior</z-toggle-button-group-item>
          </z-toggle-button-group>

          <z-button
            kind={editorState.isEyedropper ? 'solid' : 'ghost'}
            size="xs"
            is-icon
            aria-label="Sample finish from world"
            aria-pressed={editorState.isEyedropper}
            title="Sample finish"
            onclick={() => editorState.onToggleEyedropper()}
          >
            <Icon name="Eyedropper" class="float-icon" />
          </z-button>

          <z-separator is-vertical class="float-sep"></z-separator>

          <z-toggle-button-group
            class="build-toggle-group"
            kind="outline"
            size="xs"
            value={[editorState.finishTarget]}
            aria-label="Material palette"
            onchange={(e: Event) => {
              const v = readGroupVal(e) as 'wall' | 'floor' | undefined
              if (v) editorState.onSetFinishTarget(v)
            }}
          >
            <z-toggle-button-group-item value="wall">Wall</z-toggle-button-group-item>
            <z-toggle-button-group-item value="floor">Floor</z-toggle-button-group-item>
          </z-toggle-button-group>

          {#if editorState.finishTarget === 'wall'}
            <z-button bind:this={patternButton} size="sm" kind="soft" onclick={() => {
              if (activePattern) patternFamily = activePattern.family
              patternsOpen = true
            }}>{activePattern?.name ?? 'Wall patterns'}</z-button>
            {#each WALL_FINISHES as wf (wf)}
              <button
                type="button"
                class="surface-tile"
                class:is-active={editorState.activeWallFinish === wf}
                data-skin={wf}
                aria-label="{wf} wall finish"
                aria-pressed={editorState.activeWallFinish === wf}
                title={wf}
                style:--tile-color={wallSwatch(wf)}
                onclick={() => editorState.onSetActiveWallFinish(wf)}
              ></button>
            {/each}
            <z-separator is-vertical class="float-sep"></z-separator>
            {#each BUILDING_TINTS as tint (tint.label)}
              <button
                type="button"
                class="tint-dot"
                class:is-natural={tint.color === null}
                aria-label="{tint.label} tint"
                aria-pressed={editorState.activeWallTint === tint.color}
                title={tint.label}
                style:--swatch={tint.color ?? '#8c8c92'}
                onclick={() => editorState.onSetActiveWallTint(tint.color)}
              ></button>
            {/each}
          {:else}
            {#each FLOOR_FINISHES as ff (ff)}
              <button
                type="button"
                class="surface-tile"
                class:is-active={editorState.activeFloorFinish === ff}
                data-skin={ff}
                aria-label="{ff} floor finish"
                aria-pressed={editorState.activeFloorFinish === ff}
                title={ff}
                style:--tile-color={floorSwatch(ff)}
                onclick={() => editorState.onSetActiveFloorFinish(ff)}
              ></button>
            {/each}
            <z-separator is-vertical class="float-sep"></z-separator>
            {#each BUILDING_TINTS as tint (tint.label)}
              <button
                type="button"
                class="tint-dot"
                class:is-natural={tint.color === null}
                aria-label="{tint.label} tint"
                aria-pressed={editorState.activeFloorTint === tint.color}
                title={tint.label}
                style:--swatch={tint.color ?? '#8c8c92'}
                onclick={() => editorState.onSetActiveFloorTint(tint.color)}
              ></button>
            {/each}
          {/if}
        </div>
      {/if}
>>>>>>> a1403c06cad0377bb26f40ba8caa8e0e44eebd0f
    {:else if editorState.buildTool === 'Ground' || isPathSelected}
      <div use:rail class="tool-subbar" aria-label="Ground and landscaping">
        {#if !isPathSelected}
          <z-toggle-button-group
            class="build-toggle-group"
            kind="outline"
            size="xs"
            value={[editorState.groundKind]}
            aria-label="Ground tool"
            onchange={(e: Event) => {
              const v = readGroupVal(e) as GroundSubKind | undefined
              if (v) editorState.onSetGroundKind(v)
            }}
          >
            <z-toggle-button-group-item value="paths">Paths</z-toggle-button-group-item>
            <z-toggle-button-group-item value="greenery">Greenery</z-toggle-button-group-item>
          </z-toggle-button-group>
          <z-separator is-vertical class="float-sep"></z-separator>
        {/if}

        {#if editorState.groundKind === 'paths' || isPathSelected}
          {#each pathSurfaces as surface (surface.id)}
            {@const isSurfaceActive = editorState.pathSurface === surface.id}
            <button
              type="button"
              class="path-tile"
              class:is-active={isSurfaceActive}
              aria-label={surface.label}
              aria-pressed={isSurfaceActive}
              title={surface.id}
              onclick={() => editorState.onSetPathSurface(surface.id)}
            >
              {#if surface.id === 'Dirt'}
                <svg viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true">
                  <rect width="64" height="64" fill="#b8895e" />
                  <circle cx="16" cy="22" r="4" fill="#d9b38c" opacity="0.65" />
                  <circle cx="44" cy="38" r="3.5" fill="#8c613f" opacity="0.6" />
                </svg>
              {:else if surface.id === 'Gravel'}
                <svg viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true">
                  <rect width="64" height="64" fill="#a5a199" />
                  <circle cx="18" cy="18" r="5" fill="#c7c3ba" />
                  <circle cx="42" cy="22" r="5" fill="#827e76" />
                  <circle cx="28" cy="44" r="5.5" fill="#d2cec6" />
                </svg>
              {:else if surface.id === 'Concrete'}
                <svg viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true">
                  <rect width="64" height="64" fill="#c7c5bd" />
                  <line x1="32" y1="0" x2="32" y2="64" stroke="#94928a" stroke-width="3" />
                </svg>
              {:else if surface.id === 'Asphalt'}
                <svg viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true">
                  <rect width="64" height="64" fill="#484d53" />
                  <rect x="0" y="20" width="64" height="24" fill="#545960" opacity="0.45" />
                </svg>
              {:else if surface.id === 'Stone'}
                <svg viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true">
                  <rect width="64" height="64" fill="#68706c" />
                  <rect x="3" y="3" width="27" height="26" rx="3" fill="#b4bab5" />
                  <rect x="34" y="3" width="27" height="26" rx="3" fill="#9ea6a1" />
                  <rect x="3" y="33" width="58" height="28" rx="3" fill="#adb4af" />
                </svg>
              {:else}
                <svg viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true">
                  <rect width="64" height="64" fill="#5e3d28" />
                  <rect x="0" y="2" width="64" height="18" fill="#c7915f" />
                  <rect x="0" y="23" width="64" height="18" fill="#b27b4c" />
                  <rect x="0" y="44" width="64" height="18" fill="#cc9766" />
                </svg>
              {/if}
            </button>
          {/each}

          <z-separator is-vertical class="float-sep"></z-separator>

          <z-toggle-button-group
            class="build-toggle-group"
            kind="outline"
            size="xs"
            is-icon
            value={[editorState.pathWidth]}
            aria-label="Path width"
            onchange={(e: Event) => {
              const v = readGroupVal(e)
              if (v) editorState.onSetPathWidth(v)
            }}
          >
            {#each pathWidths as w (w.id)}
              <z-toggle-button-group-item value={w.id} aria-label={w.label} title={w.id}>
                <span class="path-width-glyph" style:width="{w.barWidth}px" aria-hidden="true"></span>
              </z-toggle-button-group-item>
            {/each}
          </z-toggle-button-group>

          {#if editorState.canMergePaths}
            <z-button
              kind="soft"
              size="xs"
              aria-label="Merge overlapping paths"
              onclick={() => editorState.onMergeSelectedPaths()}
            >
              <Icon name="Merge" class="float-icon" />
              <span>Merge</span>
            </z-button>
          {/if}

          {#if editorState.hasSelectedPath}
            <z-button
              kind="soft"
              tone="danger"
              size="xs"
              onclick={() => editorState.onEraseSelectedPath()}
            >
              Delete
            </z-button>
            <z-button
              kind="ghost"
              size="xs"
              onclick={() => editorState.onClearPathSelection()}
            >
              ✓ Done
            </z-button>
          {/if}
        {:else}
          <z-toggle-button-group
            class="build-toggle-group"
            kind="outline"
            size="xs"
            value={[editorState.greeneryMode]}
            aria-label="Greenery mode"
            onchange={(e: Event) => {
              const v = readGroupVal(e) as 'place' | 'brush' | 'erase' | undefined
              if (v) editorState.onSetGreeneryMode(v)
            }}
          >
            <z-toggle-button-group-item value="place">Place 1</z-toggle-button-group-item>
            <z-toggle-button-group-item value="brush">Brush</z-toggle-button-group-item>
            <z-toggle-button-group-item value="erase">Erase</z-toggle-button-group-item>
          </z-toggle-button-group>

          {#if editorState.greeneryMode === 'brush' || editorState.greeneryMode === 'erase'}
            <z-separator is-vertical class="float-sep"></z-separator>
            <z-toggle-button-group
              class="build-toggle-group"
              kind="outline"
              size="xs"
              is-icon
              value={[editorState.greenerySize]}
              aria-label="Brush size"
              onchange={(e: Event) => {
                const v = readGroupVal(e)
                if (v) editorState.onSetGreenerySize(v)
              }}
            >
              {#each BRUSH_SIZES as b (b.id)}
                <z-toggle-button-group-item value={b.id} aria-label={b.label} title={b.id}>
                  <span
                    class="brush-size-dot"
                    style:width="{b.dotSize}px"
                    style:height="{b.dotSize}px"
                    aria-hidden="true"
                  ></span>
                </z-toggle-button-group-item>
              {/each}
            </z-toggle-button-group>
          {/if}

          {#if editorState.greeneryMode === 'brush'}
            <z-popover placement="top-end" aria-label="Brush settings">
              <z-button
                slot="trigger"
                kind="ghost"
                size="xs"
                is-icon
                aria-label="Adjust density and scale"
                title="Adjust"
              >
                <Icon name="Sliders" class="float-icon" />
              </z-button>
              <div class="greenery-adjust-panel">
                <div class="greenery-slider-row">
                  <div class="greenery-slider-head">
                    <span>Density</span>
                    <output>{Math.round(editorState.greeneryDensity * 100)}%</output>
                  </div>
                  <z-slider
                    aria-label="Plant density"
                    min={0.15}
                    max={1}
                    step={0.05}
                    value={editorState.greeneryDensity}
                    oninput={(e: Event) => editorState.onSetGreeneryDensity(readSliderVal(e))}
                  ></z-slider>
                </div>
                <div class="greenery-slider-row">
                  <div class="greenery-slider-head">
                    <span>Size mix</span>
                    <output>±{Math.round(editorState.greeneryScaleVar * 100)}%</output>
                  </div>
                  <z-slider
                    aria-label="Scale variation"
                    min={0}
                    max={0.5}
                    step={0.05}
                    value={editorState.greeneryScaleVar}
                    oninput={(e: Event) => editorState.onSetGreeneryScaleVar(readSliderVal(e))}
                  ></z-slider>
                </div>
              </div>
            </z-popover>
          {/if}
        {/if}
      </div>
    {/if}

    {#if isGreeneryBrowserVisible}
      <div class="greenery-browser">
        {#if !greenerySearchOpen}
          <div class="greenery-browser-bar">
            <div use:rail class="greenery-chips" role="group" aria-label="Greenery categories">
              {#each greeneryChips as chip (chip)}
                <button
                  type="button"
                  class="greenery-chip"
                  aria-pressed={greeneryChip === chip}
                  onclick={() => (greeneryChip = chip)}
                >
                  {chip}
                </button>
              {/each}
            </div>
            <button
              type="button"
              class="greenery-search-toggle"
              aria-label="Search greenery"
              onclick={() => (greenerySearchOpen = true)}
            >
              <Icon name="Search" class="float-icon" />
            </button>
          </div>
        {/if}

        <div use:rail class="greenery-items" aria-label="Greenery catalog">
          {#if showMixCards}
            {#each GREENERY_MIXES as mix (mix.id)}
              {@const isMixActive = !editorState.greeneryAssetId && editorState.greeneryMix === mix.id}
              <button
                type="button"
                class="greenery-item"
                class:is-active={isMixActive}
                aria-label="{mix.label} mix"
                aria-pressed={isMixActive}
                title="{mix.label} (Mix)"
                onclick={() => editorState.onSetGreeneryMix(mix.id)}
              >
                <img src={mix.thumbnail} alt="" loading="lazy" draggable="false" />
                <span class="mix-badge" aria-hidden="true"><i></i><i></i><i></i></span>
              </button>
            {/each}
          {/if}

          {#each filteredGreeneryAssets as asset (asset.id)}
            {@const thumb = getPlantThumbSrc(asset)}
            {@const isAssetActive = editorState.greeneryAssetId === asset.id}
            <button
              type="button"
              class="greenery-item"
              class:is-active={isAssetActive}
              aria-label={asset.name}
              aria-pressed={isAssetActive}
              title={asset.name}
              onclick={() => editorState.onSetGreeneryAsset(asset)}
            >
              {#if thumb && !brokenPlantThumbs[asset.id]}
                <img
                  src={thumb}
                  alt=""
                  loading="lazy"
                  draggable="false"
                  onerror={() => (brokenPlantThumbs[asset.id] = true)}
                />
              {:else}
                <Icon name="Greenery" />
              {/if}
            </button>
          {/each}
        </div>

        {#if greenerySearchOpen}
          <div class="greenery-search-row" role="search">
            <z-input
              placeholder="Search trees, bushes, flowers..."
              type="search"
              size="sm"
              can-clear
              aria-label="Search greenery"
              value={greeneryQuery}
              oninput={(e: Event) => {
                const target = e.currentTarget as HTMLElement & { value?: string }
                greeneryQuery = String(target.value ?? '')
              }}
            ></z-input>
            <z-button
              kind="ghost"
              size="sm"
              onclick={() => {
                greenerySearchOpen = false
                greeneryQuery = ''
              }}
            >
              Done
            </z-button>
          </div>
        {/if}
      </div>
    {/if}
  {/if}

  {#snippet dock()}
    {#if !isInspectorOpen && !greenerySearchOpen}
      <nav use:rail id="choices" class="dock-rail" aria-label="Construction tools">
        {#each buildTools as item (item.id)}
          <z-button
            class="dock-tab"
            kind="ghost"
            size="sm"
            aria-pressed={editorState.buildTool === item.id}
            onclick={() => editorState.onSelectBuildTool(item.id)}
          >
            <span class="dock-tab-body">
              <Icon name={item.id} />
              <span>{item.label}</span>
            </span>
          </z-button>
        {/each}
      </nav>
    {/if}
  {/snippet}
</EditorDock>

<style>
  .pattern-family-menu {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1);
    padding: var(--space-2);
  }

  .pattern-swatch-image {
    display: block;
    inline-size: 2rem;
    block-size: 2rem;
    border-radius: var(--radius-sm);
    background-size: 1000% 1000%;
  }
</style>
