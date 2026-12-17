<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import { editorState, type CatalogAsset } from '../state/editor.svelte'

  let gridEl = $state<HTMLDivElement | null>(null)
  let brokenThumbs = $state<Record<string, boolean>>({})
  let copiedId = $state('')
  let copiedTimer = 0

  let isVisible = $derived(editorState.isWide && editorState.furnishOpen)
  let activeCategory = $derived(editorState.selectedCategory)
  let visibleItems = $derived(editorState.filteredItems.slice(0, editorState.itemLimit))
  let isArmed = $derived(Boolean(editorState.armedAsset))
  let placeholder = $derived(
    activeCategory
      ? 'Search ' + activeCategory.replaceAll('-', ' ')
      : 'Search ' + editorState.catalogAssets.length.toLocaleString() + ' models'
  )

  const resetScroll = () => {
    editorState.itemLimit = 60
    if (gridEl) gridEl.scrollTop = 0
  }

  const selectCategory = (category: string) => {
    editorState.categoryChip = ''
    editorState.selectedTag = ''
    editorState.selectedCategory = category
    resetScroll()
  }

  const handleSearch = (event: Event) => {
    const target = event.currentTarget as HTMLElement & { value?: string }
    editorState.searchQuery = String(target.value ?? '')
    resetScroll()
  }

  const handleSearchKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    ;(event.currentTarget as HTMLElement).blur()
  }

  const handleScroll = () => {
    if (!gridEl) return
    const nearEnd = gridEl.scrollTop + gridEl.clientHeight > gridEl.scrollHeight - 240
    if (nearEnd && editorState.filteredItems.length > editorState.itemLimit) {
      editorState.itemLimit += 60
    }
  }

  const getThumbSrc = (asset: CatalogAsset): string => {
    if (!asset.thumbnail) return ''
    return new URL(asset.thumbnail, editorState.getAssetBase(asset)).href
  }

  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id)
    } catch {
      return
    }
    copiedId = id
    clearTimeout(copiedTimer)
    copiedTimer = window.setTimeout(() => (copiedId = ''), 1200)
  }

  // Opening the catalog starts on the full list.
  $effect(() => {
    if (!isVisible) return
    if (editorState.itemLimit < 60) editorState.itemLimit = 60
  })
</script>

{#if isVisible}
  <aside id="catalogPanel" aria-label="Catalog">
    <header class="catalog-head">
      <z-input
        id="catalogSearchInput"
        type="search"
        size="sm"
        can-clear
        aria-label="Search models"
        {placeholder}
        value={editorState.searchQuery}
        oninput={handleSearch}
        onkeydown={handleSearchKeydown}
      ></z-input>
      <z-button
        kind={editorState.snapDensity > 1 ? 'solid' : 'soft'}
        size="sm"
        title="Snap grid density (G)"
        aria-label="Snap grid density {editorState.snapDensity}x"
        onclick={() => editorState.onCycleSnap()}
      >
        Grid {editorState.snapDensity}×
      </z-button>
    </header>

    <div class="catalog-body">
      <nav class="catalog-nav" aria-label="Categories">
        <button
          type="button"
          class="catalog-cat"
          aria-pressed={!activeCategory}
          onclick={() => selectCategory('')}
        >
          All
        </button>
        {#each editorState.categories as category (category)}
          <button
            type="button"
            class="catalog-cat"
            aria-pressed={activeCategory === category}
            onclick={() => selectCategory(category)}
          >
            {category.replaceAll('-', ' ')}
          </button>
        {/each}
      </nav>

      <div class="catalog-grid" bind:this={gridEl} onscroll={handleScroll}>
        {#if visibleItems.length === 0}
          <span class="catalog-empty">No matches</span>
        {:else}
          {#each visibleItems as entry (entry.asset.id)}
            {@const asset = entry.asset}
            {@const group = entry.group}
            {@const thumb = getThumbSrc(asset)}
            <div class="item-cell">
            <button
              class="item"
              type="button"
              aria-label={group?.name ?? asset.name}
              aria-pressed={editorState.armedAsset?.id === asset.id}
              onpointerdown={event => {
                if (event.button === 0) editorState.onCardPointerDown(event, asset)
              }}
              onpointermove={event => editorState.onCardPointerMove(event)}
              onpointerup={event => editorState.onCardPointerUp(event)}
              onpointercancel={event => editorState.onCardPointerCancel(event)}
              onlostpointercapture={event => editorState.onCardPointerCancel(event)}
              ondragstart={event => event.preventDefault()}
              onclick={event => {
                if (event.detail === 0) editorState.onArmAsset(asset)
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
            <button
              type="button"
              class="item-copy"
              title="Copy model id"
              aria-label="Copy id of {group?.name ?? asset.name}"
              onclick={() => copyId(asset.id)}
            >
              {copiedId === asset.id ? '✓' : 'id'}
            </button>
            </div>
          {/each}
        {/if}
      </div>
    </div>

    {#if isArmed}
      <footer class="catalog-hint">
        WASD walk · Click to place · Q/E rotate · R/F height · G grid · Alt fine · Esc done
      </footer>
    {/if}
  </aside>
{/if}
