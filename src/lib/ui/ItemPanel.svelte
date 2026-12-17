<script lang="ts">
  import '@tasteee/zest/z-button'
  import { rail } from './rail'
  import { editorState } from '../state/editor.svelte'
  import { getWallSize, isWallAsset, wallDefaults, wallHeights } from '../engine/wallPanels.js'

  const radToDeg = (r: number) => ((((r * 180) / Math.PI) % 360) + 360) % 360
  const round = (value: number, places: number) => {
    const factor = 10 ** places
    return Math.round(value * factor) / factor
  }

  let record = $derived(editorState.selectedRecord)
  let isVisible = $derived(
    editorState.isWide &&
      editorState.furnishOpen &&
      Boolean(record) &&
      editorState.inspectorView === 'selection'
  )

  // The record is edited in place, so re-read it whenever the builder re-announces it.
  let values = $derived.by(() => {
    void editorState.selectionRevision
    const item = editorState.selectedRecord
    if (!item) return null
    return {
      x: round(item.x ?? 0, 2),
      z: round(item.z ?? 0, 2),
      lift: round(item.lift ?? 0, 2),
      rotation: round(radToDeg(item.r ?? 0), 1),
      scale: round(item.scale ?? 1, 2)
    }
  })

  let wall = $derived.by(() => {
    void editorState.selectionRevision
    const item = editorState.selectedRecord
    if (!item || !isWallAsset(item.asset)) return null
    const size = getWallSize(item)
    return { width: round(size.width, 2), height: round(size.height, 3) }
  })

  const commitWallWidth = (event: Event) => {
    const input = event.currentTarget as HTMLInputElement
    const next = Number(input.value)
    if (!Number.isFinite(next) || input.value === '') {
      input.value = String(wall?.width ?? '')
      return
    }
    editorState.onEditWall({ width: next })
  }

  let light = $derived(editorState.selectedLight)
  let lightSummary = $derived(
    light ? 'Light: ' + ({ off: 'Off', night: 'Night', always: 'On' }[light.schedule] ?? 'Off') : ''
  )

  const commit = (key: 'x' | 'z' | 'lift' | 'rotation' | 'scale') => (event: Event) => {
    const input = event.currentTarget as HTMLInputElement
    const next = Number(input.value)
    if (!Number.isFinite(next) || input.value === '') {
      input.value = String(values?.[key] ?? '')
      return
    }
    if (key === 'rotation') editorState.onEditTransform({ r: (next * Math.PI) / 180 })
    else if (key === 'scale') editorState.onEditTransform({ scale: Math.min(3, Math.max(0.2, next)) })
    else editorState.onEditTransform({ [key]: next })
  }

  const turnBy = (degrees: number) => {
    if (!values) return
    editorState.onEditTransform({ r: ((values.rotation + degrees) * Math.PI) / 180 })
  }

  const blurOnEnter = (event: KeyboardEvent) => {
    if (event.key === 'Enter') (event.currentTarget as HTMLInputElement).blur()
    if (event.key === 'Escape') {
      event.stopPropagation()
      ;(event.currentTarget as HTMLInputElement).blur()
    }
  }
</script>

{#if isVisible && values}
  <aside id="itemPanel" aria-label="Item">
    <header class="item-head">
      <strong class="item-name">{editorState.selectedName}</strong>
      <z-button kind="ghost" size="sm" aria-label="Done" onclick={() => editorState.onDeselect()}>
        ✓ Done
      </z-button>
    </header>

    {#if editorState.selectedFinishes.length > 1}
      <div use:rail class="swatches item-finishes">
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
    {/if}

    <section class="item-section" aria-label="Position">
      <h3>Position</h3>
      <div class="item-fields three">
        <label>
          <span>X</span>
          <input type="number" step="0.25" value={values.x} onchange={commit('x')} onkeydown={blurOnEnter} />
        </label>
        <label>
          <span>Height</span>
          <input type="number" step="0.05" value={values.lift} onchange={commit('lift')} onkeydown={blurOnEnter} />
        </label>
        <label>
          <span>Z</span>
          <input type="number" step="0.25" value={values.z} onchange={commit('z')} onkeydown={blurOnEnter} />
        </label>
      </div>
    </section>

    {#if wall}
      <section class="item-section" aria-label="Wall size">
        <h3>Wall</h3>
        <div class="item-row" role="group" aria-label="Wall height">
          {#each wallHeights as preset (preset.label)}
            {@const value = round(wallDefaults.height * preset.share, 3)}
            <z-button
              kind={wall.height === value ? 'solid' : 'soft'}
              size="sm"
              aria-pressed={wall.height === value}
              aria-label={preset.label === 'Full' ? 'Full height' : preset.label + ' height'}
              onclick={() => editorState.onEditWall({ height: value })}
            >
              {preset.label}
            </z-button>
          {/each}
        </div>
        <div class="item-fields two">
          <label>
            <span>Width m</span>
            <input type="number" step="0.1" min="0.3" max="6" value={wall.width} onchange={commitWallWidth} onkeydown={blurOnEnter} />
          </label>
        </div>
      </section>
    {/if}

    <section class="item-section" aria-label="Rotation and size">
      <h3>Rotation &amp; size</h3>
      <div class="item-fields two">
        <label>
          <span>Rotation °</span>
          <input type="number" step="15" value={values.rotation} onchange={commit('rotation')} onkeydown={blurOnEnter} />
        </label>
        <label>
          <span>Scale</span>
          <input type="number" step="0.1" min="0.2" max="3" value={values.scale} onchange={commit('scale')} onkeydown={blurOnEnter} />
        </label>
      </div>
      <div class="item-row">
        <z-button kind="soft" size="sm" onclick={() => turnBy(-15)}>⟲ 15°</z-button>
        <z-button kind="soft" size="sm" onclick={() => turnBy(15)}>15° ⟳</z-button>
      </div>
    </section>

    {#if editorState.selectedStyle?.slots?.length || light}
      <section class="item-section" aria-label="Look">
        <h3>Look</h3>
        <div class="item-row">
          {#if editorState.selectedStyle?.slots?.length}
            <z-button kind="soft" size="sm" onclick={() => editorState.onSetInspectorView('style')}>
              Style ›
            </z-button>
          {/if}
          {#if light}
            <z-button kind="soft" size="sm" onclick={() => editorState.onSetInspectorView('studio')}>
              {lightSummary} ›
            </z-button>
          {/if}
        </div>
      </section>
    {/if}

    <footer class="item-row item-actions">
      <z-button kind="ghost" size="sm" onclick={() => editorState.onDuplicate()}>Duplicate</z-button>
      {#if editorState.canResetTransform}
        <z-button kind="ghost" size="sm" onclick={() => editorState.onResetTransform()}>Reset</z-button>
      {/if}
      <z-button kind="soft" size="sm" tone="danger" onclick={() => editorState.onRemoveItem()}>
        Delete
      </z-button>
    </footer>
  </aside>
{/if}
