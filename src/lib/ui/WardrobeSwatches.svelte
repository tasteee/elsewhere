<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-color-picker'
  import '@tasteee/zest/z-separator'
  import type { Snippet } from 'svelte'
  import { nameColor, wardrobeState } from '../state/wardrobe.svelte'
  import { rail } from './rail'
  import Icon from './Icon.svelte'

  interface PropsT {
    colors: string[]
    current: string
    original?: string
    label: string
    isHeaderHidden?: boolean
    headerPrefix?: Snippet
    onPreview: (hex: string) => void
    onCommit: () => void
  }

  const props: PropsT = $props()

  let pickerEl = $state<(HTMLElement & { formats?: string[] }) | null>(null)
  let chosenHex = $derived(props.current?.toLowerCase() ?? '')
  let shownColors = $derived([...new Set([...props.colors, ...wardrobeState.recentColors])])

  const getColorLabel = (hex: string): string => {
    const isOriginal = Boolean(props.original && hex?.toLowerCase() === props.original.toLowerCase())
    if (isOriginal) return 'Original'
    return nameColor(hex)
  }

  $effect(() => {
    if (pickerEl) pickerEl.formats = ['hex']
  })

  const pickSwatch = (hex: string) => {
    props.onPreview(hex)
    props.onCommit()
    navigator.vibrate?.(6)
  }

  const readColorValue = (event: Event): string => {
    const detail = (event as CustomEvent<{ value?: string }>).detail
    if (detail?.value) return detail.value
    const target = event.currentTarget as HTMLElement & { value?: string }
    return String(target.value ?? props.current)
  }

  const finishCustomColor = (event: Event) => {
    const hex = readColorValue(event).toLowerCase()
    pickSwatch(hex)
    if (props.colors.includes(hex)) return
    const nextRecent = [hex, ...wardrobeState.recentColors.filter(item => item !== hex)].slice(0, 4)
    wardrobeState.recentColors = nextRecent
  }
</script>

<div class="wardrobe-colors" role="group" aria-label={props.label}>
  {#if !props.isHeaderHidden}
    <div class="color-head">
      {#if props.headerPrefix}{@render props.headerPrefix()}{/if}
      <span class="color-name" aria-live="polite">{getColorLabel(chosenHex)}</span>
    </div>
  {/if}
  <div class="color-row">
    <div use:rail class="wardrobe-rail swatch-track">
      {#each shownColors as hex (hex)}
        {@const isSwatchSelected = chosenHex === hex.toLowerCase()}
        <z-button
          class="wardrobe-swatch"
          kind="solid"
          size="sm"
          is-icon
          style:--swatch={hex}
          aria-label={getColorLabel(hex)}
          title={getColorLabel(hex)}
          aria-pressed={isSwatchSelected}
          onclick={() => pickSwatch(hex)}
        >
          {#if isSwatchSelected}
            <span class="swatch-check" aria-hidden="true"><Icon name="Check" /></span>
          {/if}
        </z-button>
      {/each}
    </div>
    <z-separator is-vertical class="swatch-divider"></z-separator>
    <z-color-picker
      class="wardrobe-custom"
      bind:this={pickerEl}
      format="hex"
      placement="top"
      aria-label="Custom color"
      value={props.current}
      oninput={(event: Event) => props.onPreview(readColorValue(event))}
      onchange={finishCustomColor}
    >
      <z-button
        slot="trigger"
        class="custom-trigger"
        kind="soft"
        size="sm"
        is-icon
        aria-label="Custom color"
        title="Custom color"
      >
        <Icon name="Plus" />
      </z-button>
    </z-color-picker>
  </div>
</div>
