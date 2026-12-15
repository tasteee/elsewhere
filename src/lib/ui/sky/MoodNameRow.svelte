<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import { flushSync } from 'svelte'
  import { atmosphereState } from '../../state/atmosphere.svelte'
  import Icon from '../Icon.svelte'

  interface Props {
    onsaved: () => void
    onclose: () => void
  }

  let { onsaved, onclose }: Props = $props()

  /** The saved mood being renamed, or null when saving a new one. */
  let from = $state<string | null>(null)
  let name = $state('')
  let failure = $state('')
  let nameInput = $state<HTMLElement>()

  let check = $derived(atmosphereState.checkMoodName(name, from))
  let message = $derived(failure || check.problem || (check.isReplace ? 'Overwrites existing mood' : ''))
  let commitLabel = $derived.by(() => {
    if (from !== null) return 'Rename'
    return check.isReplace ? 'Replace' : 'Save'
  })

  /** Call from within the tap, or mobile browsers keep the keyboard closed. */
  export const open = (renaming: string | null) => {
    from = renaming
    name = renaming ?? ''
    failure = ''
    flushSync()
    nameInput?.focus()
    if (renaming === null) return
    // The field renders its new value a frame later.
    requestAnimationFrame(() => nameInput?.shadowRoot?.querySelector('input')?.select())
  }

  const commit = () => {
    if (!check.canSubmit) return
    failure = from === null ? atmosphereState.saveMood(name) : atmosphereState.renameSavedMood(from, name)
    if (!failure) onsaved()
  }

  const handleInput = (event: Event) => {
    name = (event.currentTarget as HTMLElement & { value: string }).value
    failure = ''
  }

  // Typing a name must never reach the game's hotkeys. Escape is left to the tab.
  const handleKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return
    event.stopPropagation()
    if (event.key !== 'Enter' || event.isComposing) return
    event.preventDefault()
    commit()
  }
</script>

{#if message}<output class="message">{message}</output>{/if}
<z-input
  bind:this={nameInput}
  size="sm"
  placeholder="Mood name..."
  aria-label="Mood name"
  maxlength={40}
  value={name}
  oninput={handleInput}
  onkeydown={handleKey}
></z-input>
<z-button size="sm" kind="solid" isDisabled={!check.canSubmit} onclick={commit}>{commitLabel}</z-button>
<z-button
  size="sm"
  kind="ghost"
  is-icon
  aria-label={from === null ? 'Cancel saving mood' : 'Cancel renaming mood'}
  onclick={onclose}
>
  <Icon name="Clear" class="sky-glyph" />
</z-button>

<style>
  z-input {
    flex: 1;
    min-width: 0;
  }
  /* Out of flow, so a message never changes the panel's height. */
  .message {
    position: absolute;
    bottom: 100%;
    left: 0;
    font-size: var(--font-size-2xs);
    color: var(--text-secondary);
  }
</style>
