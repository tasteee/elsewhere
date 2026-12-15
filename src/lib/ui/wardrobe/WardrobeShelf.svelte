<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import { collections, eyeColors, hairColors, skinTones, wardrobeState } from '../../state/wardrobe.svelte'
  import { rail } from '../rail'
  import Icon from '../Icon.svelte'
  import WardrobeSwatches from '../WardrobeSwatches.svelte'
  import WardrobeTile from './WardrobeTile.svelte'
  import { getTiles } from './tiles'

  // Each collection remembers where the player had scrolled to.
  const scrollMemory = new Map<string, number>()

  let tab = $derived(wardrobeState.activeTab)
  let collection = $derived(wardrobeState.collection[tab])
  let options = $derived(collections[tab])
  let current = $derived(options.find(option => option.id === collection))
  let isLibrary = $derived(wardrobeState.level === 'library')
  let swatchKey = $derived(
    collection === 'skin' ? 'skin' : collection === 'hairColor' ? 'hair' : collection === 'eyeColor' ? 'iris' : null
  )
  let tiles = $derived.by(() => {
    void wardrobeState.revision
    if (swatchKey) return []
    return getTiles()
  })
  let shown = $derived.by(() => {
    const query = wardrobeState.query.trim().toLowerCase()
    if (!query) return tiles
    return tiles.filter(tile => `${tile.label} ${tile.description ?? ''}`.toLowerCase().includes(query))
  })
  let colors = $derived.by(() => {
    void wardrobeState.revision
    return (wardrobeState.profile?.active.colors ?? {}) as Record<string, string>
  })
  let eyeTarget = $derived(
    wardrobeState.isEyeLinked || wardrobeState.eyeSide === 'left' ? 'iris' : 'irisRight'
  )
  const thumbId = (id: string) => `${tab}:${collection}:${id}`

  // Draw portraits once a color drag or slider settles.
  $effect(() => {
    const list = tiles
      .filter(tile => tile.thumb && !tile.isAction)
      .map(tile => ({ id: thumbId(tile.id), ...tile.thumb! }))
    const timer = setTimeout(() => wardrobeState.onRequestThumbs(list), 140)
    return () => clearTimeout(timer)
  })

  const remember = (node: HTMLElement, key: string) => {
    let id = key
    const restore = () => requestAnimationFrame(() => (node.scrollLeft = scrollMemory.get(id) ?? 0))
    const save = () => scrollMemory.set(id, node.scrollLeft)
    node.addEventListener('scroll', save, { passive: true })
    restore()
    return {
      update(next: string) {
        id = next
        restore()
      },
      destroy: () => node.removeEventListener('scroll', save)
    }
  }

  const toggleSearch = () => {
    wardrobeState.isSearching = !wardrobeState.isSearching
    wardrobeState.query = ''
  }

  const focusOnMount = (node: HTMLElement) => {
    requestAnimationFrame(() => node.focus())
  }
</script>

{#snippet swatches()}
  {#if swatchKey === 'iris'}
    <div class="eye-link" role="group" aria-label="Eyes to color">
      <z-button
        class="wardrobe-chip"
        kind="ghost"
        size="sm"
        aria-pressed={!wardrobeState.isEyeLinked}
        onclick={() => (wardrobeState.isEyeLinked = !wardrobeState.isEyeLinked)}
      >
        <Icon name={wardrobeState.isEyeLinked ? 'Link' : 'Unlink'} />
        {wardrobeState.isEyeLinked ? 'Both eyes' : 'Separate'}
      </z-button>
      {#if !wardrobeState.isEyeLinked}
        {#each ['left', 'right'] as const as side}
          <z-button
            class="wardrobe-chip"
            kind="ghost"
            size="sm"
            aria-pressed={wardrobeState.eyeSide === side}
            onclick={() => (wardrobeState.eyeSide = side)}
          >
            {side === 'left' ? 'Left' : 'Right'}
          </z-button>
        {/each}
      {/if}
    </div>
  {/if}
  <WardrobeSwatches
    label={current?.label ?? 'Color'}
    colors={swatchKey === 'skin' ? skinTones : swatchKey === 'hair' ? hairColors : eyeColors}
    current={swatchKey === 'iris' ? (colors[eyeTarget] ?? colors.iris) : colors[swatchKey!]}
    onPreview={hex => wardrobeState.onPreviewColor(swatchKey === 'iris' ? eyeTarget : swatchKey!, hex)}
    onCommit={() => wardrobeState.onCommitEdit()}
  />
{/snippet}

{#snippet picker()}
  <div use:rail class="wardrobe-rail picker-row" role="group" aria-label="Choose a collection">
    {#each options as option (option.id)}
      <z-button
        class="wardrobe-chip"
        kind="soft"
        size="sm"
        aria-pressed={collection === option.id}
        onclick={() => wardrobeState.onSelectCollection(option.id)}
      >
        {option.label}
      </z-button>
    {/each}
  </div>
{/snippet}

{#if isLibrary}
  <div class="library-head">
    <z-button
      class="sheet-back"
      kind="soft"
      size="sm"
      is-icon
      aria-label="Collapse to strip"
      title="Collapse"
      onclick={() => (wardrobeState.level = 'browse')}
    >
      <Icon name="Collapse" />
    </z-button>
    <z-button
      class="library-title"
      kind="ghost"
      size="sm"
      aria-expanded={wardrobeState.isPicking}
      onclick={() => (wardrobeState.isPicking = !wardrobeState.isPicking)}
    >
      {current?.label}
      <span class="chevron"><Icon name="Collapse" /></span>
    </z-button>
    {#if !swatchKey}
      <z-button
        class="sheet-back"
        kind="soft"
        size="sm"
        is-icon
        aria-label="Search"
        title="Search"
        aria-pressed={wardrobeState.isSearching}
        onclick={toggleSearch}
      >
        <Icon name="Search" />
      </z-button>
    {/if}
  </div>
  {#if wardrobeState.isPicking}{@render picker()}{/if}
  {#if swatchKey}
    {@render swatches()}
  {:else}
    <div class="library-grid">
      {#each shown as tile (tile.id)}
        <WardrobeTile {tile} thumbId={thumbId(tile.id)} />
      {:else}
        <p class="library-empty">Nothing matches “{wardrobeState.query}”.</p>
      {/each}
    </div>
  {/if}
  {#if wardrobeState.isSearching}
    <z-input
      use:focusOnMount
      class="library-search"
      aria-label="Search {current?.label}"
      placeholder="Search {current?.label?.toLowerCase()}"
      can-clear
      value={wardrobeState.query}
      oninput={(e: Event) => (wardrobeState.query = String((e.currentTarget as HTMLElement & { value?: string }).value ?? ''))}
    ></z-input>
  {/if}
{:else}
  <div class="shelf">
    {#if options.length > 1}
      <z-button
        class="collection-picker"
        kind="soft"
        size="sm"
        aria-label="Collection: {current?.label}"
        aria-expanded={wardrobeState.isPicking}
        onclick={() => (wardrobeState.isPicking = !wardrobeState.isPicking)}
      >
        <span class="picker-body">
          {current?.label}
          <span class="chevron" data-open={wardrobeState.isPicking ? '' : undefined}><Icon name="Collapse" /></span>
        </span>
      </z-button>
    {/if}
    <div class="shelf-content">
      {#if wardrobeState.isPicking}
        {@render picker()}
        <z-button class="see-all" kind="ghost" size="sm" onclick={() => {
          wardrobeState.isPicking = false
          wardrobeState.level = 'library'
        }}>
          <Icon name="Expand" /> See all
        </z-button>
      {:else if swatchKey}
        {@render swatches()}
      {:else}
        <div use:rail use:remember={`${tab}:${collection}`} class="wardrobe-rail tile-rail">
          {#each shown as tile (tile.id)}
            <WardrobeTile {tile} thumbId={thumbId(tile.id)} />
          {/each}
        </div>
      {/if}
    </div>
  </div>
{/if}
