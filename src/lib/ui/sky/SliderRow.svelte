<script lang="ts">
  import '@tasteee/zest/z-slider'

  interface Props {
    label: string
    value: number
    min?: number
    max?: number
    /** Marks the middle of the track, for sliders whose neutral sits there. */
    hasDetent?: boolean
    isDisabled?: boolean
    oninput: (value: number) => void
  }

  let { label, value, min = 0, max = 1, hasDetent = false, isDisabled = false, oninput }: Props = $props()

  const handleInput = (event: Event) => {
    const target = event.currentTarget as HTMLElement & { value?: number | string }
    oninput(Math.round(Number(target.value ?? 0) * 100) / 100)
  }
</script>

<div class="slider-row" class:is-off={isDisabled}>
  <div class="slider-head">
    <span>{label}</span>
    <output>{Math.round(value * 100)}%</output>
  </div>
  <div class="slider-track">
    {#if hasDetent}<i aria-hidden="true"></i>{/if}
    <z-slider
      aria-label={label}
      {min}
      {max}
      step={0.01}
      {value}
      is-disabled={isDisabled || undefined}
      oninput={handleInput}
    ></z-slider>
  </div>
</div>

<style>
  .slider-row.is-off {
    opacity: 0.4;
  }
  .slider-head {
    display: flex;
    justify-content: space-between;
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }
  output {
    font-variant-numeric: tabular-nums;
  }
  .slider-track {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 2.25rem;
  }
  i {
    position: absolute;
    left: 50%;
    width: 2px;
    height: 12px;
    margin-left: -1px;
    border-radius: var(--radius-full);
    background: var(--border-strong);
  }
  z-slider {
    position: relative;
  }
  z-slider::part(value) {
    display: none;
  }
</style>
