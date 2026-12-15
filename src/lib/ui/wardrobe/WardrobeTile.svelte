<script lang="ts">
  import '@tasteee/zest/z-button'
  import { wardrobeState } from '../../state/wardrobe.svelte'
  import Icon from '../Icon.svelte'
  import type { Tile } from './tiles'

  interface Props {
    tile: Tile
    thumbId: string
  }

  let { tile, thumbId }: Props = $props()

  // The last good portrait stays up until its replacement is drawn.
  let image = $derived(wardrobeState.thumbs[thumbId]?.url)
  let isSwatchless = $derived(!tile.thumb || tile.isAction)
  let announced = $derived.by(() => {
    const name = tile.description ?? tile.label
    if (tile.failed) return `${name}, could not load. Retry`
    if (!tile.selected) return name
    return tile.canEdit ? `${name}, selected. Edit` : `${name}, selected`
  })
</script>

<z-button
  class="wardrobe-tile"
  kind="plain"
  size="sm"
  data-tile={tile.id}
  data-selected={tile.selected ? '' : undefined}
  data-action={tile.isAction ? '' : undefined}
  aria-label={announced}
  aria-pressed={tile.selected}
  title={tile.description ?? tile.label}
  onclick={() => tile.onPick()}
>
  <span class="tile-body">
    <span class="tile-art" data-loading={!isSwatchless && !image ? '' : undefined}>
      {#if isSwatchless}
        <Icon name={tile.icon ?? 'Plus'} />
      {:else if image}
        <img src={image} alt="" draggable="false" />
      {/if}
      {#if tile.icon && !isSwatchless}<Icon name={tile.icon} />{/if}
      {#if tile.selected}<span class="tile-check"><Icon name="Check" /></span>{/if}
      {#if tile.isFavorite}<span class="tile-favorite"><Icon name="Star" /></span>{/if}
      {#if tile.value}<span class="tile-value">{tile.value}</span>{/if}
      {#if tile.failed}
        <span class="tile-overlay"><Icon name="Reset" />Retry</span>
      {:else if tile.selected && tile.canEdit}
        <span class="tile-edit"><Icon name="Edit" />Edit</span>
      {/if}
    </span>
    <span class="tile-name">{tile.label}</span>
  </span>
</z-button>
