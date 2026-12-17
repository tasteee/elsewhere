<script lang="ts">
  import { rail } from './rail'
  import '@tasteee/zest/z-button'
  import { editorState } from '../state/editor.svelte'
  import { getWallSize, isWallAsset, wallDefaults, wallHeights, wallWidths } from '../engine/wallPanels.js'

  const scheduleLabels: Record<string, string> = {
    off: 'Off',
    night: 'Night',
    always: 'On'
  }

  let light = $derived(editorState.selectedLight)
  let lightSummary = $derived(light ? 'Light: ' + (scheduleLabels[light.schedule] ?? 'Off') : '')
  let isLightOff = $derived(light?.schedule === 'off')
  let isVisible = $derived(Boolean(editorState.selectedRecord) && editorState.inspectorView === 'selection')

  // A selected wall item gets two chips that step through its height and width presets.
  const heights = wallHeights.map(preset => ({
    label: preset.label,
    value: Math.round(wallDefaults.height * preset.share * 1000) / 1000
  }))
  let wall = $derived.by(() => {
    void editorState.selectionRevision
    const item = editorState.selectedRecord
    return item && isWallAsset(item.asset) ? getWallSize(item) : null
  })
  let heightIndex = $derived(wall ? heights.findIndex(h => Math.abs(h.value - wall.height) < 0.002) : -1)
  let heightLabel = $derived(heightIndex >= 0 ? heights[heightIndex].label : `${wall?.height.toFixed(2)} m`)

  const cycleHeight = () => editorState.onEditWall({ height: heights[(heightIndex + 1) % heights.length].value })
  const cycleWidth = () => {
    if (!wall) return
    const next = wallWidths.find(width => width > wall.width + 0.001) ?? wallWidths[0]
    editorState.onEditWall({ width: next })
  }
</script>

<div id="sizing" hidden={!isVisible}>
  <div class="selection-identity">
    <z-button id="backItem" kind="ghost" size="sm" onclick={() => editorState.onDeselect()}>
      ‹ Catalog
    </z-button>
    <strong id="objectName">{editorState.selectedName}</strong>
    <div use:rail id="selectionSwatches" class="swatches">
      {#each editorState.selectedFinishes as finish (finish.asset.id)}
        {@const active = editorState.selectedRecord?.asset?.id === finish.asset.id}
        <button
          type="button"
          aria-label={finish.label}
          aria-pressed={active}
          title={finish.label}
          style:--swatch={finish.color}
          onclick={() => editorState.onChangeAsset(finish.asset)}
        ></button>
      {/each}
    </div>
    <z-button id="doneItem" kind="ghost" size="sm" onclick={() => editorState.onDeselect()}>
      ✓ Done
    </z-button>
  </div>

  <div class="selection-actions">
    <z-button
      id="styleMode"
      kind="soft"
      size="sm"
      aria-controls="styleStudio"
      aria-expanded={editorState.inspectorView === 'style'}
      hidden={!editorState.selectedStyle?.slots?.length}
      onclick={() => editorState.onSetInspectorView('style')}
    >
      Style
      <span slot="end" aria-hidden="true">›</span>
    </z-button>

    <z-button
      id="lightMode"
      kind="soft"
      size="sm"
      class:isOff={isLightOff}
      style:--light-color={light?.color ?? '#ffd29d'}
      aria-controls="lightStudio"
      aria-expanded={editorState.inspectorView !== 'selection'}
      hidden={!light}
      onclick={() => editorState.onSetInspectorView('studio')}
    >
      <span class="light-chip-dot" slot="start" aria-hidden="true"></span>
      <span id="lightSummary">{lightSummary}</span>
      <span slot="end" aria-hidden="true">›</span>
    </z-button>

    {#if wall}
      <z-button kind="soft" size="sm" aria-label="Wall height: {heightLabel}. Change" onclick={cycleHeight}>
        ↕ {heightLabel}
      </z-button>
      <z-button kind="soft" size="sm" aria-label="Wall width: {wall.width} metres. Change" onclick={cycleWidth}>
        ↔ {wall.width} m
      </z-button>
    {/if}

    <z-button id="duplicateItem" kind="ghost" size="sm" onclick={() => editorState.onDuplicate()}>
      Duplicate
    </z-button>

    <z-button
      id="resetItem"
      kind="ghost"
      size="sm"
      hidden={!editorState.canResetTransform}
      onclick={() => editorState.onResetTransform()}
    >
      Reset
    </z-button>

    <z-button
      id="remove"
      kind="soft"
      size="sm"
      tone="danger"
      onclick={() => editorState.onRemoveItem()}
    >
      Delete
    </z-button>
  </div>
</div>
