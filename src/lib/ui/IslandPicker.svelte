<script lang="ts">
  import '@tasteee/zest/z-badge'
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-empty-state'
  import { maxIslandCount, type IslandSummaryT } from '../api/elsewhereApi'
  import { sessionState, uploadLocalIsland } from '../state/session.svelte'
  import Icon from './Icon.svelte'
  import AccountMenu from './islands/AccountMenu.svelte'
  import CreateIslandDialog from './islands/CreateIslandDialog.svelte'
  import DeleteIslandDialog from './islands/DeleteIslandDialog.svelte'
  import IslandArt from './islands/IslandArt.svelte'
  import IslandCard from './islands/IslandCard.svelte'

  let isCreateOpen = $state(false)
  let deleting = $state<IslandSummaryT | null>(null)

  let count = $derived(sessionState.islands.length)
  let canCreate = $derived(count < maxIslandCount)

  const openCreate = () => (isCreateOpen = true)
</script>

<main class="gallery">
  <div class="shell">
    <header class="masthead">
      <h1>Little Elsewhere</h1>
      <AccountMenu />
    </header>

    {#if sessionState.message}
      <p class="problem" role="alert">{sessionState.message}</p>
    {/if}

    {#if sessionState.hasLocalIsland && canCreate}
      <div class="local">
        <span>You have an island saved in this browser.</span>
        <z-button kind="soft" isDisabled={sessionState.isBusy} onclick={uploadLocalIsland}>
          Upload it to your account
        </z-button>
      </div>
    {/if}

    {#if count === 0}
      <div class="empty">
        <!-- Above the empty state: its icon slot is too small for scenery. -->
        <div class="empty-art"><IslandArt /></div>
        <z-empty-state
          heading="Create your first island"
          description="A small place of your own, to build and come back to."
        >
          <z-button kind="solid" onclick={openCreate}>Create island</z-button>
        </z-empty-state>
      </div>
    {:else}
      <div class="section">
        <h2>Your islands</h2>
        <z-badge size="sm" aria-label="{count} islands">{count}</z-badge>
        {#if canCreate}
          <z-button class="new" kind="outline" onclick={openCreate}>
            <span class="island-glyph" slot="start"><Icon name="Plus" /></span>
            New island
          </z-button>
        {/if}
      </div>

      <div class="grid">
        {#each sessionState.islands as island (island.id)}
          <IslandCard {island} ondelete={picked => (deleting = picked)} />
        {/each}
        {#if canCreate}
          <button type="button" class="create" onclick={openCreate}>
            <span class="island-glyph"><Icon name="Plus" /></span>
            Create new island
          </button>
        {/if}
      </div>
    {/if}
  </div>
</main>

<CreateIslandDialog isOpen={isCreateOpen} onclose={() => (isCreateOpen = false)} />
<DeleteIslandDialog island={deleting} onclose={() => (deleting = null)} />

<style>
  .gallery {
    position: fixed;
    inset: 0;
    overflow-y: auto;
    background: var(--surface-page);
    color: var(--text-primary);
    font: var(--font-size-sm) var(--font-sans);
    --island-footer-height: 4.25rem;
  }
  .shell {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    max-width: 1120px;
    margin-inline: auto;
    padding: var(--space-8);
  }
  .masthead,
  .section,
  .local {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .masthead {
    justify-content: space-between;
    padding-bottom: var(--space-4);
    border-bottom: 1px solid var(--border-default);
  }
  h1,
  h2 {
    margin: 0;
    font-weight: var(--font-weight-semibold);
    line-height: var(--line-height-tight);
  }
  h1 {
    font-size: var(--font-size-3xl);
  }
  h2 {
    font-size: var(--font-size-lg);
  }
  .new {
    margin-left: auto;
  }
  z-button {
    min-height: 2.5rem;
  }
  .problem {
    margin: 0;
    color: var(--status-danger);
  }
  .local {
    flex-wrap: wrap;
    justify-content: space-between;
    padding: var(--space-3) var(--space-4);
    background: var(--surface-subtle);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-lg);
    color: var(--text-secondary);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
    gap: var(--space-5);
  }
  /* The same shape as a card: a 16:10 preview above a footer. */
  .create {
    display: grid;
    place-content: center;
    place-items: center;
    gap: var(--space-2);
    min-height: 16rem;
    padding: var(--space-4);
    background: var(--surface-subtle);
    border: 1px dashed var(--border-strong);
    border-radius: var(--radius-lg);
    color: var(--text-secondary);
    font: inherit;
    cursor: pointer;
    transition:
      color 200ms var(--ease-enter),
      border-color 200ms var(--ease-enter);
  }
  .create:enabled:hover {
    background: var(--surface-default);
    color: var(--text-primary);
    border-color: var(--text-secondary);
  }
  .empty {
    align-self: center;
    width: min(28rem, 100%);
    overflow: hidden;
    background: var(--surface-default);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-lg);
  }
  .empty-art {
    aspect-ratio: 16 / 10;
    border-bottom: 1px solid var(--border-default);
  }
  z-empty-state {
    --z-empty-state-padding: var(--space-6);
  }
  @media (max-width: 599px) {
    .shell {
      padding: var(--space-4);
    }
    h1 {
      font-size: var(--font-size-xl);
    }
  }
</style>
