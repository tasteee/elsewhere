<script lang="ts">
  import { rail } from './rail'
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-slider'
  import '@tasteee/zest/z-color-picker'
  import '@tasteee/zest/z-popover'
  import { editorState } from '../state/editor.svelte'
  import { lightKindIds, lightKinds } from '../engine/lights.js'
  import Icon from './Icon.svelte'

  const lightPalette = [
    { name: 'Warm', color: '#ffd29d' },
    { name: 'Soft', color: '#fff4e6' },
    { name: 'Daylight', color: '#e6f2ff' },
    { name: 'Amber', color: '#ff9f43' },
    { name: 'Rose', color: '#ff5cad' },
    { name: 'Violet', color: '#a86bff' },
    { name: 'Teal', color: '#4de2d8' }
  ]

  const paletteSet = new Set(lightPalette.map(p => p.color.toLowerCase()))
  const kindsMap = lightKinds as Record<string, { label: string }>

  const scheduleOptions = [
    { id: 'off', label: 'Off' },
    { id: 'night', label: 'Night' },
    { id: 'always', label: 'On' }
  ] as const

  let fixturePopover = $state<(HTMLElement & { isOpen?: boolean }) | null>(null)
  let customPicker = $state<(HTMLElement & { isOpen?: boolean; formats?: string[] }) | null>(null)

  let light = $derived(editorState.selectedLight)
  let isOff = $derived(light?.schedule === 'off')
  let currentColor = $derived((light?.color ?? '#ffd29d').toLowerCase())
  let hasCustomColor = $derived(!paletteSet.has(currentColor))
  let kindLabel = $derived(kindsMap[light?.kind ?? 'lamp']?.label ?? 'Lamp')
  let brightnessPct = $derived(Math.round(((light?.intensity ?? 0) / 3) * 100))
  let glowPct = $derived(Math.round(((light?.glow ?? 0) / 2) * 100))
  let backTitle = $derived('‹ ' + (editorState.selectedRecord?.asset?.name ?? 'Light'))

  $effect(() => {
    if (customPicker) customPicker.formats = ['hex']
  })

  const readEventValue = (event: Event): unknown => {
    const custom = event as CustomEvent<{ value?: unknown }>
    if (custom.detail && 'value' in custom.detail) return custom.detail.value
    const target = event.currentTarget as HTMLElement & { value?: unknown }
    return target.value
  }
</script>

<svelte:window onpointercancel={() => editorState.onCommitLightPreview()} />

<section id="lightStudio" aria-label="Light Studio" hidden={editorState.inspectorView !== 'studio'}>
  <div class="light-studio-header">
    <z-button
      id="lightBack"
      kind="ghost"
      size="sm"
      onclick={() => editorState.onSetInspectorView('selection')}
    >
      <span id="lightBackName">{backTitle}</span>
    </z-button>

    <div class="light-schedule" role="group" aria-label="Light schedule">
      {#each scheduleOptions as opt}
        {@const active = light?.schedule === opt.id}
        <z-button
          kind="ghost"
          size="sm"
          data-schedule={opt.id}
          aria-pressed={active}
          onclick={() => editorState.onChangeLight('schedule', opt.id)}
        >
          {opt.label}
        </z-button>
      {/each}
    </div>

    <z-button
      id="nightPreview"
      kind="ghost"
      size="sm"
      is-icon
      aria-label="Preview night"
      aria-pressed={editorState.isNightPreview}
      onclick={() => editorState.onToggleNightPreview()}
    >
      <Icon name="Moon" />
    </z-button>
  </div>

  <div id="lightAppearance" class:isOff inert={isOff}>
    <div use:rail id="lightPalette" role="group" aria-label="Light color">
      {#each lightPalette as preset}
        {@const active = currentColor === preset.color.toLowerCase()}
        <z-button
          class="light-swatch"
          kind="solid"
          size="sm"
          is-icon
          aria-label="{preset.name} {preset.color.toUpperCase()}"
          aria-pressed={active}
          title={preset.name}
          style:--swatch={preset.color}
          onclick={() => editorState.onChangeLight('color', preset.color)}
        ></z-button>
      {/each}

      <z-color-picker
        bind:this={customPicker}
        format="hex"
        placement="top"
        aria-label="Custom light color"
        value={currentColor}
        oninput={(e: Event) => editorState.onPreviewLight('color', String(readEventValue(e)))}
        onchange={(e: Event) => {
          editorState.onPreviewLight('color', String(readEventValue(e)))
          editorState.onCommitLightPreview()
        }}
        ontoggle={(e: Event) => {
          const detail = (e as CustomEvent<{ open?: boolean }>).detail
          if (detail && !detail.open) editorState.onCommitLightPreview()
        }}
      >
        <z-button
          class="light-swatch light-custom"
          slot="trigger"
          kind="solid"
          size="sm"
          is-icon
          aria-label="Custom light color"
          aria-pressed={hasCustomColor}
          style:--custom-color={currentColor}
        >
          +
        </z-button>
      </z-color-picker>
    </div>

    <div class="light-sliders">
      <div class="light-slider">
        <div class="light-slider-label">
          <span>Brightness</span>
          <output id="lightStrengthValue">{brightnessPct}%</output>
        </div>
        <z-slider
          id="lightStrength"
          aria-label="Brightness"
          min={0}
          max={3}
          step={0.01}
          value={light?.intensity ?? 0}
          oninput={(e: Event) =>
            editorState.onPreviewLight('intensity', Number(readEventValue(e)))}
          onchange={(e: Event) => {
            editorState.onPreviewLight('intensity', Number(readEventValue(e)))
            editorState.onCommitLightPreview()
          }}
          onfocusout={() => editorState.onCommitLightPreview()}
        ></z-slider>
      </div>

      <div class="light-slider">
        <div class="light-slider-label">
          <span>Glow</span>
          <output id="lightGlowValue">{glowPct}%</output>
        </div>
        <z-slider
          id="lightGlow"
          aria-label="Glow"
          min={0}
          max={2}
          step={0.01}
          value={light?.glow ?? 0}
          oninput={(e: Event) => editorState.onPreviewLight('glow', Number(readEventValue(e)))}
          onchange={(e: Event) => {
            editorState.onPreviewLight('glow', Number(readEventValue(e)))
            editorState.onCommitLightPreview()
          }}
          onfocusout={() => editorState.onCommitLightPreview()}
        ></z-slider>
      </div>
    </div>
  </div>

  <div class="light-studio-tools">
    <z-popover
      id="fixtureMenu"
      bind:this={fixturePopover}
      placement="top-start"
      aria-label="Fixture type"
    >
      <z-button id="lightKind" slot="trigger" kind="soft" size="sm" aria-label="Fixture type">
        <span slot="start"><Icon name="Fixture" /></span>
        <span>{kindLabel}</span>
        <span slot="end" aria-hidden="true">▾</span>
      </z-button>
      <div id="fixtureOptions" class="fixture-options">
        {#each lightKindIds as kind}
          <z-button
            kind="ghost"
            size="sm"
            onclick={() => {
              editorState.onChangeLight('kind', kind)
              if (fixturePopover) fixturePopover.isOpen = false
            }}
          >
            {kindsMap[kind]?.label ?? kind}
          </z-button>
        {/each}
      </div>
    </z-popover>

    <z-button
      id="editAnchor"
      kind="soft"
      size="sm"
      onclick={() => editorState.onSetInspectorView('origin')}
    >
      ⊕ Light Origin
    </z-button>
  </div>
</section>

<div id="lightOrigin" hidden={editorState.inspectorView !== 'origin'}>
  <span>Drag the glowing point to reposition the light</span>
  <z-button
    id="resetAnchor"
    kind="ghost"
    size="sm"
    hidden={!light?.hasAnchor}
    onclick={() => editorState.onResetAnchor()}
  >
    Reset
  </z-button>
  <z-button
    id="doneAnchor"
    kind="soft"
    size="sm"
    onclick={() => editorState.onSetInspectorView('studio')}
  >
    ✓ Done
  </z-button>
</div>
