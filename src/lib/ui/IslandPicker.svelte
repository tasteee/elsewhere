<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-menu'
  import '@tasteee/zest/z-menu-item'
  import type { IslandSummaryT } from '../api/elsewhereApi'
  import {
    createNewIsland,
    openIsland,
    removeIsland,
    sessionState,
    setIslandVisibility,
    signOut,
    uploadLocalIsland
  } from '../state/session.svelte'
  import Icon from './Icon.svelte'

  let newName = $state('')
  let confirmingId = $state<string | null>(null)

  const hasIslands = $derived(sessionState.islands.length > 0)
  const heading = $derived(hasIslands ? 'Your islands' : 'Start your first island')
  const hasMessage = $derived(sessionState.message !== '')
  const accountLabel = $derived(sessionState.user?.email ?? sessionState.user?.name ?? '')

  const describeIsland = (island: IslandSummaryT): string => {
    const audience = island.visibility === 'public' ? 'Public' : 'Private'
    return `${audience} · ${describeVisit(island)}`
  }

  const describeVisit = (island: IslandSummaryT): string => {
    if (!island.hasSave) return 'Not visited yet'
    const date = new Date(island.updatedAt).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    })
    return `Last played ${date}`
  }

  const handleOption = (event: Event, island: IslandSummaryT) => {
    const choice = (event as CustomEvent<{ value: string }>).detail.value
    if (choice === 'rename') sessionState.renamingId = island.id
    if (choice === 'private' || choice === 'public') setIslandVisibility(island.id, choice)
  }

  const handleNameInput = (event: Event) => {
    newName = (event.target as HTMLInputElement).value
  }

  const handleCreate = () => createNewIsland(newName)

  const handleNameKeydown = (event: KeyboardEvent) => {
    const wasEnter = event.key === 'Enter'
    if (wasEnter) handleCreate()
  }

  const handleDelete = (island: IslandSummaryT) => {
    const isConfirming = confirmingId === island.id
    if (!isConfirming) {
      confirmingId = island.id
      return
    }
    confirmingId = null
    removeIsland(island)
  }
</script>

<h1 class="gate-title">Little Elsewhere</h1>
<p class="gate-copy">Signed in as {accountLabel}</p>

{#if hasMessage}
  <p class="gate-problem" role="alert">{sessionState.message}</p>
{/if}

<h2 class="gate-heading">{heading}</h2>

{#if hasIslands}
  <ul class="gate-islands">
    {#each sessionState.islands as island (island.id)}
      <li class="gate-island">
        <div class="gate-island-text">
          <strong title={island.name}>{island.name}</strong>
          <span>{describeIsland(island)}</span>
        </div>
        <div class="gate-island-actions">
          <z-button
            kind="ghost"
            tone="danger"
            size="sm"
            isDisabled={sessionState.isBusy}
            onclick={() => handleDelete(island)}
          >
            {confirmingId === island.id ? 'Delete for good?' : 'Delete'}
          </z-button>
          <z-button
            kind="solid"
            size="sm"
            isDisabled={sessionState.isBusy}
            onclick={() => openIsland(island)}
          >
            Enter
          </z-button>
          <z-menu align="end" onselect={(event: Event) => handleOption(event, island)}>
            <z-button
              class="gate-island-more"
              slot="trigger"
              kind="ghost"
              size="sm"
              is-icon
              aria-label={`More actions for ${island.name}`}
            >
              <span class="hud-icon"><Icon name="Scene" /></span>
            </z-button>
            <z-menu-item value="rename">Rename</z-menu-item>
            <z-menu-item
              value={island.visibility === 'public' ? 'private' : 'public'}
              is-disabled={sessionState.savingVisibilityIds.includes(island.id) || undefined}
            >
              {island.visibility === 'public' ? 'Make private' : 'Make public'}
            </z-menu-item>
          </z-menu>
        </div>
      </li>
    {/each}
  </ul>
{/if}

<div class="gate-create" role="group" aria-label="Create an island">
  <z-input
    placeholder="Name a new island"
    aria-label="New island name"
    size="sm"
    maxlength={40}
    value={newName}
    oninput={handleNameInput}
    onkeydown={handleNameKeydown}
  ></z-input>
  <z-button kind={hasIslands ? 'soft' : 'solid'} isDisabled={sessionState.isBusy} onclick={handleCreate}>
    New island
  </z-button>
</div>

{#if sessionState.hasLocalIsland}
  <div class="gate-local">
    <span>You have an island saved in this browser.</span>
    <z-button kind="soft" size="sm" isDisabled={sessionState.isBusy} onclick={uploadLocalIsland}>
      Upload it to your account
    </z-button>
  </div>
{/if}

<z-button kind="ghost" size="sm" onclick={signOut}>Sign out</z-button>
