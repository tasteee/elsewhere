<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-slider'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-color-picker'
  import '@tasteee/zest/z-checkbox'
  import { gameState } from '../state/game.svelte'
  import {
    atmosphereState,
    cycleChoices,
    formatClock,
    qualityChoices,
    timePresets
  } from '../state/atmosphere.svelte'
  import { skyMoodOrder, skyMoods } from '../engine/atmosphere-moods.js'
  import { weatherPresets } from '../engine/weather.js'

  const moodsMap = skyMoods as Record<string, { label: string }>
  const weatherEntries = Object.entries(weatherPresets as Record<string, { label: string }>)

  let moodName = $state('')
  let selectedSavedMood = $state('')
  let skyTint = $state('#88aacc')
  let lightTint = $state('#fff4db')
  let moodStatus = $state('')
  let editedMood = $state<ReturnType<typeof atmosphereState.getMoodData>>(null)

  let nearestPresetIndex = $derived.by(() => {
    let bestIndex = 0
    let bestGap = Infinity
    timePresets.forEach((preset, index) => {
      const gap = Math.abs(preset.hours - atmosphereState.hours)
      const wrapped = Math.min(gap, 24 - gap)
      if (wrapped < bestGap) {
        bestGap = wrapped
        bestIndex = index
      }
    })
    return bestIndex
  })

  let activeCycleSeconds = $derived(atmosphereState.isCycling ? atmosphereState.secondsPerDay : 0)

  const reflectMood = () => {
    const data = atmosphereState.getMoodData()
    editedMood = data
    if (!data) return
    skyTint = data.sky.color
    lightTint = data.light.color
  }

  const handleSaveMood = () => {
    const result = atmosphereState.saveCustomMood(moodName, skyTint, lightTint, editedMood)
    moodStatus = result.message
    if (result.ok && result.value) {
      selectedSavedMood = result.value
    }
  }

  const handleResetMood = () => {
    atmosphereState.resetMood()
    reflectMood()
    selectedSavedMood = ''
    moodStatus = ''
  }

  const readSliderValue = (event: Event, decimals = 2): number => {
    const target = event.currentTarget as HTMLElement & { value?: number | string }
    const num = Number(target.value ?? 0)
    const factor = 10 ** decimals
    return Math.round(num * factor) / factor
  }

  const readInputValue = (event: Event): string => {
    const target = event.currentTarget as HTMLElement & { value?: string }
    return String(target.value ?? '')
  }

  const readCheckboxChecked = (event: Event): boolean => {
    const target = event.currentTarget as HTMLElement & { isChecked?: boolean; checked?: boolean }
    return Boolean(target.isChecked ?? target.checked)
  }
</script>

<div id="skySettings" class="sky-panel" hidden={!gameState.skyPanelOpen}>
  <div class="sky-header">
    <span class="sky-heading">Sky</span>
    <strong class="sky-clock">{formatClock(atmosphereState.hours)}</strong>
  </div>

  <div class="sky-slider-field">
    <div class="sky-slider-head">
      <span>Time</span>
    </div>
    <z-slider
      aria-label="Time of day"
      min={0}
      max={24}
      step={0.05}
      value={atmosphereState.hours}
      oninput={(e: Event) => atmosphereState.setTime(readSliderValue(e))}
    ></z-slider>
  </div>

  <div class="sky-chip-row" role="group" aria-label="Time presets">
    {#each timePresets as preset, index}
      <z-button
        size="sm"
        kind={nearestPresetIndex === index ? 'solid' : 'ghost'}
        aria-pressed={nearestPresetIndex === index}
        onclick={() => atmosphereState.setTime(preset.hours)}
      >
        {preset.label}
      </z-button>
    {/each}
  </div>

  <span class="sky-heading">Day length</span>
  <div class="sky-chip-row" role="group" aria-label="Day length">
    {#each cycleChoices as choice}
      {@const active = activeCycleSeconds === choice.seconds}
      <z-button
        size="sm"
        kind={active ? 'solid' : 'ghost'}
        aria-pressed={active}
        onclick={() => atmosphereState.chooseCycle(choice.seconds)}
      >
        {choice.label}
      </z-button>
    {/each}
  </div>

  <span class="sky-heading">Mood</span>
  <div class="sky-chip-row" role="group" aria-label="Mood presets">
    {#each skyMoodOrder as id}
      {@const active = atmosphereState.moodId === id}
      <z-button
        size="sm"
        kind={active ? 'solid' : 'ghost'}
        aria-pressed={active}
        onclick={() => atmosphereState.setMood(id)}
      >
        {moodsMap[id]?.label ?? id}
      </z-button>
    {/each}
  </div>

  <div class="sky-slider-field">
    <div class="sky-slider-head">
      <span>Mood strength</span>
      <output>{Math.round(atmosphereState.moodStrength * 100)}%</output>
    </div>
    <z-slider
      aria-label="Mood strength"
      min={0}
      max={1}
      step={0.01}
      value={atmosphereState.moodStrength}
      oninput={(e: Event) => atmosphereState.setMoodStrength(readSliderValue(e))}
    ></z-slider>
  </div>

  <div class="sky-slider-field">
    <div class="sky-slider-head">
      <span>Light strength</span>
      <output>{Math.round(atmosphereState.lightStrength * 100)}%</output>
    </div>
    <z-slider
      aria-label="Light strength"
      min={0.4}
      max={1.6}
      step={0.01}
      value={atmosphereState.lightStrength}
      oninput={(e: Event) => atmosphereState.setLightStrength(readSliderValue(e))}
    ></z-slider>
  </div>

  <div class="sky-slider-field">
    <div class="sky-slider-head">
      <span>Palette correction</span>
      <output>{Math.round(atmosphereState.paletteStrength * 100)}%</output>
    </div>
    <z-slider
      aria-label="Palette correction"
      min={0}
      max={1}
      step={0.01}
      value={atmosphereState.paletteStrength}
      oninput={(e: Event) => atmosphereState.setPalette(readSliderValue(e))}
    ></z-slider>
  </div>

  <details
    ontoggle={(e: Event) => {
      if ((e.currentTarget as HTMLDetailsElement).open) reflectMood()
    }}
  >
    <summary>Saved moods</summary>
    <div class="sky-details-body">
      <div class="sky-chip-row" role="group" aria-label="Load mood">
        {#each atmosphereState.savedMoodChoices.filter(c => c.value) as choice}
          <z-button
            size="sm"
            kind={selectedSavedMood === choice.value ? 'solid' : 'ghost'}
            onclick={() => {
              selectedSavedMood = choice.value
              atmosphereState.setMood(choice.value)
            }}
          >
            {choice.label}
          </z-button>
        {/each}
      </div>

      <z-input
        size="sm"
        placeholder="Mood name"
        aria-label="Mood name"
        maxlength={40}
        value={moodName}
        oninput={(e: Event) => (moodName = readInputValue(e))}
      ></z-input>

      <div class="sky-tints">
        <div class="sky-tint-control">
          <span id="skyTintLabel">Sky tint</span>
          <z-color-picker
            aria-labelledby="skyTintLabel"
            value={skyTint}
            oninput={(e: Event) => (skyTint = readInputValue(e))}
            onchange={(e: Event) => (skyTint = readInputValue(e))}
          ></z-color-picker>
        </div>
        <div class="sky-tint-control">
          <span id="lightTintLabel">Light tint</span>
          <z-color-picker
            aria-labelledby="lightTintLabel"
            value={lightTint}
            oninput={(e: Event) => (lightTint = readInputValue(e))}
            onchange={(e: Event) => (lightTint = readInputValue(e))}
          ></z-color-picker>
        </div>
      </div>

      <div class="sky-chip-row">
        <z-button size="sm" kind="ghost" onclick={reflectMood}>Copy current</z-button>
        <z-button size="sm" kind="soft" onclick={handleSaveMood}>Save mood</z-button>
        <z-button size="sm" kind="ghost" onclick={handleResetMood}>Reset</z-button>
      </div>
      {#if moodStatus}
        <output class="sky-status">{moodStatus}</output>
      {/if}
    </div>
  </details>

  <details>
    <summary>Weather</summary>
    <div class="sky-details-body">
      <span class="sky-heading">Conditions</span>
      <div class="sky-chip-row" role="group" aria-label="Conditions">
        {#each weatherEntries as [id, choice]}
          <z-button
            size="sm"
            kind={atmosphereState.weatherMode === id ? 'solid' : 'ghost'}
            onclick={() => atmosphereState.setWeatherMode(id)}
          >
            {choice.label}
          </z-button>
        {/each}
      </div>

      <span class="sky-heading">Foliage</span>
      <div class="sky-chip-row" role="group" aria-label="Foliage season">
        {#each atmosphereState.seasons as season}
          <z-button
            size="sm"
            kind={atmosphereState.weatherSeason === season ? 'solid' : 'ghost'}
            onclick={() => atmosphereState.setWeatherSeason(season)}
          >
            {season}
          </z-button>
        {/each}
      </div>

      <div class="sky-slider-field">
        <div class="sky-slider-head">
          <span>Wind direction</span>
          <output>{atmosphereState.windDirection}°</output>
        </div>
        <z-slider
          aria-label="Wind direction"
          min={0}
          max={359}
          step={1}
          value={atmosphereState.windDirection}
          oninput={(e: Event) => atmosphereState.setWindDirection(readSliderValue(e, 0))}
        ></z-slider>
      </div>

      <z-checkbox
        isChecked={atmosphereState.hasFlashes}
        onchange={(e: Event) => atmosphereState.setFlashes(readCheckboxChecked(e))}
      >
        Lightning flashes
      </z-checkbox>
      <z-checkbox
        isChecked={atmosphereState.isReduced}
        onchange={(e: Event) => atmosphereState.setReduced(readCheckboxChecked(e))}
      >
        Reduce motion
      </z-checkbox>
      <z-checkbox
        isChecked={atmosphereState.isSoundOn}
        onchange={(e: Event) => atmosphereState.setSound(readCheckboxChecked(e))}
      >
        Rain sound
      </z-checkbox>
    </div>
  </details>

  <details>
    <summary>Graphics</summary>
    <div class="sky-details-body">
      <span class="sky-heading">Quality (reloads)</span>
      <div class="sky-chip-row" role="group" aria-label="Graphics quality">
        {#each qualityChoices as choice}
          {@const active = atmosphereState.qualityPreference === choice.id}
          <z-button
            size="sm"
            kind={active ? 'solid' : 'ghost'}
            aria-pressed={active}
            onclick={() => atmosphereState.setQuality(choice.id)}
          >
            {choice.label}
          </z-button>
        {/each}
      </div>
      {#if atmosphereState.qualityPreference === 'auto'}
        <span class="sky-status">
          Auto selected {atmosphereState.activeTier.charAt(0).toUpperCase() + atmosphereState.activeTier.slice(1)} ({atmosphereState.backend})
        </span>
      {/if}
      {#if atmosphereState.canUseBloom}
        <z-checkbox
          isChecked={atmosphereState.hasBloom}
          onchange={(e: Event) => atmosphereState.setBloom(readCheckboxChecked(e))}
        >
          Selective bloom (reload)
        </z-checkbox>
      {/if}
    </div>
  </details>
</div>

<style>
  .sky-slider-field {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .sky-slider-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }
  .sky-slider-head output {
    font-variant-numeric: tabular-nums;
  }
  .sky-details-body {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-top: var(--space-2);
  }
  .sky-tints {
    display: flex;
    gap: var(--space-3);
    align-items: center;
  }
  .sky-tint-control {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }
  .sky-status {
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }
  .sky-chip-row z-button {
    flex: 1 1 auto;
  }
</style>
