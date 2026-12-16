<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-popover'
  import '@tasteee/zest/z-separator'
  import '@tasteee/zest/z-slider'
  import '@tasteee/zest/z-toggle-button-group'
  import '@tasteee/zest/z-toggle-button-group-item'
  import { rail } from './rail'
  import { editorState, type BuildChoiceItem, type CatalogAsset } from '../state/editor.svelte'
  import { GREENERY_MIXES, BRUSH_SIZES } from '../engine/greenery.js'
  import { foliage } from '../engine/plants.js'
  import EditorDock from './EditorDock.svelte'
  import Icon from './Icon.svelte'

  const nounTools = ['Walls', 'Openings', 'Decks', 'Stairs', 'Surfaces', 'Paths', 'Greenery'] as const
  const deckModes = ['Deck', 'Railing', 'Fence'] as const
  const greeneryChips = ['All', 'Trees', 'Blossoms', 'Bushes', 'Flowers', 'Mixes'] as const
  const localPlants: CatalogAsset[] = Object.values(foliage) as CatalogAsset[]
  const pathSurfaces = [
    { id: 'Dirt', label: 'Dirt path' },
    { id: 'Stone', label: 'Stone path' },
    { id: 'Planks', label: 'Plank path' }
  ] as const
  const pathWidths = [
    { id: 'Narrow', label: 'Narrow width (1.3 m)', barWidth: 3 },
    { id: 'Standard', label: 'Standard width (2.1 m)', barWidth: 7 },
    { id: 'Wide', label: 'Wide width (3.1 m)', barWidth: 12 }
  ] as const

  let wallGroupEl = $state<(HTMLElement & { value?: string[] }) | null>(null)
  let deckGroupEl = $state<(HTMLElement & { value?: string[] }) | null>(null)
  let widthGroupEl = $state<(HTMLElement & { value?: string[] }) | null>(null)
  let greeneryModeEl = $state<(HTMLElement & { value?: string[] }) | null>(null)
  let greenerySizeEl = $state<(HTMLElement & { value?: string[] }) | null>(null)
  let greeneryChip = $state('All')
  let greenerySearchOpen = $state(false)
  let greeneryQuery = $state('')
  let brokenPlantThumbs = $state<Record<string, boolean>>({})

  let isSelectMode = $derived(editorState.buildTool === 'Select')
  let hasDetails = $derived(editorState.buildDetails.length > 0)
  let isPathBarVisible = $derived(
    (editorState.buildTool === 'Paths' && !hasDetails) ||
      (isSelectMode && editorState.hasSelectedPath && !hasDetails)
  )
  let isGreeneryBarVisible = $derived(editorState.buildTool === 'Greenery' && !hasDetails)
  let isGreeneryBrowserVisible = $derived(
    isGreeneryBarVisible && editorState.greeneryMode !== 'erase'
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
        return /\b(tree|maple|birch|palm|oak|pine|spruce|willow|cypress|cedar|elm|apple|magnolia|aspen|banyan|sycamore)\b/.test(text)
      }
      if (greeneryChip === 'Blossoms') {
        return /\b(blossom|cherry|dogwood|magnolia|flowering)\b/.test(text)
      }
      if (greeneryChip === 'Bushes') {
        return /\b(bush|shrub|boxwood|hedge|fern|ivy|grass|tuft|reed|bamboo)\b/.test(text)
      }
      if (greeneryChip === 'Flowers') {
        return /\b(flower|rose|hydrangea|lavender|tulip|daisy|sunflower|lily|azalea|bloom|petal)\b/.test(text)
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
  let isWallPillVisible = $derived(editorState.buildTool === 'Walls' && !hasDetails)
  let isDeckPillVisible = $derived(editorState.buildTool === 'Decks' && !hasDetails)
  let isSelectionActions = $derived(isSelectMode && hasDetails && editorState.selectionCount > 0)

  let clearChoice = $derived(editorState.buildDetails.find(item => item.label === 'Clear'))
  let eraseChoice = $derived(editorState.buildDetails.find(item => item.label === 'Erase'))
  let regularDetails = $derived<BuildChoiceItem[]>(
    isSelectionActions
      ? editorState.buildDetails.filter(item => item.label !== 'Clear' && item.label !== 'Erase')
      : editorState.buildDetails
  )

  const handleWallChange = (event: Event) => {
    const target = event.currentTarget as HTMLElement & { value?: string[] }
    const next = target.value?.[0]
    if (next === 'room' || next === 'single') {
      const wantsRoom = next === 'room'
      if (editorState.isRoomTool !== wantsRoom) editorState.onToggleRoomTool()
      return
    }
    if (wallGroupEl) wallGroupEl.value = [editorState.isRoomTool ? 'room' : 'single']
  }

  const handleDeckChange = (event: Event) => {
    const target = event.currentTarget as HTMLElement & { value?: string[] }
    const next = target.value?.[0]
    if (next) {
      editorState.onSetDeckTool(next)
      return
    }
    if (deckGroupEl) deckGroupEl.value = [editorState.deckTool]
  }

  const handleWidthChange = (event: Event) => {
    const target = event.currentTarget as HTMLElement & { value?: string[] }
    const next = target.value?.[0]
    if (next) {
      editorState.onSetPathWidth(next)
      return
    }
    if (widthGroupEl) widthGroupEl.value = [editorState.pathWidth]
  }

  const handleGreeneryModeChange = (event: Event) => {
    const target = event.currentTarget as HTMLElement & { value?: string[] }
    const next = target.value?.[0]
    if (next === 'place' || next === 'brush' || next === 'erase') {
      editorState.onSetGreeneryMode(next)
      return
    }
    if (greeneryModeEl) greeneryModeEl.value = [editorState.greeneryMode]
  }

  const handleGreenerySizeChange = (event: Event) => {
    const target = event.currentTarget as HTMLElement & { value?: string[] }
    const next = target.value?.[0]
    if (next) {
      editorState.onSetGreenerySize(next)
      return
    }
    if (greenerySizeEl) greenerySizeEl.value = [editorState.greenerySize]
  }

  const readSliderVal = (event: Event): number => {
    const custom = event as CustomEvent<{ value?: unknown }>
    if (custom.detail && 'value' in custom.detail) return Number(custom.detail.value)
    return Number((event.currentTarget as HTMLElement & { value?: unknown }).value ?? 0)
  }

  const handleNounClick = (noun: string) => {
    if (isSelectMode) {
      editorState.onSetSelectFilter(noun)
      return
    }
    editorState.onSelectBuildTool(noun)
  }

  const isNounActive = (noun: string): boolean => {
    if (isSelectMode) return editorState.selectFilter === noun
    return editorState.buildTool === noun
  }
</script>

<EditorDock id="houseTray" class="build-dock" hidden={editorState.mode !== 'build'}>
  {#snippet toasts()}
    <div class="build-float-row">
      {#if hasDetails}
        <!-- Contextual Selection Action Bar OR Detail/Swatch Pill -->
        <div class="build-float-pill build-detail-pill">
          <div use:rail class="build-detail-rail">
            {#each regularDetails as item (item.label)}
              <z-button
                class="float-detail-btn"
                kind={item.active ? 'soft' : 'ghost'}
                size="xs"
                aria-pressed={item.active}
                onclick={item.onClick}
              >
                {#if item.swatch}
                  <span class="detail-swatch-mini" data-skin={item.skin} style:background-color={item.swatch}></span>
                {:else}
                  <Icon name={item.label} class="float-icon" />
                {/if}
                <span>{item.label}</span>
              </z-button>
            {/each}

            {#if isSelectionActions}
              <z-separator is-vertical class="float-sep"></z-separator>
              <z-button
                class="float-detail-btn"
                kind={editorState.isMultiSelect ? 'soft' : 'ghost'}
                size="xs"
                aria-pressed={editorState.isMultiSelect}
                onclick={() => editorState.onToggleMultiSelect()}
              >
                <Icon name="Plus" class="float-icon" />
                <span>Multi</span>
              </z-button>
              {#if eraseChoice}
                <z-button
                  class="float-delete-btn"
                  kind="soft"
                  size="xs"
                  tone="danger"
                  onclick={eraseChoice.onClick}
                >
                  Delete
                </z-button>
              {/if}
            {/if}
          </div>

          {#if clearChoice}
            <z-separator is-vertical class="float-sep"></z-separator>
            <z-button
              class="float-close-btn"
              kind="ghost"
              size="xs"
              is-icon
              aria-label="Clear selection"
              title="Clear selection"
              onclick={clearChoice.onClick}
            >
              <Icon name="Clear" class="float-icon" />
            </z-button>
          {/if}
        </div>
      {:else}
        <div class="build-float-main">
          {#if isWallPillVisible}
            <div class="build-float-pill">
              <z-toggle-button-group
                bind:this={wallGroupEl}
                class="build-toggle-group"
                kind="outline"
                size="xs"
                value={[editorState.isRoomTool ? 'room' : 'single']}
                aria-label="Wall drawing mode"
                onchange={handleWallChange}
              >
                <z-toggle-button-group-item value="single">Single</z-toggle-button-group-item>
                <z-toggle-button-group-item value="room">Room</z-toggle-button-group-item>
              </z-toggle-button-group>
            </div>
          {:else if isDeckPillVisible}
            <div class="build-float-pill">
              <z-toggle-button-group
                bind:this={deckGroupEl}
                class="build-toggle-group"
                kind="outline"
                size="xs"
                value={[editorState.deckTool]}
                aria-label="Deck tool mode"
                onchange={handleDeckChange}
              >
                {#each deckModes as mode (mode)}
                  <z-toggle-button-group-item value={mode}>{mode}</z-toggle-button-group-item>
                {/each}
              </z-toggle-button-group>
            </div>
          {:else if isPathBarVisible}
            <div id="pathBar" class="build-float-pill" aria-label="Path style">
              <div class="path-materials" role="group" aria-label="Path material">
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
                        <defs>
                          <linearGradient id="dirtGrad" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stop-color="#cca074" />
                            <stop offset="55%" stop-color="#b8895e" />
                            <stop offset="100%" stop-color="#9b7049" />
                          </linearGradient>
                        </defs>
                        <rect width="64" height="64" fill="url(#dirtGrad)" />
                        <path d="M0 0h64v8Q48 12 32 9T0 10Z" fill="#8b623f" opacity="0.5" />
                        <path d="M0 56Q20 52 40 55T64 53v11H0Z" fill="#7d5636" opacity="0.55" />
                        <circle cx="15" cy="22" r="3" fill="#d9b38c" opacity="0.65" />
                        <circle cx="44" cy="18" r="2.2" fill="#8c613f" opacity="0.6" />
                        <circle cx="29" cy="34" r="3.5" fill="#a2754d" opacity="0.65" />
                        <circle cx="51" cy="39" r="2.6" fill="#d6ae85" opacity="0.6" />
                      </svg>
                    {:else if surface.id === 'Stone'}
                      <svg viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true">
                        <rect width="64" height="64" fill="#68706c" />
                        <rect x="2" y="2" width="28" height="19" rx="3" fill="#b4bab5" />
                        <rect x="33" y="2" width="29" height="19" rx="3" fill="#9ea6a1" />
                        <rect x="2" y="24" width="18" height="17" rx="3" fill="#99a19c" />
                        <rect x="23" y="24" width="24" height="17" rx="3" fill="#bec4be" />
                        <rect x="50" y="24" width="12" height="17" rx="3" fill="#a7afa9" />
                        <rect x="2" y="44" width="32" height="18" rx="3" fill="#adb4af" />
                        <rect x="37" y="44" width="25" height="18" rx="3" fill="#959d98" />
                      </svg>
                    {:else}
                      <svg viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true">
                        <rect width="64" height="64" fill="#5e3d28" />
                        <rect x="0" y="1" width="64" height="14" fill="#c7915f" />
                        <rect x="0" y="17" width="64" height="14" fill="#b27b4c" />
                        <rect x="0" y="33" width="64" height="14" fill="#cc9766" />
                        <rect x="0" y="49" width="64" height="14" fill="#a97345" />
                      </svg>
                    {/if}
                  </button>
                {/each}
              </div>

              <z-separator is-vertical class="float-sep"></z-separator>

              <z-toggle-button-group
                bind:this={widthGroupEl}
                class="build-toggle-group"
                kind="outline"
                size="xs"
                is-icon
                value={[editorState.pathWidth]}
                aria-label="Path width"
                onchange={handleWidthChange}
              >
                {#each pathWidths as w (w.id)}
                  <z-toggle-button-group-item value={w.id} aria-label={w.label} title={w.id}>
                    <span class="path-width-glyph" style:width="{w.barWidth}px" aria-hidden="true"></span>
                  </z-toggle-button-group-item>
                {/each}
              </z-toggle-button-group>

              {#if editorState.hasSelectedPath}
                <z-separator is-vertical class="float-sep"></z-separator>
                <z-button
                  class="float-delete-btn"
                  kind="soft"
                  tone="danger"
                  size="xs"
                  is-icon
                  aria-label="Erase path"
                  title="Erase path"
                  onclick={() => editorState.onEraseSelectedPath()}
                >
                  <Icon name="Erase" class="float-icon" />
                </z-button>
                <z-button
                  class="float-close-btn"
                  kind="ghost"
                  size="xs"
                  is-icon
                  aria-label="Deselect path"
                  title="Done"
                  onclick={() => editorState.onClearPathSelection()}
                >
                  <Icon name="Clear" class="float-icon" />
                </z-button>
              {/if}
            </div>
          {:else if isGreeneryBarVisible}
            <div id="greeneryBar" class="build-float-pill" aria-label="Greenery mode">
              <z-toggle-button-group
                bind:this={greeneryModeEl}
                class="build-toggle-group"
                kind="outline"
                size="xs"
                value={[editorState.greeneryMode]}
                aria-label="Greenery tool mode"
                onchange={handleGreeneryModeChange}
              >
                <z-toggle-button-group-item value="place">Place 1</z-toggle-button-group-item>
                <z-toggle-button-group-item value="brush">Brush</z-toggle-button-group-item>
                <z-toggle-button-group-item value="erase">Erase</z-toggle-button-group-item>
              </z-toggle-button-group>

              {#if editorState.greeneryMode === 'brush' || editorState.greeneryMode === 'erase'}
                <z-separator is-vertical class="float-sep"></z-separator>
                <z-toggle-button-group
                  bind:this={greenerySizeEl}
                  class="build-toggle-group"
                  kind="outline"
                  size="xs"
                  is-icon
                  value={[editorState.greenerySize]}
                  aria-label="Brush size"
                  onchange={handleGreenerySizeChange}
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
            </div>
          {:else if isSelectMode}
            <div class="build-float-pill">
              <z-button
                class="float-filter-btn"
                kind={!editorState.selectFilter ? 'soft' : 'ghost'}
                size="xs"
                aria-pressed={!editorState.selectFilter}
                onclick={() => editorState.onSetSelectFilter('')}
              >
                All
              </z-button>
              <z-button
                class="float-filter-btn"
                kind={editorState.isMultiSelect ? 'soft' : 'ghost'}
                size="xs"
                aria-pressed={editorState.isMultiSelect}
                onclick={() => editorState.onToggleMultiSelect()}
              >
                <Icon name="Plus" class="float-icon" />
                Multi
              </z-button>
            </div>
          {/if}
        </div>

        <!-- Pinned right-hand Select toggle across all creation tabs -->
        <div class="build-float-pill build-select-pill">
          <z-button
            class="float-select-btn"
            kind={isSelectMode ? 'soft' : 'ghost'}
            size="xs"
            aria-pressed={isSelectMode}
            onclick={() => editorState.onToggleSelect()}
          >
            <Icon name="Select" class="float-icon" />
            <span>Select</span>
          </z-button>
        </div>
      {/if}
    </div>
  {/snippet}

  {#if isGreeneryBrowserVisible}
    <div class="greenery-browser">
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
        {#if !greenerySearchOpen}
          <button
            type="button"
            class="greenery-search-toggle"
            aria-label="Search greenery"
            onclick={() => (greenerySearchOpen = true)}
          >
            <Icon name="Search" class="float-icon" />
          </button>
        {/if}
      </div>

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

  {#snippet dock()}
    <nav use:rail id="choices" class="dock-rail" aria-label={isSelectMode ? 'Selection filter' : 'Construction tools'}>
      {#each nounTools as tool (tool)}
        <z-button
          class="dock-tab"
          kind="ghost"
          size="sm"
          aria-pressed={isNounActive(tool)}
          onclick={() => handleNounClick(tool)}
        >
          <span class="dock-tab-body">
            <Icon name={tool} />
            <span>{tool}</span>
          </span>
        </z-button>
      {/each}
    </nav>
  {/snippet}
</EditorDock>
