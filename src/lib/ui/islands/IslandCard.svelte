<script lang="ts">
  import '@tasteee/zest/z-badge'
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-menu'
  import '@tasteee/zest/z-menu-item'
  import '@tasteee/zest/z-menu-separator'
  import type { IslandSummaryT } from '../../api/elsewhereApi'
  import { readLocalThumbnail } from '../../state/islandSync'
  import { openIsland, sessionState, setIslandVisibility } from '../../state/session.svelte'
  import Icon from '../Icon.svelte'
  import { describeVisit } from './describeVisit'
  import IslandArt from './IslandArt.svelte'

  interface Props {
    island: IslandSummaryT
    ondelete: (island: IslandSummaryT) => void
  }

  let { island, ondelete }: Props = $props()
  let isEntering = $state(false)

  let preview = $derived(island.thumbnail ?? readLocalThumbnail(island.id))
  let isPublic = $derived(island.visibility === 'public')
  let isSavingVisibility = $derived(sessionState.savingVisibilityIds.includes(island.id))
  let isUnvisited = $derived(!preview && !island.hasSave)

  const enter = async () => {
    if (sessionState.isBusy) return
    isEntering = true
    await openIsland(island)
    isEntering = false
  }

  const handleSelect = (event: Event) => {
    const choice = (event as CustomEvent<{ value: string }>).detail.value
    if (choice === 'enter') return enter()
    if (choice === 'rename') return (sessionState.renamingId = island.id)
    if (choice === 'delete') return ondelete(island)
    setIslandVisibility(island.id, isPublic ? 'private' : 'public')
  }
</script>

<article class="card" aria-label={island.name}>
  <!-- A pointer target for the whole card; keyboards use the Enter button. -->
  <button type="button" class="hit" tabindex="-1" aria-hidden="true" onclick={enter}></button>

  <div class="preview">
    {#if preview}
      <img src={preview} alt="" loading="lazy" decoding="async" />
    {:else}
      <IslandArt />
    {/if}
  </div>

  <z-badge class="visibility" size="sm">
    <span class="island-glyph" slot="start"><Icon name={isPublic ? 'Globe' : 'Lock'} /></span>
    {isPublic ? 'Public' : 'Private'}
  </z-badge>
  {#if isUnvisited}
    <span class="unvisited"><span class="island-glyph"><Icon name="Compass" /></span> Unvisited</span>
  {/if}

  <z-menu class="options" align="end" onselect={handleSelect}>
    <z-button slot="trigger" class="island-square" kind="outline" is-icon aria-label="Island options">
      <span class="island-glyph"><Icon name="Scene" /></span>
    </z-button>
    <z-menu-item value="enter">
      <span class="island-glyph"><Icon name="Sign in" /></span> Enter island
    </z-menu-item>
    <z-menu-item value="rename">
      <span class="island-glyph"><Icon name="Edit" /></span> Rename
    </z-menu-item>
    <z-menu-item value="visibility" is-disabled={isSavingVisibility || undefined}>
      <span class="island-glyph"><Icon name={isPublic ? 'Lock' : 'Globe'} /></span>
      {isPublic ? 'Make private' : 'Make public'}
    </z-menu-item>
    <z-menu-separator></z-menu-separator>
    <z-menu-item value="delete" is-danger>
      <span class="island-glyph"><Icon name="Remove" /></span> Delete island
    </z-menu-item>
  </z-menu>

  <footer>
    <div class="text">
      <h3 title={island.name}>{island.name}</h3>
      <p>{describeVisit(island, Boolean(preview))}</p>
    </div>
    <z-button
      class="enter"
      kind="solid"
      isLoading={isEntering}
      isDisabled={sessionState.isBusy && !isEntering}
      aria-label={`Enter ${island.name}`}
      onclick={enter}
    >
      Enter
    </z-button>
  </footer>
</article>

<style>
  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    background: var(--surface-default);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-lg);
    transition: border-color 200ms var(--ease-enter);
  }
  .card:hover {
    border-color: var(--border-strong);
  }
  .hit {
    position: absolute;
    inset: 0;
    z-index: 1;
    min-height: 0;
    padding: 0;
    background: transparent;
    border: 0;
    border-radius: inherit;
    cursor: pointer;
  }
  /* The global button hover would paint over the card. */
  .hit:enabled:hover {
    background: transparent;
  }
  .preview {
    aspect-ratio: 16 / 10;
    overflow: hidden;
    border-radius: calc(var(--radius-lg) - 1px) calc(var(--radius-lg) - 1px) 0 0;
    border-bottom: 1px solid var(--border-default);
  }
  .preview > :global(*) {
    transition: transform 200ms var(--ease-enter);
  }
  .card:hover .preview > :global(*) {
    transform: scale(1.02);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .visibility,
  .unvisited {
    position: absolute;
    left: var(--space-3);
    pointer-events: none;
  }
  .visibility {
    top: var(--space-3);
    --z-badge-bg: var(--surface-default);
    --z-badge-color: var(--text-primary);
    --z-badge-border-color: var(--border-strong);
    --z-badge-radius: var(--radius-sm);
  }
  .unvisited {
    bottom: calc(var(--island-footer-height) + var(--space-2));
    display: flex;
    align-items: center;
    gap: var(--space-1-5);
    color: var(--text-secondary);
    font-size: var(--font-size-xs);
  }
  .options {
    position: absolute;
    top: var(--space-2);
    right: var(--space-2);
    z-index: 2;
  }
  .options > z-button::part(base) {
    background: var(--surface-default);
  }
  /* The three dots are zero-length strokes, so weight is what makes them legible. */
  .options > z-button :global(svg) {
    stroke-width: 3;
  }
  footer {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--island-footer-height);
    padding-inline: var(--space-4);
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  h3,
  p {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h3 {
    font-size: var(--font-size-md);
    font-weight: var(--font-weight-semibold);
  }
  p {
    color: var(--text-tertiary);
    font-size: var(--font-size-xs);
  }
  .enter {
    position: relative;
    z-index: 2;
    min-height: 2.5rem;
  }
  @media (prefers-reduced-motion: reduce) {
    .card,
    .preview > :global(*) {
      transition: none;
    }
    .card:hover .preview > :global(*) {
      transform: none;
    }
  }
</style>
