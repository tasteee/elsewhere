<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-tabs'
  import { eyeTilt } from '../../engine/avatars/shapes.js'
  import { collections, eyeColors, hairColors, skinTones, wardrobeState } from '../../state/wardrobe.svelte'
  import { rail } from '../rail'
  import Icon from '../Icon.svelte'
  import WardrobeRange from '../WardrobeRange.svelte'
  import WardrobeSwatches from '../WardrobeSwatches.svelte'
  import WardrobeTile from './WardrobeTile.svelte'
  import { bodyControls, faceControls, getTiles } from './tiles'

  // Each collection remembers where the player had scrolled to.
  const scrollMemory = new Map<string, number>()

  let tab = $derived(wardrobeState.activeTab)
  let collection = $derived(wardrobeState.collection[tab])
  let options = $derived(collections[tab])
  let current = $derived(options.find(option => option.id === collection))
  let isLibrary = $derived(wardrobeState.level === 'library')

  let isEyes = $derived(tab === 'face' && collection === 'eyes')
  let isEyeColor = $derived(isEyes && wardrobeState.eyesTool === 'color')
  let isEyeTune = $derived(isEyes && wardrobeState.eyesTool === 'tune')
  let isFeatures = $derived(tab === 'face' && collection === 'features')
  let isBodyShape = $derived(tab === 'body' && collection === 'shape')
  let isHairColor = $derived(tab === 'hair' && wardrobeState.hairTool === 'color')
  let isSkin = $derived((tab === 'face' || tab === 'body') && collection === 'skin')

  let isCardMode = $derived(!isEyeColor && !isEyeTune && !isFeatures && !isBodyShape && !isHairColor && !isSkin)

  let active = $derived.by(() => {
    void wardrobeState.revision
    return wardrobeState.profile?.active
  })
  let colors = $derived((active?.colors ?? {}) as Record<string, string>)
  let shapes = $derived((active?.shapes ?? {}) as Record<string, number>)

  let eyeTarget = $derived(
    wardrobeState.isEyeLinked || wardrobeState.eyeSide === 'left' ? 'iris' : 'irisRight'
  )
  let eyeMode = $derived<'both' | 'left' | 'right'>(
    wardrobeState.isEyeLinked ? 'both' : wardrobeState.eyeSide
  )
  let eyeSwatchBg = $derived.by(() => {
    const left = colors.iris ?? '#304eb1'
    const right = colors.irisRight ?? left
    return !wardrobeState.isEyeLinked && right.toLowerCase() !== left.toLowerCase()
      ? `linear-gradient(135deg, ${left} 50%, ${right} 50%)`
      : left
  })

  let tiles = $derived.by(() => {
    void wardrobeState.revision
    if (!isCardMode) return []
    return getTiles()
  })
  let shown = $derived.by(() => {
    const query = wardrobeState.query.trim().toLowerCase()
    if (!query) return tiles
    return tiles.filter(tile => `${tile.label} ${tile.description ?? ''}`.toLowerCase().includes(query))
  })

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

  const handleSubTab = (event: Event) => {
    if (event.target !== event.currentTarget) return
    const next = (event as CustomEvent<{ value: string }>).detail?.value
    if (next && next !== collection) wardrobeState.onSelectCollection(next)
  }

  const toggleSearch = () => {
    wardrobeState.isSearching = !wardrobeState.isSearching
    wardrobeState.query = ''
  }

  const setEyeTarget = (target: 'both' | 'left' | 'right') => {
    if (target === 'both') {
      wardrobeState.isEyeLinked = true
      return
    }
    wardrobeState.isEyeLinked = false
    wardrobeState.eyeSide = target
  }

  const focusOnMount = (node: HTMLElement) => {
    requestAnimationFrame(() => node.focus())
  }
</script>

<!-- Layer 1: Flat scrollable sub-tabs + Expand/Search toggles -->
<div class="layer-tabs">
  <z-tabs
    use:rail
    class="wardrobe-subtabs"
    kind="underline"
    value={collection}
    tabs={options.map(option => ({ value: option.id, label: option.label }))}
    onchange={handleSubTab}
  ></z-tabs>

  <div class="layer-tabs-actions">
    {#if isLibrary && isCardMode}
      <z-button
        class="layer-icon-btn"
        kind="soft"
        size="sm"
        is-icon
        aria-label="Search {current?.label}"
        title="Search"
        aria-pressed={wardrobeState.isSearching}
        onclick={toggleSearch}
      >
        <Icon name="Search" />
      </z-button>
    {/if}
    <z-button
      class="layer-icon-btn"
      kind="soft"
      size="sm"
      is-icon
      aria-label={isLibrary ? 'Collapse to strip' : 'Expand grid'}
      title={isLibrary ? 'Collapse' : 'Expand'}
      aria-expanded={isLibrary}
      onclick={() => {
        wardrobeState.level = isLibrary ? 'browse' : 'library'
        if (!isLibrary) wardrobeState.isSearching = false
      }}
    >
      <Icon name={isLibrary ? 'Collapse' : 'ChevronUp'} />
    </z-button>
  </div>
</div>

<!-- Layer 2: Contextual Tool Strip (only when active sub-tab has attributes) -->
{#if isEyes}
  <div class="layer-tools">
    <div class="tool-segments" role="group" aria-label="Eye view">
      <z-button
        class="tool-btn"
        kind={wardrobeState.eyesTool === 'shape' ? 'soft' : 'ghost'}
        size="xs"
        aria-pressed={wardrobeState.eyesTool === 'shape'}
        onclick={() => (wardrobeState.eyesTool = 'shape')}
      >
        Shape
      </z-button>
    </div>
    <div class="tool-actions">
      <z-button
        class="tool-btn"
        kind={wardrobeState.eyesTool === 'color' ? 'soft' : 'ghost'}
        size="xs"
        aria-pressed={wardrobeState.eyesTool === 'color'}
        onclick={() => (wardrobeState.eyesTool = wardrobeState.eyesTool === 'color' ? 'shape' : 'color')}
      >
        <span class="tool-swatch" style:background={eyeSwatchBg} aria-hidden="true"></span>
        Color
      </z-button>
      <z-button
        class="tool-btn"
        kind={wardrobeState.eyesTool === 'tune' ? 'soft' : 'ghost'}
        size="xs"
        aria-pressed={wardrobeState.eyesTool === 'tune'}
        onclick={() => (wardrobeState.eyesTool = wardrobeState.eyesTool === 'tune' ? 'shape' : 'tune')}
      >
        <Icon name="Tune" />
        Tune
      </z-button>
    </div>
  </div>
{:else if tab === 'hair'}
  <div class="layer-tools">
    <div class="tool-segments"></div>
    <div class="tool-actions">
      <z-button
        class="tool-btn"
        kind={wardrobeState.hairTool === 'color' ? 'soft' : 'ghost'}
        size="xs"
        aria-pressed={wardrobeState.hairTool === 'color'}
        onclick={() => (wardrobeState.hairTool = wardrobeState.hairTool === 'color' ? 'browse' : 'color')}
      >
        <span class="tool-swatch" style:background={colors.hair ?? '#7c4038'} aria-hidden="true"></span>
        Color
      </z-button>
    </div>
  </div>
{/if}

<!-- Layer 3: Full-Width Stage (visual cards OR in-place attribute tray) -->
{#if isEyeColor}
  <div class="in-place-tray">
    <WardrobeSwatches
      label="Eye color"
      colors={eyeColors}
      current={colors[eyeTarget] ?? colors.iris}
      onPreview={hex => wardrobeState.onPreviewColor(eyeTarget, hex)}
      onCommit={() => wardrobeState.onCommitEdit()}
    >
      {#snippet headerPrefix()}
        <div class="eye-sides" role="group" aria-label="Eyes to color">
          <z-button class="side-btn" kind={eyeMode === 'both' ? 'soft' : 'ghost'} size="xs" aria-pressed={eyeMode === 'both'} onclick={() => setEyeTarget('both')}>
            Both
          </z-button>
          <z-button class="side-btn" kind={eyeMode === 'left' ? 'soft' : 'ghost'} size="xs" aria-pressed={eyeMode === 'left'} onclick={() => setEyeTarget('left')}>
            Left
          </z-button>
          <z-button class="side-btn" kind={eyeMode === 'right' ? 'soft' : 'ghost'} size="xs" aria-pressed={eyeMode === 'right'} onclick={() => setEyeTarget('right')}>
            Right
          </z-button>
        </div>
      {/snippet}
    </WardrobeSwatches>
  </div>
{:else if isEyeTune}
  <div class="in-place-tray slider-tray">
    <WardrobeRange
      label={eyeTilt.label}
      min={eyeTilt.min}
      max={eyeTilt.max}
      value={shapes[eyeTilt.key] ?? 0}
      onPreview={value => wardrobeState.onPreviewShape(eyeTilt.key, value)}
      onCommit={() => wardrobeState.onCommitEdit()}
      onCancel={() => wardrobeState.onCancelEdit()}
      onReset={() => wardrobeState.onResetShapes([eyeTilt.key])}
    />
  </div>
{:else if isFeatures}
  <div class="in-place-tray slider-tray">
    {#each faceControls as control (control.key)}
      <WardrobeRange
        label={control.label}
        min={control.min ?? 0}
        max={control.max}
        value={shapes[control.key] ?? 0}
        onPreview={value => wardrobeState.onPreviewShape(control.key, value)}
        onCommit={() => wardrobeState.onCommitEdit()}
        onCancel={() => wardrobeState.onCancelEdit()}
        onReset={() => wardrobeState.onResetShapes([control.key])}
      />
    {/each}
  </div>
{:else if isBodyShape}
  <div class="in-place-tray slider-tray is-multi">
    {#each bodyControls as control (control.key)}
      <WardrobeRange
        label={control.label}
        min={control.min ?? 0}
        max={control.max}
        value={shapes[control.key] ?? 0}
        onPreview={value => wardrobeState.onPreviewShape(control.key, value)}
        onCommit={() => wardrobeState.onCommitEdit()}
        onCancel={() => wardrobeState.onCancelEdit()}
        onReset={() => wardrobeState.onResetShapes([control.key])}
      />
    {/each}
  </div>
{:else if isHairColor}
  <div class="in-place-tray">
    <WardrobeSwatches
      label="Hair color"
      colors={hairColors}
      current={colors.hair}
      onPreview={hex => wardrobeState.onPreviewColor('hair', hex)}
      onCommit={() => wardrobeState.onCommitEdit()}
    />
  </div>
{:else if isSkin}
  <div class="in-place-tray">
    <WardrobeSwatches
      label="Skin tone"
      colors={skinTones}
      current={colors.skin}
      onPreview={hex => wardrobeState.onPreviewColor('skin', hex)}
      onCommit={() => wardrobeState.onCommitEdit()}
    />
  </div>
{:else if isLibrary}
  <div class="library-grid">
    {#each shown as tile (tile.id)}
      <WardrobeTile {tile} thumbId={thumbId(tile.id)} />
    {:else}
      <p class="library-empty">
        {#if wardrobeState.query.trim()}
          Nothing matches “{wardrobeState.query}”.
        {:else}
          Nothing equipped here yet.
        {/if}
      </p>
    {/each}
  </div>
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
  <div use:rail use:remember={`${tab}:${collection}`} class="wardrobe-rail tile-rail">
    {#each shown as tile (tile.id)}
      <WardrobeTile {tile} thumbId={thumbId(tile.id)} />
    {:else}
      <p class="rail-empty">Nothing equipped here yet.</p>
    {/each}
  </div>
{/if}
