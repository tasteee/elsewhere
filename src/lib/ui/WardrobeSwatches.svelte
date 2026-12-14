<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-color-picker'

  interface Props {
    colors: string[]
    current: string
    onPreview: (hex: string) => void
    onCommit: () => void
  }

  let { colors, current, onPreview, onCommit }: Props = $props()

  let rowEl = $state<HTMLDivElement | null>(null)
  let pickerEl = $state<(HTMLElement & { formats?: string[] }) | null>(null)

  let pointerId: number | null = null
  let latest: string | null = null
  let didScrub = false

  $effect(() => {
    if (pickerEl) pickerEl.formats = ['hex']
  })

  const getSwatchAt = (event: PointerEvent): HTMLElement | null => {
    const target = document.elementFromPoint(event.clientX, event.clientY)
    return (target?.closest('[data-color]') as HTMLElement | null) ?? null
  }

  const previewAt = (event: PointerEvent) => {
    const swatch = getSwatchAt(event)
    if (!swatch || !rowEl?.contains(swatch)) return
    const hex = swatch.dataset.color
    if (!hex || hex === latest) return
    latest = hex
    onPreview(hex)
  }

  const handlePointerDown = (event: PointerEvent) => {
    const target = (event.target as HTMLElement | null)?.closest('[data-color]')
    if (!target || pointerId !== null) return
    pointerId = event.pointerId
    didScrub = true
    rowEl?.setPointerCapture(pointerId)
    previewAt(event)
  }

  const handlePointerMove = (event: PointerEvent) => {
    if (pointerId === event.pointerId) previewAt(event)
  }

  const handleFinish = (event: PointerEvent) => {
    if (pointerId !== event.pointerId) return
    pointerId = null
    if (latest) {
      onPreview(latest)
      onCommit()
    }
    latest = null
  }

  const readColorValue = (event: Event): string => {
    const detail = (event as CustomEvent<{ value?: string }>).detail
    if (detail?.value) return detail.value
    return String((event.currentTarget as HTMLElement & { value?: string }).value ?? current)
  }
</script>

<div
  class="fitting-palette fitting-swatches"
  bind:this={rowEl}
  role="group"
  aria-label="Color palette"
  onpointerdown={handlePointerDown}
  onpointermove={handlePointerMove}
  onpointerup={handleFinish}
  onpointercancel={handleFinish}
  onlostpointercapture={handleFinish}
>
  {#each colors as hex (hex)}
    {@const selected = current?.toLowerCase() === hex.toLowerCase()}
    <z-button
      class="fitting-swatch"
      kind="solid"
      size="sm"
      is-icon
      data-color={hex}
      style:--swatch={hex}
      aria-label={hex}
      aria-pressed={selected}
      onclick={(event: MouseEvent) => {
        if (!didScrub || event.detail === 0) {
          onPreview(hex)
          onCommit()
        }
        didScrub = false
      }}
    ></z-button>
  {/each}

  <z-color-picker
    class="fitting-custom-color"
    bind:this={pickerEl}
    format="hex"
    placement="top"
    aria-label="Custom color"
    value={current}
    oninput={(e: Event) => onPreview(readColorValue(e))}
    onchange={(e: Event) => {
      onPreview(readColorValue(e))
      onCommit()
    }}
  >
    <z-button slot="trigger" kind="soft" size="sm">Custom</z-button>
  </z-color-picker>
</div>
