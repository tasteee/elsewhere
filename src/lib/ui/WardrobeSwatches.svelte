<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-color-picker'
  import { nameColor, wardrobeState } from '../state/wardrobe.svelte'
  import { rail } from './rail'
  import Icon from './Icon.svelte'

  interface Props {
    colors: string[]
    current: string
    original?: string
    label: string
    onPreview: (hex: string) => void
    onCommit: () => void
  }

  let { colors, current, original, label, onPreview, onCommit }: Props = $props()

  let pickerEl = $state<(HTMLElement & { formats?: string[] }) | null>(null)
  let chosen = $derived(current?.toLowerCase())
  // Custom picks stay one tap away for the rest of the session.
  const nameOf = (hex: string) =>
    original && hex?.toLowerCase() === original.toLowerCase() ? "Original" : nameColor(hex)
  let shown = $derived([...new Set([...colors, ...wardrobeState.recentColors])])

  $effect(() => {
    if (pickerEl) pickerEl.formats = ['hex']
  })

  const pick = (hex: string) => {
    onPreview(hex)
    onCommit()
    navigator.vibrate?.(6)
  }

  const readColorValue = (event: Event): string => {
    const detail = (event as CustomEvent<{ value?: string }>).detail
    if (detail?.value) return detail.value
    return String((event.currentTarget as HTMLElement & { value?: string }).value ?? current)
  }

  const finishCustom = (event: Event) => {
    const hex = readColorValue(event).toLowerCase()
    pick(hex)
    if (colors.includes(hex)) return
    wardrobeState.recentColors = [hex, ...wardrobeState.recentColors.filter(item => item !== hex)].slice(0, 4)
  }
</script>

<div class="wardrobe-colors" role="group" aria-label={label}>
  <span class="color-name" aria-live="polite">{nameOf(chosen)}</span>
  <div class="color-row">
    <div use:rail class="wardrobe-rail">
      {#each shown as hex (hex)}
        {@const selected = chosen === hex.toLowerCase()}
        <z-button
          class="wardrobe-swatch"
          kind="solid"
          size="sm"
          is-icon
          style:--swatch={hex}
          aria-label={nameOf(hex)}
          title={nameOf(hex)}
          aria-pressed={selected}
          onclick={() => pick(hex)}
        >
          {#if selected}<span class="swatch-check"><Icon name="Check" /></span>{/if}
        </z-button>
      {/each}
    </div>
    <z-color-picker
      class="wardrobe-custom"
      bind:this={pickerEl}
      format="hex"
      placement="top"
      aria-label="Custom color"
      value={current}
      oninput={(e: Event) => onPreview(readColorValue(e))}
      onchange={finishCustom}
    >
      <z-button slot="trigger" class="custom-trigger" kind="soft" size="sm" is-icon aria-label="Custom color" title="Custom color">
        <Icon name="Plus" />
      </z-button>
    </z-color-picker>
  </div>
</div>
