<script lang="ts">
  import '@tasteee/zest/z-button'
  import { atmosphereState } from '../../state/atmosphere.svelte'
  import Icon from '../Icon.svelte'
  import ChoiceGrid from './ChoiceGrid.svelte'
  import WindCompass from './WindCompass.svelte'

  const conditions = [
    { value: 'clear', label: 'Clear', icon: 'Sunny' },
    { value: 'overcast', label: 'Cloudy', icon: 'Cloud' },
    { value: 'rain', label: 'Rain', icon: 'Rain' },
    { value: 'storm', label: 'Storm', icon: 'Storm' },
    { value: 'snow', label: 'Snow', icon: 'Snow' }
  ]

  // Calendar order; the engine keeps its own order for the leaf shader.
  const seasons = [
    {
      value: 'Spring',
      label: 'Spring',
      dot: 'color-mix(in oklch, var(--accent-spark-4) 45%, var(--text-secondary))'
    },
    { value: 'Summer', label: 'Summer', dot: 'var(--accent-spark-4)' },
    { value: 'Autumn', label: 'Autumn', dot: 'var(--accent-spark-3)' },
    { value: 'Winter', label: 'Winter', dot: 'var(--accent-spark-5)' }
  ]

  let isStorm = $derived(atmosphereState.weatherMode === 'storm')
  let isWet = $derived(isStorm || atmosphereState.weatherMode === 'rain')
  let isFlashing = $derived(atmosphereState.hasFlashes && !atmosphereState.isReduced)
</script>

<div class="sky-group">
  <span class="sky-heading">Conditions</span>
  <ChoiceGrid
    label="Conditions"
    choices={conditions}
    value={atmosphereState.weatherMode}
    columns={5}
    isTile
    onpick={mode => atmosphereState.setWeatherMode(mode)}
  />
  {#if isWet}
    <div class="context">
      <z-button
        size="sm"
        kind={atmosphereState.isSoundOn ? 'solid' : 'outline'}
        aria-pressed={atmosphereState.isSoundOn}
        onclick={() => atmosphereState.setSound(!atmosphereState.isSoundOn)}
      >
        <span slot="start" class="chip-icon"><Icon name="Sound" /></span>
        Rain audio
      </z-button>
      {#if isStorm}
        <z-button
          size="sm"
          kind={isFlashing ? 'solid' : 'outline'}
          aria-pressed={isFlashing}
          is-disabled={atmosphereState.isReduced || undefined}
          title={atmosphereState.isReduced ? 'Off while Reduce motion is on' : undefined}
          onclick={() => atmosphereState.setFlashes(!atmosphereState.hasFlashes)}
        >
          <span slot="start" class="chip-icon"><Icon name="Bolt" /></span>
          Lightning
        </z-button>
      {/if}
    </div>
  {/if}
</div>

<div class="sky-group">
  <span class="sky-heading">Season</span>
  <ChoiceGrid
    label="Season"
    choices={seasons}
    value={atmosphereState.weatherSeason}
    columns={4}
    onpick={season => atmosphereState.setWeatherSeason(season)}
  />
</div>

<div class="sky-group">
  <span class="sky-heading">Wind</span>
  <WindCompass
    value={atmosphereState.windDirection}
    oninput={degrees => atmosphereState.setWindDirection(degrees)}
  />
</div>

<style>
  .context {
    display: flex;
    gap: var(--space-2);
    animation: reveal 140ms var(--ease-enter);
  }
  .chip-icon :global(svg) {
    display: block;
    width: 1rem;
    height: 1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  @keyframes reveal {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .context {
      animation: none;
    }
  }
</style>
