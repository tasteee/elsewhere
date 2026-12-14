<script lang="ts">
  interface Props {
    /** Compass bearing the wind blows toward, 0 to 359. */
    value: number
    oninput: (degrees: number) => void
  }

  let { value, oninput }: Props = $props()

  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  let bearing = $derived(points[Math.round(value / 45) % 8])

  const wrap = (degrees: number) => ((Math.round(degrees) % 360) + 360) % 360

  const aim = (event: PointerEvent) => {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const east = event.clientX - (box.left + box.width / 2)
    const north = box.top + box.height / 2 - event.clientY
    oninput(wrap((Math.atan2(east, north) * 180) / Math.PI))
  }

  const handleDown = (event: PointerEvent) => {
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    aim(event)
  }

  const handleMove = (event: PointerEvent) => {
    if ((event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) aim(event)
  }

  const handleKey = (event: KeyboardEvent) => {
    const turn = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15 }[event.key]
    if (!turn) return
    event.preventDefault()
    oninput(wrap(value + turn))
  }
</script>

<div class="wind">
  <div
    class="dial"
    role="slider"
    tabindex="0"
    aria-label="Wind direction"
    aria-valuemin="0"
    aria-valuemax="359"
    aria-valuenow={value}
    aria-valuetext="Toward {bearing}, {value} degrees"
    onpointerdown={handleDown}
    onpointermove={handleMove}
    onkeydown={handleKey}
  >
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <path class="ticks" d="M22 2v4M42 22h-4M22 42v-4M2 22h4" />
      <text x="22" y="12">N</text>
      <path class="arrow" d="M22 13l5 8h-3.5v10h-3V21H17Z" transform="rotate({value} 22 22)" />
    </svg>
  </div>
  <output>{value}° {bearing}</output>
</div>

<style>
  .wind {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .dial {
    width: 44px;
    height: 44px;
    border-radius: var(--radius-full);
    background: var(--surface-subtle);
    border: 1px solid var(--border-default);
    cursor: grab;
    touch-action: none;
  }
  .dial:focus-visible {
    outline: 2px solid var(--border-focus);
    outline-offset: 2px;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .ticks {
    stroke: var(--text-secondary);
    stroke-width: 1.5;
  }
  text {
    fill: var(--text-secondary);
    font-size: 7px;
    text-anchor: middle;
  }
  .arrow {
    fill: var(--text-strong);
  }
  output {
    font-size: var(--font-size-sm);
    font-variant-numeric: tabular-nums;
  }
</style>
