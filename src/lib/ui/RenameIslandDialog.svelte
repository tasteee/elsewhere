<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-dialog'
  import '@tasteee/zest/z-field'
  import '@tasteee/zest/z-input'
  import { tick, untrack } from 'svelte'
  import { maxIslandNameLength } from '../api/elsewhereApi'
  import { findIsland, renameIsland, sessionState } from '../state/session.svelte'

  let dialogEl = $state<HTMLElement | null>(null)
  let inputEl = $state<HTMLElement | null>(null)
  let draft = $state('')
  let originalName = $state('')
  let isSaving = $state(false)
  // Shown in the field too, because the toast sits behind the open dialog.
  let saveError = $state('')

  let trimmed = $derived(draft.trim())
  let error = $derived.by(() => {
    if (trimmed === '') return 'Give your island a name.'
    if (trimmed.length > maxIslandNameLength) return `Keep it to ${maxIslandNameLength} characters.`
    return ''
  })
  let canSave = $derived(error === '' && trimmed !== originalName && !isSaving)

  // Fill and select the field each time the dialog opens.
  $effect(() => {
    const id = sessionState.renamingId
    if (!id) return
    untrack(async () => {
      originalName = findIsland(id)?.name ?? ''
      draft = originalName
      isSaving = false
      saveError = ''
      await tick()
      const field = inputEl?.shadowRoot?.querySelector('input')
      field?.focus()
      field?.select()
    })
  })

  const close = () => (sessionState.renamingId = null)

  // Backs up onclose: if that event is ever missed, the game keys must not stay paused.
  $effect(() => {
    const dialog = dialogEl
    if (!dialog) return
    const observer = new MutationObserver(() => {
      if (!dialog.hasAttribute('is-open')) close()
    })
    observer.observe(dialog, { attributeFilter: ['is-open'] })
    return () => observer.disconnect()
  })

  const save = async () => {
    const id = sessionState.renamingId
    if (!id || !canSave) return
    isSaving = true
    saveError = ''
    const wasSaved = await renameIsland(id, trimmed)
    isSaving = false
    const isStillOpen = sessionState.renamingId === id
    if (!isStillOpen) return
    if (wasSaved) return close()
    saveError = 'Could not save. Try again.'
  }

  const handleInput = (event: Event) => {
    draft = (event.currentTarget as HTMLElement & { value: string }).value
    saveError = ''
  }

  const handleKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.isComposing) return
    event.preventDefault()
    save()
  }
</script>

<z-dialog
  bind:this={dialogEl}
  class="rename-island"
  is-open={sessionState.renamingId !== null || undefined}
  heading="Rename island"
  size="sm"
  is-close-hidden
  onclose={close}
>
  <z-field label="Island name">
    <z-input
      bind:this={inputEl}
      value={draft}
      maxlength={maxIslandNameLength}
      autocomplete="off"
      custom-validity={error || saveError}
      oninput={handleInput}
      onkeydown={handleKeydown}
    ></z-input>
  </z-field>
  <z-button slot="footer" kind="soft" onclick={close}>Cancel</z-button>
  <z-button slot="footer" kind="solid" isDisabled={!canSave} isLoading={isSaving} onclick={save}>
    Save
  </z-button>
</z-dialog>

<style>
  z-dialog::part(footer) {
    justify-content: flex-end;
    gap: var(--space-2);
  }
  z-button {
    min-height: 2.5rem;
  }
  z-input {
    min-height: 2.5rem;
  }
  /* Phones: sit near the top so the on-screen keyboard never covers Save. */
  @media (pointer: coarse) and (max-width: 600px) {
    z-dialog::part(panel) {
      margin-block: max(var(--space-6), env(safe-area-inset-top)) auto;
    }
  }
</style>
