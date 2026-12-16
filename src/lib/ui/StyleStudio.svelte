<script lang="ts">
  import { rail } from './rail'
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-color-picker'
  import '@tasteee/zest/z-popover'
  import '@tasteee/zest/z-separator'
  import '@tasteee/zest/z-slider'
  import '@tasteee/zest/z-toggle-button-group'
  import '@tasteee/zest/z-toggle-button-group-item'
  import { editorState, type StyleSlotInfo } from '../state/editor.svelte'
  import {
    STYLE_FINISHES,
    STYLE_PATTERNS,
    STYLE_SWATCHES
  } from '../engine/itemStyle.js'
  import Icon from './Icon.svelte'

  type StyleTab = 'color' | 'finish' | 'pattern'

  const swatchNames = new Map(STYLE_SWATCHES.map(s => [s.color.toLowerCase(), s.name]))
  const finishLabels = new Map(STYLE_FINISHES.map(f => [f.id, f.label]))
  const patternLabels = new Map(STYLE_PATTERNS.map(p => [p.id, p.label]))

  let activeTab = $state<StyleTab>('color')
  let partPopoverEl = $state<(HTMLElement & { isOpen?: boolean }) | null>(null)
  let palettesPopoverEl = $state<(HTMLElement & { isOpen?: boolean }) | null>(null)
  let modeGroupEl = $state<(HTMLElement & { value?: string[] }) | null>(null)
  let customPicker = $state<(HTMLElement & { isOpen?: boolean; formats?: string[] }) | null>(null)

  let style = $derived(editorState.selectedStyle)
  let slots = $derived(style?.slots ?? [])
  let activeSlot = $derived(
    slots.find(s => s.id === style?.activeSlotId) ?? slots[0] ?? null
  )
  let isSingleSlot = $derived(slots.length <= 1)
  let otherSlots = $derived(
    slots.filter(s => s.id !== activeSlot?.id).slice(0, 3)
  )
  let currentColor = $derived((activeSlot?.color ?? '#d8c3a5').toLowerCase())
  let itemName = $derived(editorState.selectedName || 'Style')

  let shownColors = $derived.by(() => {
    if (!activeSlot) return STYLE_SWATCHES.map(s => s.color.toLowerCase())
    const seen = new Set<string>()
    const list: string[] = []
    const add = (hex?: string) => {
      if (!hex) return
      const norm = hex.toLowerCase()
      if (seen.has(norm)) return
      seen.add(norm)
      list.push(norm)
    }
    add(activeSlot.originalColor)
    for (const preset of STYLE_SWATCHES) add(preset.color)
    for (const recent of style?.recentColors ?? []) add(recent)
    return list
  })

  const labelSlotColor = (hex: string, original?: string): string => {
    const norm = hex.toLowerCase()
    if (original && norm === original.toLowerCase()) return 'Original'
    return swatchNames.get(norm) ?? 'Custom color'
  }

  const getPatternTint = (hex: string): string => {
    const clean = hex.replace('#', '')
    if (clean.length !== 6) return 'rgba(0, 0, 0, 0.24)'
    const r = parseInt(clean.slice(0, 2), 16)
    const g = parseInt(clean.slice(2, 4), 16)
    const b = parseInt(clean.slice(4, 6), 16)
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b
    return luminance > 140 ? 'rgba(0, 0, 0, 0.24)' : 'rgba(255, 255, 255, 0.28)'
  }

  const slotPatternAttr = (slot: StyleSlotInfo): string =>
    slot.pattern && slot.pattern !== 'none' ? slot.pattern : 'solid'

  let subtitle = $derived.by(() => {
    if (!activeSlot) return ''
    if (activeTab === 'finish') {
      const fin = finishLabels.get(activeSlot.finish) ?? activeSlot.finish
      return `${activeSlot.label} · ${fin}`
    }
    if (activeTab === 'pattern') {
      const pat = patternLabels.get(activeSlot.pattern) ?? activeSlot.pattern
      return `${activeSlot.label} · ${pat}`
    }
    return `${activeSlot.label} · ${labelSlotColor(activeSlot.color, activeSlot.originalColor)}`
  })

  $effect(() => {
    if (customPicker) customPicker.formats = ['hex']
  })

  $effect(() => {
    if (activeTab === 'pattern' && activeSlot && !activeSlot.supportsPattern) {
      activeTab = 'color'
    }
  })

  $effect(() => {
    if (modeGroupEl) modeGroupEl.value = [activeTab]
  })

  const readEventValue = (event: Event): unknown => {
    const custom = event as CustomEvent<{ value?: unknown }>
    if (custom.detail && 'value' in custom.detail) return custom.detail.value
    const target = event.currentTarget as HTMLElement & { value?: unknown }
    return target.value
  }

  const selectSlot = (slotId: string) => {
    editorState.onSelectStyleSlot(slotId)
    if (partPopoverEl) partPopoverEl.isOpen = false
  }

  const handleModeChange = (event: Event) => {
    const target = event.currentTarget as HTMLElement & { value?: string[] }
    const next = target.value?.[0] as StyleTab | undefined
    if (next === 'color' || next === 'finish' || next === 'pattern') {
      activeTab = next
      return
    }
    if (modeGroupEl) modeGroupEl.value = [activeTab]
  }
</script>

<svelte:window onpointercancel={() => editorState.onCommitStylePreview()} />

<section
  id="styleStudio"
  class="customizer-shell"
  aria-label="Style Studio"
  hidden={editorState.inspectorView !== 'style'}
>
  <!-- Row 1: Two-line header + anchored item-level actions -->
  <div class="customizer-row-head">
    <z-button
      id="styleBack"
      class="sheet-back"
      kind="soft"
      size="sm"
      is-icon
      aria-label="Back to item"
      title="Back to item"
      onclick={() => editorState.onSetInspectorView('selection')}
    >
      <Icon name="Back" />
    </z-button>

    <div class="customizer-heading">
      <span class="customizer-name">{itemName}</span>
      <span class="customizer-sub" aria-live="polite">{subtitle}</span>
    </div>

    <div class="customizer-actions">
      <z-button
        id="neutralPreview"
        class="sheet-back"
        kind="soft"
        size="sm"
        is-icon
        aria-label="Neutral lighting preview"
        aria-pressed={style?.isNeutralPreview ?? false}
        title="Neutral light for color matching"
        onclick={() => editorState.onToggleNeutralPreview()}
      >
        <Icon name="Sunny" />
      </z-button>

      <z-popover
        class="style-palettes-popover"
        bind:this={palettesPopoverEl}
        placement="top-end"
        aria-label="Palettes and clipboard"
      >
        <z-button
          slot="trigger"
          class="sheet-back"
          kind="soft"
          size="sm"
          is-icon
          aria-label="Palettes and style clipboard"
          title="Palettes & copy"
        >
          <Icon name="Copy" />
        </z-button>

        <div class="style-palettes-menu">
          <div class="style-palette-actions">
            <z-button
              kind="soft"
              size="xs"
              onclick={() => {
                editorState.onCopyStyle()
                if (palettesPopoverEl) palettesPopoverEl.isOpen = false
              }}
            >
              Copy
            </z-button>
            {#if style?.canPaste}
              <z-button
                kind="soft"
                size="xs"
                onclick={() => {
                  editorState.onPasteStyle()
                  if (palettesPopoverEl) palettesPopoverEl.isOpen = false
                }}
              >
                Paste
              </z-button>
            {/if}
            <z-button
              kind="soft"
              size="xs"
              onclick={() => editorState.onSaveStylePalette(itemName)}
            >
              Save palette
            </z-button>
          </div>

          {#if (style?.savedPalettes?.length ?? 0) > 0}
            <div class="style-saved-list" role="group" aria-label="Saved palettes">
              {#each style?.savedPalettes ?? [] as pal (pal.id)}
                <div class="saved-palette-row">
                  <z-button
                    class="saved-palette-apply"
                    kind="ghost"
                    size="sm"
                    onclick={() => {
                      editorState.onApplyStylePalette(pal)
                      if (palettesPopoverEl) palettesPopoverEl.isOpen = false
                    }}
                  >
                    <span class="saved-palette-main">
                      <span class="saved-palette-dots" aria-hidden="true">
                        {#each pal.colors as c}
                          <i style:background-color={c}></i>
                        {/each}
                      </span>
                      <span class="saved-palette-name">{pal.name}</span>
                    </span>
                  </z-button>
                  <z-button
                    class="part-menu-reset"
                    kind="ghost"
                    size="xs"
                    is-icon
                    aria-label="Delete {pal.name}"
                    title="Delete {pal.name}"
                    onclick={() => editorState.onRemoveStylePalette(pal.id)}
                  >
                    <Icon name="Clear" />
                  </z-button>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      </z-popover>

      {#if style?.hasAnyOverride}
        <z-button
          class="sheet-back"
          kind="soft"
          size="sm"
          is-icon
          aria-label="Reset all parts"
          title="Reset all parts"
          onclick={() => editorState.onResetAllStyle()}
        >
          <Icon name="Reset" />
        </z-button>
      {/if}
    </div>
  </div>

  <!-- Row 2: Part picker left | Property mode toggle (+ pattern adjust) right -->
  {#if activeSlot}
    <div class="customizer-row-bar">
      <div class="customizer-zones">
        {#if isSingleSlot}
          <span class="zone-pill-static">
            <span
              class="part-swatch"
              data-pattern={slotPatternAttr(activeSlot)}
              style:--pat-base={activeSlot.color}
              style:--pat-tint={getPatternTint(activeSlot.color)}
            ></span>
            <span class="part-trigger-label">{activeSlot.label}</span>
          </span>
        {:else}
          <z-popover
            class="part-popover"
            bind:this={partPopoverEl}
            placement="top-start"
            aria-label="Material parts"
          >
            <z-button
              slot="trigger"
              class="part-picker-trigger"
              kind="soft"
              size="xs"
              aria-label="Material part: {activeSlot.label}"
            >
              <span
                class="part-swatch"
                data-pattern={slotPatternAttr(activeSlot)}
                style:--pat-base={activeSlot.color}
                style:--pat-tint={getPatternTint(activeSlot.color)}
              ></span>
              <span class="part-trigger-label">{activeSlot.label}</span>
              {#if otherSlots.length}
                <span class="part-dots" aria-hidden="true">
                  {#each otherSlots as other (other.id)}
                    <span class="part-dot" style:--swatch={other.color}></span>
                  {/each}
                </span>
              {/if}
              <Icon name="Collapse" class="part-caret" />
            </z-button>

            <div class="part-menu-list style-part-menu-list" role="group" aria-label="Material parts">
              {#each slots as slot (slot.id)}
                {@const isSlotSelected = activeSlot.id === slot.id}
                <div class="part-menu-row" data-selected={isSlotSelected ? '' : undefined}>
                  <z-button
                    class="part-menu-item"
                    kind="ghost"
                    size="sm"
                    aria-pressed={isSlotSelected}
                    onclick={() => selectSlot(slot.id)}
                  >
                    <span class="part-menu-main">
                      <span
                        class="part-swatch is-menu"
                        data-pattern={slotPatternAttr(slot)}
                        style:--pat-base={slot.color}
                        style:--pat-tint={getPatternTint(slot.color)}
                      ></span>
                      <span class="part-menu-label">{slot.label}</span>
                      {#if isSlotSelected}
                        <span class="part-menu-check" aria-hidden="true"><Icon name="Check" /></span>
                      {/if}
                    </span>
                  </z-button>
                  {#if slot.isOverridden}
                    <z-button
                      class="part-menu-reset"
                      kind="ghost"
                      size="xs"
                      is-icon
                      aria-label="Reset {slot.label}"
                      title="Reset {slot.label}"
                      onclick={() => editorState.onResetStyleSlot(slot.id)}
                    >
                      <Icon name="Reset" />
                    </z-button>
                  {/if}
                </div>
              {/each}
            </div>
          </z-popover>
        {/if}
      </div>

      <div class="customizer-mode">
        <z-toggle-button-group
          bind:this={modeGroupEl}
          class="customizer-mode-group"
          size="xs"
          kind="outline"
          value={[activeTab]}
          aria-label="Style property"
          onchange={handleModeChange}
        >
          <z-toggle-button-group-item value="color">Color</z-toggle-button-group-item>
          <z-toggle-button-group-item value="finish">Finish</z-toggle-button-group-item>
          {#if activeSlot.supportsPattern}
            <z-toggle-button-group-item value="pattern">Pattern</z-toggle-button-group-item>
          {/if}
        </z-toggle-button-group>

        {#if activeTab === 'pattern' && activeSlot.pattern !== 'none'}
          <z-popover placement="top-end" aria-label="Pattern scale and rotation">
            <z-button
              slot="trigger"
              class="pattern-swap-btn"
              kind="soft"
              size="xs"
              is-icon
              aria-label="Adjust pattern scale and rotation"
              title="Pattern scale & rotation"
            >
              <Icon name="Sliders" />
            </z-button>
            <div class="style-pattern-adjust">
              <div class="light-slider">
                <div class="light-slider-label">
                  <span>Scale</span>
                  <output>{activeSlot.patternScale.toFixed(1)}×</output>
                </div>
                <z-slider
                  aria-label="Pattern scale"
                  min={0.5}
                  max={4}
                  step={0.1}
                  value={activeSlot.patternScale}
                  oninput={(e: Event) =>
                    editorState.onPreviewStyleSlot(activeSlot.id, {
                      patternScale: Number(readEventValue(e))
                    })}
                  onchange={(e: Event) => {
                    editorState.onPreviewStyleSlot(activeSlot.id, {
                      patternScale: Number(readEventValue(e))
                    })
                    editorState.onCommitStylePreview()
                  }}
                  onfocusout={() => editorState.onCommitStylePreview()}
                ></z-slider>
              </div>

              <div class="light-slider">
                <div class="light-slider-label">
                  <span>Rotate</span>
                  <output>{Math.round(activeSlot.patternRotation)}°</output>
                </div>
                <z-slider
                  aria-label="Pattern rotation"
                  min={0}
                  max={180}
                  step={5}
                  value={activeSlot.patternRotation}
                  oninput={(e: Event) =>
                    editorState.onPreviewStyleSlot(activeSlot.id, {
                      patternRotation: Number(readEventValue(e))
                    })}
                  onchange={(e: Event) => {
                    editorState.onPreviewStyleSlot(activeSlot.id, {
                      patternRotation: Number(readEventValue(e))
                    })
                    editorState.onCommitStylePreview()
                  }}
                  onfocusout={() => editorState.onCommitStylePreview()}
                ></z-slider>
              </div>
            </div>
          </z-popover>
        {/if}
      </div>
    </div>

    <!-- Row 3: Constant-height 56px stage (44px rounded-square swatches, finishes, or patterns) -->
    <div class="customizer-row-stage">
      {#if activeTab === 'color'}
        <div class="wardrobe-colors" role="group" aria-label="{activeSlot.label} color">
          <div class="color-row">
            <div use:rail class="wardrobe-rail swatch-track">
              {#each shownColors as hex (hex)}
                {@const isSwatchSelected = currentColor === hex}
                {@const colorLabel = labelSlotColor(hex, activeSlot.originalColor)}
                <z-button
                  class="wardrobe-swatch"
                  kind="solid"
                  size="sm"
                  is-icon
                  style:--swatch={hex}
                  aria-label={colorLabel}
                  title={colorLabel}
                  aria-pressed={isSwatchSelected}
                  onclick={() => editorState.onChangeStyleSlot(activeSlot.id, { color: hex })}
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
              bind:this={customPicker}
              format="hex"
              placement="top"
              aria-label="Custom part color"
              value={currentColor}
              oninput={(e: Event) =>
                editorState.onPreviewStyleSlot(activeSlot.id, { color: String(readEventValue(e)) })}
              onchange={(e: Event) =>
                editorState.onChangeStyleSlot(activeSlot.id, { color: String(readEventValue(e)) })}
              ontoggle={(e: Event) => {
                const detail = (e as CustomEvent<{ open?: boolean }>).detail
                if (detail && !detail.open) editorState.onCommitStylePreview()
              }}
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
      {:else if activeTab === 'finish'}
        <div use:rail class="wardrobe-rail style-finish-rail" role="group" aria-label="{activeSlot.label} finish">
          {#each STYLE_FINISHES as fin (fin.id)}
            {@const isFinishSelected = activeSlot.finish === fin.id}
            <z-button
              class="style-finish-chip"
              kind={isFinishSelected ? 'solid' : 'soft'}
              size="sm"
              aria-pressed={isFinishSelected}
              onclick={() => editorState.onChangeStyleSlot(activeSlot.id, { finish: fin.id })}
            >
              {fin.label}
            </z-button>
          {/each}
        </div>
      {:else if activeTab === 'pattern'}
        <div use:rail class="wardrobe-rail pattern-tiles" role="group" aria-label="{activeSlot.label} pattern">
          {#each STYLE_PATTERNS as pat (pat.id)}
            {@const isPatternSelected = activeSlot.pattern === pat.id}
            <z-button
              class="pattern-tile"
              kind="plain"
              size="sm"
              aria-pressed={isPatternSelected}
              aria-label={pat.label}
              title={pat.label}
              onclick={() => editorState.onChangeStyleSlot(activeSlot.id, { pattern: pat.id })}
            >
              <span
                class="pattern-sample"
                data-pattern={pat.id === 'none' ? 'solid' : pat.id}
                data-selected={isPatternSelected ? '' : undefined}
                style:--pat-base={activeSlot.color}
                style:--pat-tint={getPatternTint(activeSlot.color)}
              >
                {#if isPatternSelected}
                  <span class="swatch-check" aria-hidden="true"><Icon name="Check" /></span>
                {/if}
              </span>
            </z-button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</section>
