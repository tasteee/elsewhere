<script lang="ts">
  import '@tasteee/zest/z-button'
  import { toaster } from '@tasteee/zest/z-toaster'
  import { wardrobeState, type SavedLook } from '../../state/wardrobe.svelte'
  import Icon from '../Icon.svelte'

  interface Props {
    isMenuOpen: boolean
    onWorn: () => void
  }

  let { isMenuOpen, onWorn }: Props = $props()

  let looks = $state<SavedLook[]>([])
  let chosenId = $state<string | null>(null)
  let isExpanded = $state(false)
  let isBusy = $state(false)
  let chosen = $derived(looks.find(look => look.id === chosenId))

  $effect(() => {
    if (!isMenuOpen) {
      isExpanded = false
      chosenId = null
      return
    }
    wardrobeState
      .onReadFavorites()
      .then(found => (looks = found))
      .catch(error => {
        console.error(error)
        looks = []
      })
  })

  const fail = () =>
    toaster.show({ id: 'outfit-failed', title: 'Could not change outfit. Nothing changed.', duration: 4000 })

  // Choosing only selects; the second tap changes clothes.
  const wear = async (look: SavedLook) => {
    if (isBusy) return
    isBusy = true
    try {
      const undo = await wardrobeState.onWearFavorite(look.id)
      if (!undo) return fail()
      onWorn()
      toaster.show({
        id: 'outfit-worn',
        title: `Wearing “${look.name}”`,
        duration: 6000,
        action: { label: 'Undo', onClick: undo }
      })
    } catch (error) {
      console.error(error)
      fail()
    } finally {
      isBusy = false
    }
  }
</script>

{#if looks.length}
  <z-button
    class="outfits-row"
    kind="ghost"
    is-full-width
    aria-expanded={isExpanded}
    onclick={() => (isExpanded = !isExpanded)}
  >
    <span class="row">
      <Icon name="Looks" /> Favorite outfits
      <span class="hint">{looks.length}</span>
    </span>
  </z-button>
  {#if isExpanded}
    <div class="outfit-list" role="group" aria-label="Favorite outfits">
      {#each looks as look (look.id)}
        <z-button
          class="outfit"
          kind={chosenId === look.id ? 'soft' : 'ghost'}
          size="sm"
          is-full-width
          aria-pressed={chosenId === look.id}
          onclick={() => (chosenId = look.id)}
        >
          <span class="row">
            {look.name}
            <span class="hint">{look.scope === 'full' ? 'Full look' : 'Outfit'}</span>
          </span>
        </z-button>
      {/each}
      {#if chosen}
        {#if chosen.scope === 'full'}
          <p>Also changes hair, face, skin and body.</p>
        {/if}
        <z-button class="wear" size="sm" is-full-width isDisabled={isBusy} onclick={() => wear(chosen)}>
          {chosen.scope === 'full' ? 'Wear full look' : 'Wear outfit'}
        </z-button>
      {/if}
    </div>
  {/if}
{/if}

<style>
  z-button::part(base) {
    width: 100%;
    min-height: 2.5rem;
    justify-content: flex-start;
  }
  z-button::part(label) {
    flex: 1;
  }
  .wear::part(base) {
    justify-content: center;
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2-5);
    width: 100%;
  }
  .row :global(svg) {
    width: 16px;
    height: 16px;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .hint {
    margin-left: auto;
    color: var(--text-secondary);
    font-size: var(--font-size-xs);
  }
  .outfit-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding-inline-start: var(--space-3);
  }
  p {
    margin: 0;
    padding-inline: var(--space-2);
    color: var(--text-secondary);
    font-size: var(--font-size-xs);
  }
</style>
