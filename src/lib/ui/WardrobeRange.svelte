<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-slider'
  import Icon from './Icon.svelte'

  interface Props {
    label: string
    min?: number
    max: number
    value: number
    onPreview: (value: number) => void
    onCommit: () => void
    onCancel: () => void
  }

  let { label, min = 0, max, value, onPreview, onCommit, onCancel }: Props = $props()

  let step = $derived(max / 20)
  // Where the starting shape sits along the track.
  let neutral = $derived(((0 - min) / (max - min)) * 100)

  const clamp = (next: number) => Math.min(max, Math.max(min, next))

  const nudge = (direction: number) => {
    onPreview(clamp(value + step * direction))
    onCommit()
    navigator.vibrate?.(6)
  }

  const readSliderValue = (event: Event): number => {
    const detail = (event as CustomEvent<{ value?: number }>).detail
    if (detail && typeof detail.value === 'number') return detail.value
    return Number((event.currentTarget as HTMLElement & { value?: number | string }).value ?? 0)
  }
</script>

<div class="wardrobe-range">
  <z-button class="range-step" kind="soft" size="sm" is-icon aria-label="Less {label}" isDisabled={value <= min} onclick={() => nudge(-1)}>
    <Icon name="Minus" />
  </z-button>
  <span class="range-track" role="presentation" onpointercancel={onCancel}>
    <span class="range-neutral" style:left="{neutral}%"></span>
    <z-slider
      aria-label={label}
      {min}
      {max}
      step={0.01}
      {value}
      oninput={(e: Event) => onPreview(readSliderValue(e))}
      onchange={() => onCommit()}
    ></z-slider>
  </span>
  <z-button class="range-step" kind="soft" size="sm" is-icon aria-label="More {label}" isDisabled={value >= max} onclick={() => nudge(1)}>
    <Icon name="Plus" />
  </z-button>
</div>
