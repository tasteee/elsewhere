<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-slider'
  import Icon from './Icon.svelte'

  interface Props {
    label: string
    min?: number
    max: number
    value: number
    formatValue?: (value: number) => string
    onPreview: (value: number) => void
    onCommit: () => void
    onCancel: () => void
    onReset?: () => void
  }

  let { label, min = 0, max, value, formatValue, onPreview, onCommit, onCancel, onReset }: Props = $props()

  let isTyping = $state(false)
  let typed = $state('')

  // Where the starting shape sits along the track.
  let neutral = $derived(((0 - min) / (max - min)) * 100)
  let display = $derived.by(() => {
    if (formatValue) return formatValue(value)
    const share = Math.round((value / max) * 100)
    return share > 0 ? `+${share}%` : `${share}%`
  })
  let isModified = $derived(Math.abs(value) > 0.004)

  const readSliderValue = (event: Event): number => {
    const detail = (event as CustomEvent<{ value?: number }>).detail
    if (detail && typeof detail.value === 'number') return detail.value
    return Number((event.currentTarget as HTMLElement & { value?: number | string }).value ?? 0)
  }

  const readInputValue = (event: Event) => String((event.currentTarget as HTMLElement & { value?: string }).value ?? '')

  const startTyping = () => {
    typed = String(Math.round((value / max) * 100))
    isTyping = true
  }

  const submitTyped = (event: SubmitEvent) => {
    event.preventDefault()
    isTyping = false
    const share = Number(typed)
    if (!Number.isFinite(share) || typed.trim() === '') return
    const next = Math.min(max, Math.max(min, (share / 100) * max))
    onPreview(next)
    onCommit()
  }

  const focusOnMount = (node: HTMLElement) => {
    requestAnimationFrame(() => node.focus())
  }
</script>

<div class="wardrobe-range">
  <div class="range-head">
    <span class="range-label">{label}</span>
    <div class="range-actions">
      {#if isTyping}
        <form class="value-form" onsubmit={submitTyped}>
          <z-input
            use:focusOnMount
            class="value-input"
            aria-label="{label} value"
            type="number"
            size="sm"
            value={typed}
            oninput={(e: Event) => (typed = readInputValue(e))}
          ></z-input>
          <z-button kind="solid" size="xs" is-icon type="submit" aria-label="Set {label} value">
            <Icon name="Check" />
          </z-button>
        </form>
      {:else}
        <z-button
          class="value-button"
          kind="ghost"
          size="xs"
          aria-label="Edit {label} value ({display})"
          onclick={startTyping}
        >
          {display}
        </z-button>
      {/if}
      {#if isModified && onReset}
        <z-button
          class="range-reset"
          kind="ghost"
          size="xs"
          is-icon
          aria-label="Reset {label}"
          title="Reset {label}"
          onclick={onReset}
        >
          <Icon name="Reset" />
        </z-button>
      {/if}
    </div>
  </div>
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
</div>
