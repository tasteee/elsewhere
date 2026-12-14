<script lang="ts">
  import '@tasteee/zest/z-dialog'
  import '@tasteee/zest/z-switch'
  import '@tasteee/zest/z-tab'
  import '@tasteee/zest/z-tabs'
  import { atmosphereState, qualityChoices } from '../state/atmosphere.svelte'
  import { gameState } from '../state/game.svelte'
  import ChoiceGrid from './sky/ChoiceGrid.svelte'

  const qualities = qualityChoices.map(choice => ({ value: choice.id, label: choice.label }))

  const tabs = ['Graphics', 'Audio', 'Accessibility']
  let tab = $state('Graphics')

  const handleTab = (event: Event) => {
    if (event.target !== event.currentTarget) return
    tab = (event as CustomEvent<{ value: string }>).detail.value
  }

  let tier = $derived(
    atmosphereState.activeTier.charAt(0).toUpperCase() + atmosphereState.activeTier.slice(1)
  )

  const isOn = (event: Event): boolean =>
    Boolean((event.currentTarget as HTMLElement & { isChecked?: boolean }).isChecked)
</script>

<z-dialog
  is-open={gameState.settingsOpen || undefined}
  heading="Settings"
  size="sm"
  onclose={() => (gameState.settingsOpen = false)}
>
  <div class="settings">
    <z-tabs kind="underline" is-fitted value={tab} onchange={handleTab}>
      {#each tabs as name}
        <z-tab value={name}>{name}</z-tab>
      {/each}
    </z-tabs>

    <section>
      {#if tab === 'Graphics'}
        <span>Quality (reloads the island)</span>
        <ChoiceGrid
          label="Graphics quality"
          choices={qualities}
          value={atmosphereState.qualityPreference}
          columns={4}
          onpick={value => atmosphereState.setQuality(value as typeof atmosphereState.qualityPreference)}
        />
        {#if atmosphereState.qualityPreference === 'auto'}
          <span>Auto selected {tier} ({atmosphereState.backend})</span>
        {/if}
        {#if atmosphereState.canUseBloom}
          <z-switch
            label="Selective bloom (reloads)"
            is-checked={atmosphereState.hasBloom || undefined}
            onchange={(e: Event) => atmosphereState.setBloom(isOn(e))}
          ></z-switch>
        {/if}
      {:else if tab === 'Audio'}
        <z-switch
          label="Rain sound"
          is-checked={atmosphereState.isSoundOn || undefined}
          onchange={(e: Event) => atmosphereState.setSound(isOn(e))}
        ></z-switch>
      {:else}
        <z-switch
          label="Reduce motion"
          is-checked={atmosphereState.isReduced || undefined}
          onchange={(e: Event) => atmosphereState.setReduced(isOn(e))}
        ></z-switch>
      {/if}
    </section>
  </div>
</z-dialog>

<style>
  section {
    min-height: 7rem;
  }
  .settings,
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .settings {
    gap: var(--space-4);
  }
  span {
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }
</style>
