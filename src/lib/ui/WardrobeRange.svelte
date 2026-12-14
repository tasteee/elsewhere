<script lang="ts">
  import '@tasteee/zest/z-slider'

  interface Props {
    label: string
    min?: number
    max: number
    value: number
    onPreview: (value: number) => void
    onCommit: () => void
  }

  let { label, min = 0, max, value, onPreview, onCommit }: Props = $props()

  let dragging = $state(false)
  let lastTap = 0
  let downAt = 0
  let startX = 0

  const readSliderValue = (event: Event): number => {
    const detail = (event as CustomEvent<{ value?: number }>).detail
    if (detail && typeof detail.value === 'number') return detail.value
    return Number((event.currentTarget as HTMLElement & { value?: number | string }).value ?? 0)
  }

  const handlePointerDown = (event: PointerEvent) => {
    const isDouble = lastTap > 0 && event.timeStamp - lastTap < 320
    lastTap = 0
    if (isDouble) {
      event.preventDefault()
      onPreview(0)
      onCommit()
      return
    }
    downAt = event.timeStamp
    startX = event.clientX
    dragging = true
  }

  const handlePointerUp = (event: PointerEvent) => {
    dragging = false
    const wasTap = event.timeStamp - downAt < 260 && Math.abs(event.clientX - startX) < 8
    if (wasTap) lastTap = event.timeStamp
  }
</script>

<div class="fitting-range">
  <span class="fitting-range-name">{label}</span>
  <span
    class="fitting-range-track"
    role="presentation"
    onpointerdown={handlePointerDown}
    onpointerup={handlePointerUp}
    onpointercancel={() => (dragging = false)}
  >
    <span class="fitting-range-tick"></span>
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
  <output class="fitting-range-value" hidden={!dragging}>{value.toFixed(2)}</output>
</div>
