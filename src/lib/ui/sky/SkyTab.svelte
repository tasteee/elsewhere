<script lang="ts">
  import '@tasteee/zest/z-slider'
  import { atmosphereState, cycleChoices, formatClock, timePresets } from '../../state/atmosphere.svelte'
  import Icon from '../Icon.svelte'
  import ChoiceGrid from './ChoiceGrid.svelte'

  const presetIcons: Record<string, string> = { Dawn: 'Sunrise', Day: 'Sunny', Dusk: 'Sunset', Night: 'Moon' }
  const jumps = timePresets.map(preset => ({
    value: preset.label,
    label: preset.label,
    icon: presetIcons[preset.label]
  }))
  const flows = cycleChoices.map(choice => ({
    value: String(choice.seconds),
    label: choice.label,
    detail: choice.detail || undefined
  }))

  let share = $derived(atmosphereState.hours / 24)
  let isSunUp = $derived(atmosphereState.hours >= 6 && atmosphereState.hours < 18)
  // A jump button lights up only while the clock is actually near it.
  let nearPreset = $derived(
    timePresets.find(preset => {
      const gap = Math.abs(preset.hours - atmosphereState.hours)
      return Math.min(gap, 24 - gap) <= 0.5
    })?.label ?? ''
  )
  let flow = $derived(String(atmosphereState.isCycling ? atmosphereState.secondsPerDay : 0))

  const handleScrub = (event: Event) => {
    const target = event.currentTarget as HTMLElement & { value?: number | string }
    atmosphereState.setTime(Number(target.value ?? 0))
  }

  const jumpTo = (label: string) => {
    const preset = timePresets.find(item => item.label === label)
    if (preset) atmosphereState.setTime(preset.hours)
  }
</script>

<div class="sky-group">
  <div class="time-head">
    <span class="sky-heading">Time</span>
    <output>{formatClock(atmosphereState.hours)}</output>
  </div>
  <div class="scrubber">
    <div class="day-track" aria-hidden="true"></div>
    <span class="orb" style:left="calc(10px + (100% - 20px) * {share})" aria-hidden="true">
      <Icon name={isSunUp ? 'Sunny' : 'Moon'} />
    </span>
    <z-slider
      aria-label="Time of day"
      min={0}
      max={23.95}
      step={0.05}
      value={atmosphereState.hours}
      oninput={handleScrub}
    ></z-slider>
  </div>
  <ChoiceGrid label="Jump to time" choices={jumps} value={nearPreset} columns={4} isTile onpick={jumpTo} />
</div>

<div class="sky-group">
  <span class="sky-heading">Time flow</span>
  <ChoiceGrid
    label="Time flow"
    choices={flows}
    value={flow}
    columns={4}
    onpick={value => atmosphereState.chooseCycle(Number(value))}
  />
</div>

<style>
  .time-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  output {
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-semibold);
    font-variant-numeric: tabular-nums;
  }
  .scrubber {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 2.25rem;
  }
  /* A muted picture of the sky across 24 hours: midnight, dawn, noon, dusk. */
  .day-track {
    position: absolute;
    left: 0;
    right: 0;
    height: 8px;
    border-radius: var(--radius-full);
    background: linear-gradient(
      90deg,
      #101a36 0%,
      #2b3462 18%,
      #c99373 27%,
      #7896ac 40%,
      #86a8bd 55%,
      #7890a8 66%,
      #b9835a 74%,
      #3a3560 82%,
      #101a36 100%
    );
  }
  .orb {
    position: absolute;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    margin-left: -10px;
    border-radius: var(--radius-full);
    background: var(--surface-inverse);
    color: var(--text-inverse);
    pointer-events: none;
  }
  .orb :global(svg) {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .scrubber:has(z-slider:focus-visible) .orb {
    outline: 2px solid var(--border-focus);
    outline-offset: 2px;
  }
  /* The native fill and thumb are hidden so the sky track and orb show. */
  z-slider {
    position: relative;
    --z-slider-thumb-size: 20px;
  }
  z-slider::part(value) {
    display: none;
  }
  z-slider::part(control) {
    opacity: 0;
  }
</style>
