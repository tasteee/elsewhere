<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-color-picker'
  import '@tasteee/zest/z-color-swatch'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-popover'
  import '@tasteee/zest/z-scroll-area'
  import { atmosphereState, type MoodCard } from '../../state/atmosphere.svelte'
  import Icon from '../Icon.svelte'
  import { rail } from '../rail'
  import SliderRow from './SliderRow.svelte'

  /** The inline name bar: saving a new mood or renaming a saved one. */
  let naming = $state<{ from: string | null } | null>(null)
  let name = $state('')
  let problem = $state('')
  let pendingDelete = $state('')

  // Natural changes nothing, so intensity has nothing to act on until tinted.
  let isPlain = $derived(atmosphereState.moodId === 'natural' && !atmosphereState.isTinted)

  const startNaming = (from: string | null) => {
    naming = { from }
    name = from ?? ''
    problem = ''
  }

  const commitName = () => {
    if (!naming) return
    problem = naming.from
      ? atmosphereState.renameSavedMood(naming.from, name)
      : atmosphereState.saveMood(name)
    if (!problem) naming = null
  }

  const handleNameKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      commitName()
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      naming = null
    }
  }

  const handleDelete = (card: MoodCard) => {
    if (pendingDelete !== card.id) {
      pendingDelete = card.id
      return
    }
    atmosphereState.deleteSavedMood(card.label)
    pendingDelete = ''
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
    if (isActive) requestAnimationFrame(() => node.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
  }
</script>

  <div class="sky-group">
    <z-scroll-area use:rail class="mood-strip" direction="horizontal" scrollbar="hidden">
      <div class="mood-row" role="group" aria-label="Moods">
        {#each atmosphereState.moodCards as card (card.id)}
          {@const isActive = atmosphereState.moodId === card.id}
          <div class="mood" use:reveal={isActive}>
            <button
              type="button"
              class="tile"
              aria-pressed={isActive}
              onclick={() => atmosphereState.setMood(card.id)}
            >
              <span class="art" style:--from={card.sky} style:--to={card.light}>
                <span class="name">{card.label}</span>
              </span>
            </button>
            {#if card.isCustom}
              <z-popover class="more" placement="bottom-end" ontoggle={() => (pendingDelete = '')}>
                <button slot="trigger" type="button" class="dots" aria-label="Edit {card.label}">⋯</button>
                <div class="menu">
                  <z-button size="sm" kind="ghost" onclick={() => startNaming(card.label)}>Rename</z-button>
                  <z-button size="sm" kind="ghost" tone="danger" onclick={() => handleDelete(card)}>
                    {pendingDelete === card.id ? 'Delete for good?' : 'Delete'}
                  </z-button>
                </div>
              </z-popover>
            {/if}
          </div>
        {/each}
      </div>
    </z-scroll-area>

    {#if naming}
      <div class="name-bar">
        <z-input
          size="sm"
          placeholder="Mood name"
          aria-label="Mood name"
          maxlength={40}
          value={name}
          oninput={(e: Event) => (name = (e.currentTarget as HTMLElement & { value: string }).value)}
          onkeydown={handleNameKey}
        ></z-input>
        <z-button size="sm" onclick={commitName}>{naming.from ? 'Rename' : 'Save'}</z-button>
        <z-button size="sm" kind="ghost" onclick={() => (naming = null)}>Cancel</z-button>
      </div>
      {#if problem}<output class="problem">{problem}</output>{/if}
    {/if}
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
    <div class="actions">
      <z-button size="sm" kind="outline" aria-label="Save this look as a mood" onclick={() => startNaming(null)}>
        <span slot="start"><Icon name="Plus" class="sky-glyph" /></span>
        Save
      </z-button>
      {#if atmosphereState.isMoodDirty}
        <z-button size="sm" kind="ghost" is-icon aria-label="Reset mood" title="Reset mood" onclick={atmosphereState.resetMood}>
          <Icon name="Reset" class="sky-glyph" />
        </z-button>
      {/if}
    </div>
  </div>

<style>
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
  .more {
    position: absolute;
    top: 0;
    right: 0;
    --z-popover-min-width: 8rem;
    --z-popover-padding: var(--space-1);
  }
  button.dots {
    width: 28px;
    height: 24px;
    min-height: 0;
    padding: 0;
    background: var(--surface-scrim);
  }
  @media (hover: hover) {
    .mood:not(:hover):not(:focus-within) .more {
      opacity: 0;
    }
  }
  .menu {
    display: flex;
    flex-direction: column;
  }
  .name-bar {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .name-bar z-input {
    flex: 1;
    min-width: 0;
  }
  .problem {
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }
  .footer,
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
    .footer {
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
</style>
