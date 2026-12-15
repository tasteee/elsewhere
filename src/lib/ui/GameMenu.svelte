<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-dialog'
  import '@tasteee/zest/z-eyebrow'
  import '@tasteee/zest/z-popover'
  import '@tasteee/zest/z-separator'
  import '@tasteee/zest/z-text'
  import '@tasteee/zest/z-toggle-button-group'
  import '@tasteee/zest/z-toggle-button-group-item'
  import type { IslandVisibilityT } from '../api/elsewhereApi'
  import { editorState } from '../state/editor.svelte'
  import { gameState } from '../state/game.svelte'
  import { flushIslandSave, hasUnsyncedEdits } from '../state/islandSync'
  import {
    findIsland,
    leaveIsland,
    sessionState,
    setIslandVisibility,
    signOut
  } from '../state/session.svelte'
  import Icon from './Icon.svelte'
  import FavoriteOutfits from './wardrobe/FavoriteOutfits.svelte'

  type PopoverT = HTMLElement & { isOpen?: boolean }

  let menuEl = $state<PopoverT | null>(null)
  let triggerEl = $state<HTMLElement | null>(null)
  let isConfirmingSignOut = $state(false)
  let isMenuOpen = $state(false)

  let isCloudPlay = $derived(sessionState.playMode === 'cloud')
  let isEditing = $derived(editorState.mode !== 'play')
  let hasKeys = $derived(!gameState.isMobile)
  // The island list only holds the signed-in player's islands, so being in it means owning it.
  let ownIsland = $derived(isCloudPlay ? findIsland(sessionState.islandId) : null)
  let islandName = $derived(sessionState.islandName || 'My island')
  let visibility = $derived<IslandVisibilityT>(ownIsland?.visibility ?? 'private')
  let isSaving = $derived(
    ownIsland !== null && sessionState.savingVisibilityIds.includes(ownIsland.id)
  )

  export const open = () => {
    if (menuEl) menuEl.isOpen = true
  }

  const close = () => {
    if (menuEl) menuEl.isOpen = false
    triggerEl?.focus()
  }

  // The menu and World Studio share a corner: opening either closes the other.
  $effect(() => {
    if (gameState.skyPanelOpen && menuEl) menuEl.isOpen = false
  })

  const handleToggle = (event: Event) => {
    if (event.target !== event.currentTarget) return
    isMenuOpen = (event as CustomEvent<{ open: boolean }>).detail.open
    if (isMenuOpen) gameState.closeSceneTools()
  }

  // Only interrupt when the cloud save really has not caught up.
  const requestSignOut = async () => {
    await flushIslandSave()
    if (hasUnsyncedEdits()) {
      isConfirmingSignOut = true
      return
    }
    await signOut()
  }

  const choose = (action: () => void) => {
    close()
    action()
  }

  const handleRename = () => choose(() => (sessionState.renamingId = ownIsland?.id ?? null))

  const handleVisibility = (event: Event) => {
    const group = event.currentTarget as HTMLElement & { value?: string[] }
    const picked = (event as CustomEvent<{ value?: IslandVisibilityT }>).detail?.value
    if (picked && ownIsland) setIslandVisibility(ownIsland.id, picked)
    // Pressing the active choice again must not leave the group empty.
    queueMicrotask(() => (group.value = [visibility]))
  }
</script>

<z-popover id="gameMenu" bind:this={menuEl} placement="bottom-end" aria-label="Game menu" ontoggle={handleToggle}>
  <z-button
    bind:this={triggerEl}
    id="sceneMenu"
    slot="trigger"
    kind="ghost"
    is-icon
    aria-label="Game menu"
    title="Game menu (Esc)"
  >
    <span class="hud-icon"><Icon name="Menu" /></span>
  </z-button>

  <div class="game-menu">
    <header>
      <z-eyebrow>Current island</z-eyebrow>
      <div class="name-row">
        <z-text class="name" tag="h2" weight={600} title={islandName}>{islandName}</z-text>
        {#if ownIsland}
          <z-button
            class="rename"
            kind="ghost"
            is-icon
            aria-label="Rename island"
            title="Rename island"
            onclick={handleRename}
          >
            <span class="glyph"><Icon name="Edit" /></span>
          </z-button>
        {/if}
      </div>
      {#if ownIsland}
        <z-toggle-button-group
          class="visibility"
          aria-label="Island visibility"
          aria-busy={isSaving}
          kind="outline"
          columns={2}
          is-disabled={isSaving || undefined}
          value={[visibility]}
          onchange={handleVisibility}
        >
          <z-toggle-button-group-item value="private">
            <span class="row glyph"><Icon name="Lock" /> Private</span>
          </z-toggle-button-group-item>
          <z-toggle-button-group-item value="public">
            <span class="row glyph"><Icon name="Globe" /> Public</span>
          </z-toggle-button-group-item>
        </z-toggle-button-group>
      {:else}
        <z-text size="xs" color="muted">
          <span class="row glyph"><Icon name="Lock" /> Private · saved in this browser</span>
        </z-text>
      {/if}
    </header>

    <z-separator></z-separator>

    {#if isEditing}
      <z-button
        class="item"
        kind="ghost"
        is-full-width
        aria-label={`Grid, ${editorState.isGridEnabled ? 'on' : 'off'}`}
        onclick={() => choose(() => editorState.onToggleGrid())}
      >
        <span class="row glyph">
          <Icon name="Grid" /> Grid
          {#if editorState.isGridEnabled}<span class="hint"><Icon name="Check" /></span>{/if}
        </span>
      </z-button>
    {:else}
      <FavoriteOutfits {isMenuOpen} onWorn={close} />
    {/if}
    <z-button
      class="item"
      kind="ghost"
      is-full-width
      onclick={() => choose(() => (gameState.settingsOpen = true))}
    >
      <span class="row glyph">
        <Icon name="Gear" /> Settings
        {#if hasKeys}<span class="hint">,</span>{/if}
      </span>
    </z-button>

    {#if isCloudPlay}
      <z-button class="item" kind="ghost" is-full-width onclick={() => choose(leaveIsland)}>
        <span class="row glyph"><Icon name="Back" /> My islands</span>
      </z-button>
      <z-separator></z-separator>
      <z-button
        class="item"
        kind="ghost"
        tone="danger"
        is-full-width
        onclick={() => choose(requestSignOut)}
      >
        <span class="row glyph"><Icon name="Sign out" /> Sign out</span>
      </z-button>
    {:else}
      <z-separator></z-separator>
      <z-button class="item" kind="ghost" is-full-width onclick={() => choose(leaveIsland)}>
        <span class="row glyph"><Icon name="Sign in" /> Sign in</span>
      </z-button>
    {/if}
  </div>
</z-popover>

<z-dialog
  is-open={isConfirmingSignOut || undefined}
  heading="Sign out before saving finishes?"
  description="Your latest changes have not reached the cloud. They stay in this browser and sync when you sign in here again."
  size="sm"
  onclose={() => (isConfirmingSignOut = false)}
>
  <z-button slot="footer" kind="ghost" onclick={() => (isConfirmingSignOut = false)}>Stay</z-button>
  <z-button slot="footer" tone="danger" onclick={signOut}>Sign out</z-button>
</z-dialog>

<style>
  z-popover {
    --z-popover-min-width: 16rem;
    --z-popover-max-width: min(18rem, calc(100vw - 1rem));
    --z-popover-padding: var(--space-1-5);
  }
  .game-menu {
    display: flex;
    flex-direction: column;
    gap: 1px;
    width: min(16.5rem, calc(100vw - 2rem));
    max-height: calc(100dvh - 6rem);
    overflow: hidden auto;
    overscroll-behavior: contain;
    text-align: left;
  }
  header {
    display: flex;
    flex-direction: column;
    gap: var(--space-1-5);
    padding: var(--space-1) var(--space-1) 0;
  }
  .name-row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }
  .name {
    flex: 1;
    min-width: 0;
  }
  .name::part(base) {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .rename {
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
  }
  .visibility {
    width: 100%;
    --z-toggle-button-group-gap: var(--space-1);
  }
  z-toggle-button-group-item {
    --z-toggle-button-height: 2.5rem;
    --z-toggle-button-min-width: 0;
    --z-toggle-button-padding-inline: 0;
    --z-toggle-button-border: var(--border-default);
  }
  z-separator {
    margin-block: var(--space-1-5);
  }
  .item {
    min-height: 2.5rem;
    --z-button-padding-inline: var(--space-2-5);
  }
  .item::part(base) {
    width: 100%;
    min-height: 2.5rem;
    justify-content: flex-start;
  }
  .item::part(label) {
    flex: 1;
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .item .row {
    gap: var(--space-2-5);
    width: 100%;
  }
  .hint {
    display: flex;
    margin-left: auto;
    color: var(--text-secondary);
    font-size: var(--font-size-xs);
  }
  .glyph :global(svg) {
    width: 16px;
    height: 16px;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
