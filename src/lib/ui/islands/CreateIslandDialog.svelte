<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-dialog'
  import '@tasteee/zest/z-field'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-toggle-button-group'
  import '@tasteee/zest/z-toggle-button-group-item'
  import { tick, untrack } from 'svelte'
  import { maxIslandNameLength, type IslandVisibilityT } from '../../api/elsewhereApi'
  import { createNewIsland } from '../../state/session.svelte'
  import Icon from '../Icon.svelte'

  interface Props {
    isOpen: boolean
    onclose: () => void
  }

  let { isOpen, onclose }: Props = $props()
  let inputEl = $state<HTMLElement | null>(null)
  let draft = $state('')
  let visibility = $state<IslandVisibilityT>('private')
  let isTouched = $state(false)
  let isCreating = $state(false)
  // Shown in the field, because a toast would sit behind the open dialog.
  let createError = $state('')

  let trimmed = $derived(draft.trim())
  let nameError = $derived.by(() => {
    if (trimmed === '') return 'Give your island a name.'
    if (trimmed.length > maxIslandNameLength) return `Keep it to ${maxIslandNameLength} characters.`
    return ''
  })

  // Start clean and focus the field each time the dialog opens.
  $effect(() => {
    if (!isOpen) return
    untrack(async () => {
      draft = ''
      visibility = 'private'
      isTouched = false
      isCreating = false
      createError = ''
      await tick()
      inputEl?.shadowRoot?.querySelector('input')?.focus()
    })
  })

  const create = async () => {
    isTouched = true
    if (nameError || isCreating) return
    isCreating = true
    createError = await createNewIsland(trimmed, visibility)
    isCreating = false
    if (!createError) onclose()
  }

  const handleInput = (event: Event) => {
    draft = (event.currentTarget as HTMLElement & { value: string }).value
    isTouched = true
    createError = ''
  }

  const handleKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.isComposing) return
    event.preventDefault()
    create()
  }

  const handleVisibility = (event: Event) => {
    const group = event.currentTarget as HTMLElement & { value?: string[] }
    const picked = (event as CustomEvent<{ value?: IslandVisibilityT }>).detail?.value
    if (picked) visibility = picked
    // Pressing the active choice again must not leave the group empty.
    queueMicrotask(() => (group.value = [visibility]))
  }
</script>

<z-dialog
  is-open={isOpen || undefined}
  heading="Create new island"
  size="sm"
  is-close-hidden
  {onclose}
>
  <div class="fields">
    <z-field label="Island name">
      <z-input
        bind:this={inputEl}
        value={draft}
        placeholder="Pine Cove"
        maxlength={maxIslandNameLength}
        autocomplete="off"
        custom-validity={(isTouched && nameError) || createError}
        oninput={handleInput}
        onkeydown={handleKeydown}
      ></z-input>
    </z-field>
    <z-toggle-button-group
      aria-label="Island visibility"
      kind="outline"
      columns={2}
      value={[visibility]}
      onchange={handleVisibility}
    >
      <z-toggle-button-group-item value="private">
        <span class="choice island-glyph"><Icon name="Lock" /> Private</span>
      </z-toggle-button-group-item>
      <z-toggle-button-group-item value="public">
        <span class="choice island-glyph"><Icon name="Globe" /> Public</span>
      </z-toggle-button-group-item>
    </z-toggle-button-group>
  </div>
  <z-button slot="footer" kind="soft" onclick={onclose}>Cancel</z-button>
  <z-button slot="footer" kind="solid" isLoading={isCreating} onclick={create}>Create</z-button>
</z-dialog>

<style>
  z-dialog::part(footer) {
    justify-content: flex-end;
    gap: var(--space-2);
  }
  .fields {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  z-button,
  z-input {
    min-height: 2.5rem;
  }
  z-toggle-button-group {
    width: 100%;
    --z-toggle-button-group-gap: var(--space-1);
  }
  z-toggle-button-group-item {
    --z-toggle-button-height: 2.5rem;
    --z-toggle-button-min-width: 0;
    --z-toggle-button-border: var(--border-default);
  }
  .choice {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  /* Phones: sit near the top so the on-screen keyboard never covers Create. */
  @media (pointer: coarse) and (max-width: 600px) {
    z-dialog::part(panel) {
      margin-block: max(var(--space-6), env(safe-area-inset-top)) auto;
    }
  }
</style>
