<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-popover'
  import '@tasteee/zest/z-separator'
  import { maxSavedLooks } from '../../engine/avatars/profile.js'
  import { wardrobeState } from '../../state/wardrobe.svelte'
  import Icon from '../Icon.svelte'
  import type { Tile } from './tiles'

  interface Props {
    tile: Tile
    thumbId: string
  }

  let { tile, thumbId }: Props = $props()

  let menuEl = $state<(HTMLElement & { isOpen?: boolean }) | null>(null)

  // The last good portrait stays up until its replacement is drawn.
  let image = $derived(wardrobeState.thumbs[thumbId]?.url)
  let isSwatchless = $derived(!tile.thumb || tile.isAction)
  let announced = $derived.by(() => {
    const name = tile.description ?? tile.label
    if (tile.failed) return `${name}, could not load. Retry`
    if (!tile.selected) return name
    return tile.canEdit ? `${name}, selected. Edit` : `${name}, selected`
  })

  // Attached directly: the rail listens on an ancestor and must never hijack corner triggers.
  const isolate = (node: HTMLElement) => {
    const stop = (event: Event) => event.stopPropagation()
    node.addEventListener('pointerdown', stop)
    return { destroy: () => node.removeEventListener('pointerdown', stop) }
  }

  const chooseMenu = (action: () => void) => {
    if (menuEl) menuEl.isOpen = false
    action()
  }
</script>

<div
  class="wardrobe-tile-wrap"
  data-selected={tile.selected ? '' : undefined}
  data-action={tile.isAction ? '' : undefined}
>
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
    oncontextmenu={(event: MouseEvent) => {
      if (!tile.look || !menuEl) return
      event.preventDefault()
      menuEl.isOpen = true
    }}
  >
    <span class="tile-body">
      <span class="tile-art" data-loading={!isSwatchless && !image ? '' : undefined}>
        {#if isSwatchless}
          <Icon name={tile.icon ?? 'Plus'} />
        {:else if image}
          <img src={image} alt="" draggable="false" />
        {/if}
        {#if tile.icon && !isSwatchless}<Icon name={tile.icon} />{/if}
        {#if tile.isFavorite}
          <span class="tile-favorite" aria-hidden="true"><Icon name="Star" /></span>
        {/if}
        {#if tile.selected && !tile.look}
          {#if tile.canEdit}
            <span class="tile-check is-left" aria-hidden="true"><Icon name="Check" /></span>
            <span class="tile-palette" aria-hidden="true"><Icon name="Style" /></span>
          {:else}
            <span class="tile-check" aria-hidden="true"><Icon name="Check" /></span>
          {/if}
        {/if}
        {#if tile.value}<span class="tile-value">{tile.value}</span>{/if}
        {#if tile.failed}
          <span class="tile-overlay"><Icon name="Reset" />Retry</span>
        {/if}
      </span>
      <span class="tile-name">{tile.label}</span>
    </span>
  </z-button>

  {#if tile.canRemove && tile.onRemove}
    <span class="tile-corner" use:isolate>
      <z-button
        class="tile-corner-btn"
        kind="soft"
        size="xs"
        is-icon
        aria-label="Unequip {tile.label}"
        title="Unequip"
        onclick={(e: Event) => {
          e.stopPropagation()
          tile.onRemove?.()
        }}
      >
        <Icon name="Clear" />
      </z-button>
    </span>
  {:else if tile.look}
    {@const look = tile.look}
    <z-popover class="tile-look-menu" bind:this={menuEl} placement="top-end">
      <span slot="trigger" class="tile-corner" use:isolate>
        <z-button
          class="tile-corner-btn"
          kind="soft"
          size="xs"
          is-icon
          aria-label="Manage {look.name}"
          title="Options"
        >
          <Icon name="Scene" />
        </z-button>
      </span>
      <div class="look-menu-actions" role="group" aria-label="Manage {look.name}">
        <z-button kind="ghost" is-full-width onclick={() => chooseMenu(() => wardrobeState.onUpdateLook(look.id, 'appearance'))}>
          <span class="menu-action"><Icon name="Save" /><span>Update</span></span>
        </z-button>
        <z-button kind="ghost" is-full-width onclick={() => chooseMenu(() => (wardrobeState.renameLookId = look.id))}>
          <span class="menu-action"><Icon name="Edit" /><span>Rename</span></span>
        </z-button>
        <z-button
          kind="ghost"
          is-full-width
          isDisabled={(wardrobeState.profile?.looks.length ?? 0) >= maxSavedLooks}
          onclick={() => chooseMenu(() => wardrobeState.onDuplicateLook(look.id))}
        >
          <span class="menu-action"><Icon name="Copy" /><span>Duplicate</span></span>
        </z-button>
        <z-button kind="ghost" is-full-width onclick={() => chooseMenu(() => wardrobeState.onUpdateLook(look.id, { isFavorite: !look.isFavorite }))}>
          <span class="menu-action">
            <Icon name="Star" class={look.isFavorite ? 'is-filled' : ''} />
            <span>{look.isFavorite ? 'Unfavorite' : 'Favorite'}</span>
          </span>
        </z-button>
        <z-separator></z-separator>
        <z-button kind="ghost" tone="danger" is-full-width onclick={() => chooseMenu(() => wardrobeState.onRemoveLook(look.id))}>
          <span class="menu-action"><Icon name="Remove" /><span>Delete</span></span>
        </z-button>
      </div>
    </z-popover>
  {/if}
</div>
