<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-color-picker'
  import '@tasteee/zest/z-color-swatch'
  import '@tasteee/zest/z-popover'
  import '@tasteee/zest/z-scroll-area'
  import '@tasteee/zest/z-status-dot'
  import '@tasteee/zest/z-tooltip'
  import { toaster } from '@tasteee/zest/z-toaster'
  import { flushSync, tick } from 'svelte'
  import { atmosphereState, type DeletedMoodT, type MoodCard } from '../../state/atmosphere.svelte'
  import { gameState } from '../../state/game.svelte'
  import Icon from '../Icon.svelte'
  import { rail } from '../rail'
  import MoodMenu from './MoodMenu.svelte'
  import MoodNameRow from './MoodNameRow.svelte'
  import SliderRow from './SliderRow.svelte'

  /** The footer's name row is showing: saving a new mood or renaming a saved one. */
  let isNaming = $state(false)
  let renaming = $state<string | null>(null)
  let nameRow = $state<ReturnType<typeof MoodNameRow>>()
  let saveTrigger = $state<HTMLElement>()
  let saveMenu = $state<(HTMLElement & { isOpen?: boolean }) | null>(null)
  let moodRow = $state<HTMLElement>()
  const menus: Record<string, ReturnType<typeof MoodMenu> | undefined> = {}
  // Opening the tab jumps to the active card; a freshly saved card glides into view.
  let revealBehavior: ScrollBehavior = 'auto'

  // Natural changes nothing, so intensity has nothing to act on until tinted.
  let isPlain = $derived(atmosphereState.moodId === 'natural' && !atmosphereState.isTinted)

  const glide = (): ScrollBehavior =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

  const startNaming = (from: string | null) => {
    if (saveMenu) saveMenu.isOpen = false
    renaming = from
    isNaming = true
    flushSync()
    nameRow?.open(from)
  }

  // Reset and save hide once the mood is clean, so focus moves to the selected card.
  const restoreFocus = () => {
    const target = atmosphereState.isMoodDirty
      ? saveTrigger
      : moodRow?.querySelector<HTMLElement>('[aria-pressed="true"]')
    target?.focus({ preventScroll: true })
  }

  const stopNaming = () => {
    isNaming = false
    flushSync()
    restoreFocus()
  }

  const handleSaved = () => {
    revealBehavior = glide()
    stopNaming()
  }

  // Escape cancels naming from anywhere in the tab, before it can close the studio.
  const handleEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !isNaming) return
    event.preventDefault()
    event.stopPropagation()
    stopNaming()
  }

  const update = (name: string) => {
    if (saveMenu) saveMenu.isOpen = false
    const problem = atmosphereState.updateSavedMood(name)
    toaster.show({ id: 'mood-saved', title: problem || `Updated "${name}"`, duration: 3000 })
    flushSync()
    restoreFocus()
  }

  const reset = () => {
    atmosphereState.resetMood()
    flushSync()
    restoreFocus()
  }

  const undoDelete = async (deleted: DeletedMoodT) => {
    revealBehavior = glide()
    if (!atmosphereState.restoreMood(deleted)) return
    await tick()
    moodRow
      ?.querySelector(`[data-mood="${CSS.escape('custom:' + deleted.name)}"]`)
      ?.scrollIntoView({ behavior: glide(), block: 'nearest', inline: 'nearest' })
  }

  const remove = (name: string) => {
    if (isNaming && renaming === name) stopNaming()
    const deleted = atmosphereState.deleteSavedMood(name)
    if (!deleted) return
    toaster.show({
      id: 'mood-deleted-' + name,
      title: `Deleted "${name}"`,
      duration: 5000,
      action: { label: 'Undo', onClick: () => undoDelete(deleted) }
    })
  }

  const handleContextMenu = (card: MoodCard, event: MouseEvent) => {
    if (!card.isCustom) return
    event.preventDefault()
    // Opening during the right-click itself lets its release dismiss the menu again.
    requestAnimationFrame(() => menus[card.id]?.open())
  }

  const tints = [
    { part: 'sky', label: 'Sky' },
    { part: 'light', label: 'Light' }
  ] as const

  const handleTint = (part: 'sky' | 'light', event: Event) => {
    const value = (event.currentTarget as HTMLElement & { value?: string }).value
    if (value) atmosphereState.setTint(part, value)
  }

  const reveal = (node: HTMLElement, isActive: boolean) => {
    if (!isActive) return
    requestAnimationFrame(() =>
      node.scrollIntoView({ behavior: revealBehavior, block: 'nearest', inline: 'nearest' })
    )
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="moods" onkeydown={handleEscape}>
  <div class="sky-group">
    <z-scroll-area use:rail class="mood-strip" direction="horizontal" scrollbar="hidden">
      <div class="mood-row" bind:this={moodRow} role="group" aria-label="Moods">
        {#each atmosphereState.moodCards as card (card.id)}
          {@const isActive = atmosphereState.moodId === card.id}
          {@const isEdited = isActive && atmosphereState.canUpdateMood}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div
            class="mood"
            data-mood={card.id}
            use:reveal={isActive}
            oncontextmenu={event => handleContextMenu(card, event)}
          >
            <button
              type="button"
              class="tile"
              aria-pressed={isActive}
              aria-label={isEdited ? `${card.label} (Unsaved changes)` : undefined}
              onclick={() => atmosphereState.setMood(card.id)}
            >
              <span class="art" style:--from={card.sky} style:--to={card.light}>
                <span class="name">{card.label}</span>
              </span>
            </button>
            {#if isEdited}
              <z-status-dot class="edited" aria-hidden="true"></z-status-dot>
            {/if}
            {#if card.isCustom}
              <MoodMenu
                bind:this={menus[card.id]}
                name={card.label}
                isSelected={isActive}
                canUpdate={isEdited}
                onupdate={() => update(card.label)}
                onrename={() => startNaming(card.label)}
                ondelete={() => remove(card.label)}
              />
            {/if}
          </div>
        {/each}
      </div>
    </z-scroll-area>
  </div>

  <div class="sky-group">
    <SliderRow
      label="Intensity"
      value={atmosphereState.moodStrength}
      isDisabled={isPlain}
      oninput={value => atmosphereState.setMoodStrength(value)}
    />
    <SliderRow
      label="Exposure"
      value={atmosphereState.lightStrength}
      min={0.4}
      max={1.6}
      hasDetent
      oninput={value => atmosphereState.setLightStrength(value)}
    />
  </div>

  <div class="footer">
    <div class="rest" class:is-hidden={isNaming}>
    <div class="tints" role="group" aria-label="Tints">
      {#each tints as tint}
        {@const color = tint.part === 'sky' ? atmosphereState.skyTint : atmosphereState.lightTint}
        <z-color-picker
          value={color}
          format="hex"
          placement="top-start"
          aria-label="{tint.label} tint"
          oninput={(e: Event) => handleTint(tint.part, e)}
          onchange={(e: Event) => handleTint(tint.part, e)}
        >
          <z-button slot="trigger" size="sm" kind="outline" aria-label="{tint.label} tint">
            <z-color-swatch slot="start" value={color} size="sm" is-round is-value-hidden aria-hidden="true"></z-color-swatch>
            <span>{tint.label}<span class="long">{' tint'}</span></span>
          </z-button>
        </z-color-picker>
      {/each}
    </div>
    <!-- Hidden rather than removed, so the footer never shifts on the first edit. -->
    <div class="actions" class:is-hidden={!atmosphereState.isMoodDirty}>
        <z-tooltip content={gameState.isMobile ? '' : 'Reset mood'}>
          <z-button size="sm" kind="ghost" is-icon aria-label="Reset mood" onclick={reset}>
            <Icon name="Reset" class="sky-glyph" />
          </z-button>
        </z-tooltip>
        {#if atmosphereState.canUpdateMood}
          {@const name = atmosphereState.activeMood?.label ?? ''}
          <z-popover class="save-menu" bind:this={saveMenu} placement="top-end">
            <z-button slot="trigger" bind:this={saveTrigger} size="sm" kind="ghost" is-icon aria-label="Save mood" title="Save mood">
              <Icon name="Save" class="sky-glyph" />
            </z-button>
            <div class="save-actions" role="group" aria-label="Save mood">
              <z-button kind="ghost" is-full-width onclick={() => update(name)}>
                <span class="update">Update "{name}"</span>
              </z-button>
              <z-button kind="ghost" is-full-width onclick={() => startNaming(null)}>Save as new…</z-button>
            </div>
          </z-popover>
        {:else}
          <z-tooltip content={gameState.isMobile ? '' : 'Save mood'} placement="top-end">
            <z-button bind:this={saveTrigger} size="sm" kind="ghost" is-icon aria-label="Save mood" onclick={() => startNaming(null)}>
              <Icon name="Save" class="sky-glyph" />
            </z-button>
          </z-tooltip>
        {/if}
      </div>
    </div>

    <div class="naming" class:is-hidden={!isNaming}>
      <MoodNameRow bind:this={nameRow} onsaved={handleSaved} onclose={stopNaming} />
    </div>
  </div>
</div>

<style>
  .moods {
    display: contents;
  }
  /* Bleed to the panel edge; the row's padding keeps the first card flush with the content. */
  .mood-strip {
    margin-inline: calc(-1 * var(--panel-pad));
  }
  .mood-row {
    display: flex;
    gap: var(--space-2);
    padding: var(--space-0-5) var(--panel-pad);
    width: max-content;
  }
  .mood {
    position: relative;
    scroll-margin-inline: var(--panel-pad);
  }
  button.tile {
    display: block;
    width: 76px;
    height: 56px;
    min-height: 0;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    flex: none;
  }
  button.tile[aria-pressed='true'] {
    border-color: var(--text-strong);
    box-shadow: inset 0 0 0 1px var(--text-strong);
  }
  .art {
    position: relative;
    display: flex;
    align-items: flex-end;
    width: 100%;
    height: 100%;
    background: linear-gradient(135deg, var(--from), var(--to));
  }
  /* A fixed dark scrim with white text reads over any sky color. */
  .art::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(transparent 35%, rgba(0, 0, 0, 0.58));
  }
  .name {
    position: relative;
    z-index: 1;
    width: 100%;
    padding: var(--space-0-5);
    color: #fff;
    font-size: var(--font-size-2xs);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .edited {
    position: absolute;
    top: var(--space-1);
    left: var(--space-1);
    --z-status-dot-color: var(--text-strong);
    pointer-events: none;
  }
  .save-menu {
    --z-popover-min-width: 11rem;
    --z-popover-max-width: min(16rem, calc(100vw - 1rem));
    --z-popover-padding: var(--space-1);
  }
  .save-actions {
    display: flex;
    flex-direction: column;
    text-align: left;
  }
  .save-actions z-button::part(base) {
    width: 100%;
    justify-content: flex-start;
  }
  .update {
    display: block;
    max-width: 13rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* The name row lies over the resting row, so the footer's height never changes. */
  .footer {
    position: relative;
  }
  .rest,
  .actions,
  .naming {
    transition: opacity 140ms var(--ease-enter);
  }
  .naming {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  /* Visibility waits for the fade out, and returns at once so focus can land. */
  .is-hidden {
    opacity: 0;
    visibility: hidden;
    transition:
      opacity 140ms var(--ease-enter),
      visibility 0s 140ms;
  }
  .rest,
  .tints,
  .actions {
    display: flex;
    gap: var(--space-2);
  }
  .actions {
    margin-left: auto;
  }
  .long {
    display: none;
  }
  /* Too narrow for one row: tints take their own two columns above the actions. */
  @media (max-width: 359px) {
    .rest {
      flex-direction: column;
    }
    .tints {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .tints z-color-picker,
    .tints z-color-picker::part(base) {
      display: grid;
      min-width: 0;
    }
    .tints z-button {
      width: 100%;
    }
    .long {
      display: inline;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .rest,
    .actions,
    .naming,
    .is-hidden {
      transition: none;
    }
  }
</style>
