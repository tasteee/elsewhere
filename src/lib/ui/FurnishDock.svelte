<script lang="ts">
  import { rail } from './rail'
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-tabs'
  import { onMount } from 'svelte'
  import { CATALOG_CHIPS, editorState, type CatalogAsset } from '../state/editor.svelte'
  import EditorDock from './EditorDock.svelte'
  import Icon from './Icon.svelte'
  import ItemInspector from './ItemInspector.svelte'
  import LightStudio from './LightStudio.svelte'
  import StyleStudio from './StyleStudio.svelte'

  let viewportEl = $state<HTMLDivElement | null>(null)
  let itemsEl = $state<HTMLDivElement | null>(null)
  let searchInputEl = $state<(HTMLElement & { value?: string }) | null>(null)
  let searchToggleEl = $state<HTMLElement | null>(null)
  let brokenThumbs = $state<Record<string, boolean>>({})
  let isExpanded = $state(false)
  let grabPoint: { id: number; y: number } | null = null
  let dragOffset = $state(0)

  let isSelected = $derived(Boolean(editorState.selectedRecord))
  let activeChip = $derived(editorState.categoryChip || 'All')
  let visibleItems = $derived(editorState.filteredItems.slice(0, editorState.itemLimit))
  let hasMore = $derived(editorState.filteredItems.length > editorState.itemLimit)
  let searchPlaceholder = $derived(
    'Search ' + editorState.catalogAssets.length.toLocaleString() + ' models'
  )

  let restingHeight = typeof window !== 'undefined' ? (window.visualViewport?.height ?? window.innerHeight) : 800

  const updateViewport = () => {
    const visual = window.visualViewport
    const height = visual?.height ?? window.innerHeight
    const hasFocus = document.activeElement === searchInputEl
    const isSearching = editorState.searchOpen && editorState.furnishOpen && !isSelected
    const tracksKeyboard = isSearching && (hasFocus || editorState.isKeyboardOpen)
    const keyboardDrop = restingHeight - height
    const isZoomed = (visual?.scale ?? 1) > 1.05
    const nextOpen = tracksKeyboard && !isZoomed && keyboardDrop > 120
    if (!hasFocus && !nextOpen) restingHeight = height

    editorState.isKeyboardOpen = nextOpen
    if (!viewportEl) return
    if (!nextOpen) {
      viewportEl.removeAttribute('style')
      return
    }
    viewportEl.style.top = (visual?.offsetTop ?? 0) + 'px'
    viewportEl.style.left = (visual?.offsetLeft ?? 0) + 'px'
    viewportEl.style.height = height + 'px'
    viewportEl.style.width = (visual?.width ?? window.innerWidth) + 'px'
  }

  const openSearch = () => {
    if (editorState.searchOpen) return
    restingHeight = window.visualViewport?.height ?? window.innerHeight
    editorState.searchOpen = true
    queueMicrotask(() => {
      searchInputEl?.focus({ preventScroll: true })
      updateViewport()
    })
  }

  const closeSearch = (restoreFocus = false) => {
    if (!editorState.searchOpen) return
    searchInputEl?.blur()
    editorState.closeSearch()
    updateViewport()
    if (restoreFocus) searchToggleEl?.focus({ preventScroll: true })
  }

  const handleSearchKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' && event.key !== 'Enter') return
    event.preventDefault()
    event.stopPropagation()
    closeSearch(true)
  }

  const handleSearchInput = (event: Event) => {
    const target = event.currentTarget as HTMLElement & { value?: string }
    editorState.searchQuery = String(target.value ?? '')
    editorState.itemLimit = 40
    if (itemsEl) itemsEl.scrollLeft = 0
  }

  const selectCategoryChip = (label: string) => {
    editorState.categoryChip = label === 'All' ? '' : label
    editorState.itemLimit = 40
    if (itemsEl) itemsEl.scrollLeft = 0
  }

  const handleCategoryTab = (event: Event) => {
    if (event.target !== event.currentTarget) return
    const next = (event as CustomEvent<{ value: string }>).detail?.value
    if (next) selectCategoryChip(next)
  }

  const startGrip = (event: PointerEvent) => {
    if (grabPoint || event.button !== 0) return
    grabPoint = { id: event.pointerId, y: event.clientY }
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  const moveGrip = (event: PointerEvent) => {
    if (event.pointerId !== grabPoint?.id) return
    dragOffset = Math.max(-40, Math.min(40, event.clientY - grabPoint.y))
  }

  const finishGrip = (event: PointerEvent) => {
    if (event.pointerId !== grabPoint?.id) return
    const travel = event.clientY - grabPoint.y
    grabPoint = null
    dragOffset = 0
    if (event.type !== 'pointerup') return
    if (Math.abs(travel) < 20) isExpanded = !isExpanded
    else isExpanded = travel < 0
  }

  const getThumbSrc = (asset: CatalogAsset): string => {
    if (!asset.thumbnail) return ''
    return new URL(asset.thumbnail, editorState.getAssetBase(asset)).href
  }

  $effect(() => {
    // Re-evaluate viewport docking whenever search/panel/selection state changes
    void editorState.searchOpen
    void editorState.furnishOpen
    void isSelected
    updateViewport()
  })

  onMount(() => {
    const visual = window.visualViewport
    if (visual) {
      visual.addEventListener('resize', updateViewport)
      visual.addEventListener('scroll', updateViewport)
      return () => {
        visual.removeEventListener('resize', updateViewport)
        visual.removeEventListener('scroll', updateViewport)
      }
    }
    window.addEventListener('resize', updateViewport)
    return () => window.removeEventListener('resize', updateViewport)
  })
</script>

<div id="furnishViewport" bind:this={viewportEl}>
  <EditorDock
    id="panel"
    class="furnish-dock {isSelected ? 'isSelected' : ''} {editorState.isKeyboardOpen ? 'isKeyboardOpen' : ''}"
    level={isExpanded && !isSelected && !editorState.isKeyboardOpen ? 'library' : 'browse'}
    dataInspector={isSelected ? editorState.inspectorView : ''}
    hidden={!editorState.furnishOpen ||
      (editorState.isWide && (!isSelected || editorState.inspectorView === 'selection'))}
    {dragOffset}
  >
    {#snippet grip()}
      {#if editorState.furnishOpen && !isSelected && !editorState.isKeyboardOpen}
        <button
          type="button"
          class="dock-grip"
          aria-label={isExpanded ? 'Collapse catalog' : 'Expand catalog'}
          aria-expanded={isExpanded}
          onpointerdown={startGrip}
          onpointermove={moveGrip}
          onpointerup={finishGrip}
          onpointercancel={finishGrip}
          onclick={(event: MouseEvent) => {
            if (event.detail === 0) isExpanded = !isExpanded
          }}
        >
          <span class="grip-mark"></span>
        </button>
      {/if}
    {/snippet}

    {#if editorState.furnishOpen}
      <ItemInspector />
      {#if editorState.inspectorView === 'studio' || editorState.inspectorView === 'origin'}
        <LightStudio />
      {/if}
      {#if editorState.inspectorView === 'style'}
        <StyleStudio />
      {/if}

      <div id="catalogTools">
        <z-tabs
          use:rail
          id="categoryChips"
          class="wardrobe-subtabs"
          kind="underline"
          value={activeChip}
          tabs={CATALOG_CHIPS.map(label => ({ value: label, label }))}
          onchange={handleCategoryTab}
        ></z-tabs>
        <div class="catalog-tool-actions">
          {#if !editorState.searchOpen}
            <z-button
              id="searchToggle"
              class="layer-icon-btn"
              kind="soft"
              size="sm"
              is-icon
              bind:this={searchToggleEl}
              aria-label="Search catalog"
              title="Search"
              aria-expanded={editorState.searchOpen}
              onclick={openSearch}
            >
              <Icon name="Search" />
            </z-button>
          {/if}
          {#if !editorState.isKeyboardOpen}
            <z-button
              class="layer-icon-btn"
              kind="soft"
              size="sm"
              is-icon
              aria-label={isExpanded ? 'Collapse catalog' : 'Expand catalog'}
              title={isExpanded ? 'Collapse' : 'Expand'}
              aria-expanded={isExpanded}
              onclick={() => (isExpanded = !isExpanded)}
            >
              <Icon name={isExpanded ? 'Collapse' : 'ChevronUp'} />
            </z-button>
          {/if}
        </div>
      </div>

      <div id="facets" hidden={!editorState.filtersOpen || !editorState.searchOpen}>
        <div use:rail class="facet-group" role="group" aria-label="Category filter">
          <z-button
            size="sm"
            kind={!editorState.selectedCategory ? 'solid' : 'ghost'}
            onclick={() => {
              editorState.selectedCategory = ''
              editorState.selectedTag = ''
              editorState.itemLimit = 40
              if (itemsEl) itemsEl.scrollLeft = 0
            }}
          >
            All categories
          </z-button>
          {#each editorState.categories as cat}
            <z-button
              size="sm"
              kind={editorState.selectedCategory === cat ? 'solid' : 'ghost'}
              onclick={() => {
                editorState.selectedCategory = editorState.selectedCategory === cat ? '' : cat
                editorState.selectedTag = ''
                editorState.itemLimit = 40
                if (itemsEl) itemsEl.scrollLeft = 0
              }}
            >
              {cat.replaceAll('-', ' ')}
            </z-button>
          {/each}
        </div>

        {#if editorState.tags.length > 0}
          <div use:rail class="facet-group" role="group" aria-label="Tag filter">
            <z-button
              size="sm"
              kind={!editorState.selectedTag ? 'solid' : 'ghost'}
              onclick={() => {
                editorState.selectedTag = ''
                editorState.itemLimit = 40
                if (itemsEl) itemsEl.scrollLeft = 0
              }}
            >
              All tags
            </z-button>
            {#each editorState.tags.slice(0, 24) as tag}
              <z-button
                size="sm"
                kind={editorState.selectedTag === tag ? 'solid' : 'ghost'}
                onclick={() => {
                  editorState.selectedTag = editorState.selectedTag === tag ? '' : tag
                  editorState.itemLimit = 40
                  if (itemsEl) itemsEl.scrollLeft = 0
                }}
              >
                {tag.replaceAll('-', ' ')}
              </z-button>
            {/each}
          </div>
        {/if}

        {#if editorState.activeFilterCount > 0}
          <z-button
            id="clearFilters"
            kind="ghost"
            size="sm"
            onclick={() => {
              editorState.clearFilters()
              if (itemsEl) itemsEl.scrollLeft = 0
            }}
          >
            Clear
          </z-button>
        {/if}
      </div>

      <div use:rail id="items" class="items" bind:this={itemsEl}>
        {#if visibleItems.length === 0}
          <span class="items-empty">No matches</span>
        {:else}
          {#each visibleItems as entry (entry.asset.id)}
            {@const asset = entry.asset}
            {@const group = entry.group}
            {@const thumb = getThumbSrc(asset)}
            <button
              class="item"
              type="button"
              aria-label={group?.name ?? asset.name}
              onpointerdown={event => {
                if (event.button === 0) editorState.onCardPointerDown(event, asset)
              }}
              onpointermove={event => editorState.onCardPointerMove(event)}
              onpointerup={event => editorState.onCardPointerUp(event)}
              onpointercancel={event => editorState.onCardPointerCancel(event)}
              onlostpointercapture={event => editorState.onCardPointerCancel(event)}
              ondragstart={event => event.preventDefault()}
              onclick={event => {
                if (event.detail === 0) editorState.onDropAtCenter(asset)
              }}
            >
              {#if thumb && !brokenThumbs[asset.id]}
                <img
                  src={thumb}
                  alt=""
                  loading="lazy"
                  draggable="false"
                  onerror={() => (brokenThumbs[asset.id] = true)}
                />
              {:else}
                <b aria-hidden="true">{asset.icon || '◇'}</b>
              {/if}
              {#if group}
                <span class="tile-finishes" aria-hidden="true">
                  {#each group.finishes.slice(0, 3) as finish (finish.asset.id)}
                    <i style:background-color={finish.color}></i>
                  {/each}
                </span>
              {/if}
            </button>
          {/each}
          {#if hasMore}
            <button
              type="button"
              class="items-more"
              onclick={() => (editorState.itemLimit += 40)}
            >
              More
            </button>
          {/if}
        {/if}
      </div>

      <div
        class="row"
        id="catalogSearch"
        role="search"
        hidden={!editorState.searchOpen}
        onfocusin={updateViewport}
      >
        <z-input
          id="search"
          bind:this={searchInputEl}
          placeholder={searchPlaceholder}
          type="search"
          size="sm"
          can-clear
          aria-label="Search models"
          value={editorState.searchQuery}
          oninput={handleSearchInput}
          onkeydown={handleSearchKeydown}
        ></z-input>
        <z-button
          id="filters"
          kind={editorState.activeFilterCount > 0 ? 'solid' : 'soft'}
          size="sm"
          class:active={editorState.activeFilterCount > 0}
          aria-expanded={editorState.filtersOpen}
          aria-controls="facets"
          onclick={() => (editorState.filtersOpen = !editorState.filtersOpen)}
        >
          {editorState.activeFilterCount > 0 ? `Filter ${editorState.activeFilterCount}` : 'Filter'}
        </z-button>
        <z-button id="searchDone" kind="ghost" size="sm" onclick={() => closeSearch(true)}>
          Done
        </z-button>
      </div>
    {/if}
  </EditorDock>
</div>

<style>
  .facet-group {
    display: flex;
    gap: var(--space-1);
    overflow-x: auto;
    scrollbar-width: none;
    padding-bottom: 2px;
  }
  .facet-group::-webkit-scrollbar {
    display: none;
  }
  .facet-group z-button {
    flex: none;
  }
  .items-empty {
    padding: var(--space-3);
    color: var(--text-secondary);
    font-size: var(--font-size-xs);
  }
</style>
