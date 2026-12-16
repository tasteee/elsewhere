<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-dialog'
  import '@tasteee/zest/z-alert-dialog'
  import { maxLookNameLength } from '../engine/avatars/profile.js'
  import { wardrobeState, wardrobeTabs, type SavedLook } from '../state/wardrobe.svelte'
  import EditorDock from './EditorDock.svelte'
  import Icon from './Icon.svelte'
  import WardrobeDetail from './wardrobe/WardrobeDetail.svelte'
  import WardrobeShelf from './wardrobe/WardrobeShelf.svelte'

  let rootEl = $state<HTMLDivElement | null>(null)
  let grabPoint: { id: number; y: number } | null = null
  let dragOffset = $state(0)
  let lookName = $state('')
  let lookScope = $state<'outfit' | 'full'>('outfit')
  let includesHair = $state(false)
  let renameDraft = $state('')

  let isPeek = $derived(wardrobeState.level === 'peek')
  let view = $derived(wardrobeState.detail ? `detail-${wardrobeState.detail.kind}` : wardrobeState.level)

  let renameTarget = $derived.by(() => {
    const id = wardrobeState.renameLookId
    if (!id) return undefined
    return (wardrobeState.profile?.looks as SavedLook[] | undefined)?.find(look => look.id === id)
  })

  $effect(() => {
    if (renameTarget) renameDraft = renameTarget.name
  })

  $effect(() => {
    if (!wardrobeState.notice) return
    const timer = setTimeout(() => (wardrobeState.notice = ''), 5000)
    return () => clearTimeout(timer)
  })

  // Returning from an editor puts focus back on the tile that opened it.
  let openedFrom = ''
  $effect(() => {
    if (wardrobeState.detail) return
    if (!openedFrom) return
    const id = openedFrom
    openedFrom = ''
    requestAnimationFrame(() => rootEl?.querySelector<HTMLElement>(`[data-tile="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }))
  })
  const rememberOrigin = (event: Event) => {
    const tile = (event.target as HTMLElement).closest<HTMLElement>('[data-tile]')
    if (tile) openedFrom = tile.dataset.tile ?? ''
  }

  const startGrip = (event: PointerEvent) => {
    if (grabPoint || event.button !== 0) return
    grabPoint = { id: event.pointerId, y: event.clientY }
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  const moveGrip = (event: PointerEvent) => {
    if (event.pointerId !== grabPoint?.id) return
    dragOffset = Math.max(-48, Math.min(48, event.clientY - grabPoint.y))
  }

  const finishGrip = (event: PointerEvent) => {
    if (event.pointerId !== grabPoint?.id) return
    const travel = event.clientY - grabPoint.y
    grabPoint = null
    dragOffset = 0
    if (event.type !== 'pointerup') return
    const levels = ['peek', 'browse', 'library'] as const
    const index = levels.indexOf(wardrobeState.level)
    if (Math.abs(travel) < 22) wardrobeState.level = index === 1 ? 'peek' : 'browse'
    else wardrobeState.level = levels[Math.min(2, Math.max(0, index + (travel < 0 ? 1 : -1)))]
    if (wardrobeState.level !== 'browse') wardrobeState.detail = null
  }

  const handleWindowKeyDown = (event: KeyboardEvent) => {
    if (!wardrobeState.isOpen || wardrobeState.isSaveDialogOpen || wardrobeState.renameLookId || wardrobeState.discardOpen || event.defaultPrevented) {
      return
    }
    if (rootEl?.querySelector('z-color-picker[is-open]')) return
    if (event.key === 'Escape') {
      event.preventDefault()
      wardrobeState.onBack()
      return
    }
    const target = event.target as HTMLElement | null
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'z' &&
      !target?.matches('input, z-input, z-color-picker')
    ) {
      event.preventDefault()
      if (event.shiftKey) wardrobeState.onRedo()
      else wardrobeState.onUndo()
      return
    }
    if (event.key === 'Tab' && rootEl) {
      const targets = rootEl.querySelectorAll('z-button:not([is-disabled]), z-slider, z-input, z-color-picker')
      const available = [...targets].filter(
        el => el.getClientRects().length > 0 && !el.closest('[inert]')
      ) as HTMLElement[]
      const edge = event.shiftKey ? available[0] : available.at(-1)
      if (document.activeElement !== edge) return
      event.preventDefault()
      const next = event.shiftKey ? available.at(-1) : available[0]
      next?.focus()
    }
  }

  const readValue = (event: Event): string =>
    String((event.currentTarget as HTMLElement & { value?: string }).value ?? '')

  const closeSaveDialog = () => {
    wardrobeState.isSaveDialogOpen = false
    lookName = ''
    lookScope = 'outfit'
    includesHair = false
  }

  const submitSave = (event: SubmitEvent) => {
    event.preventDefault()
    if (!lookName.trim()) return
    wardrobeState.onSaveLook(lookName, lookScope, includesHair)
    closeSaveDialog()
  }

  const closeRenameDialog = () => {
    wardrobeState.renameLookId = null
    renameDraft = ''
  }

  const submitRename = (event: SubmitEvent) => {
    event.preventDefault()
    const trimmed = renameDraft.trim().slice(0, maxLookNameLength)
    if (renameTarget && trimmed) wardrobeState.onUpdateLook(renameTarget.id, { name: trimmed })
    closeRenameDialog()
  }
</script>

<svelte:window onkeydown={handleWindowKeyDown} />

<div
  class="fitting-room"
  bind:this={rootEl}
  hidden={!wardrobeState.isOpen}
  role="dialog"
  aria-label="Wardrobe"
  aria-modal="true"
>
  <div class="fitting-stage" bind:this={wardrobeState.stageEl}></div>

  <!-- Top Bar (Locked Zones: Back | Undo/Redo | Apply) -->
  <div class="fitting-top" bind:this={wardrobeState.topEl}>
    <z-button
      class="stage-button fitting-leave"
      kind="ghost"
      size="sm"
      is-icon
      aria-label="Back"
      title="Back"
      onclick={() => wardrobeState.onBack()}
    >
      <Icon name="Back" />
    </z-button>

    <div class="pills fitting-history">
      <z-button kind="ghost" size="sm" is-icon aria-label="Undo" title="Undo" isDisabled={!wardrobeState.canUndo} onclick={() => wardrobeState.onUndo()}>
        <Icon name="Undo" />
      </z-button>
      <z-button kind="ghost" size="sm" is-icon aria-label="Redo" title="Redo" isDisabled={!wardrobeState.canRedo} onclick={() => wardrobeState.onRedo()}>
        <Icon name="Redo" />
      </z-button>
    </div>

    <z-button
      class="fitting-apply"
      kind="solid"
      size="sm"
      isDisabled={wardrobeState.isLoading || !wardrobeState.profile}
      onclick={() => wardrobeState.onApply()}
    >
      {wardrobeState.isDirty ? 'Apply' : 'Done'}
    </z-button>
  </div>

  <!-- Right-edge floating stage buttons (max 3) -->
  <div class="fitting-stage-tools" hidden={wardrobeState.level === 'library'}>
    <z-button class="stage-button" kind="ghost" size="sm" is-icon aria-label={wardrobeState.lightingLabel} title={wardrobeState.lightingLabel} onclick={() => wardrobeState.onCycleLighting()}>
      <Icon name="Studio light" />
    </z-button>
    <z-button class="stage-button" kind="ghost" size="sm" is-icon aria-label="Preview expression" title="Preview expression" onclick={() => wardrobeState.onReactPose()}>
      <Icon name="Studio pose" />
    </z-button>
    <z-button
      class="stage-button"
      kind="ghost"
      size="sm"
      is-icon
      hidden={!wardrobeState.hasHeadwear}
      aria-pressed={wardrobeState.isHeadwearHidden}
      aria-label={wardrobeState.isHeadwearHidden ? 'Show headwear' : 'Hide headwear'}
      title={wardrobeState.isHeadwearHidden ? 'Show headwear' : 'Hide headwear'}
      onclick={() => wardrobeState.onToggleHeadwear()}
    >
      <Icon name="Studio hat" />
    </z-button>
  </div>

  <!-- Studio sheet: Peek, Browse, Library (shared EditorDock shell) -->
  <EditorDock
    class="fitting-tray"
    bind:el={wardrobeState.trayEl}
    level={wardrobeState.level}
    {dragOffset}
  >
    {#snippet toasts()}
      <div class="fitting-toasts" aria-live="polite">
        {#if wardrobeState.notice}
          <div class="fitting-toast">
            <span>{wardrobeState.notice}</span>
            {#if wardrobeState.canUndo}
              <z-button
                class="toast-action"
                kind="ghost"
                size="sm"
                onclick={() => {
                  wardrobeState.notice = ''
                  wardrobeState.onUndo()
                }}>Undo</z-button
              >
            {/if}
          </div>
        {/if}
        {#if wardrobeState.statusText}
          <div class="fitting-toast">{wardrobeState.statusText}</div>
        {/if}
        {#if wardrobeState.showSessionFallback}
          <z-button class="fitting-session" kind="soft" size="sm" isDisabled={!wardrobeState.isDirty} onclick={() => wardrobeState.onApplySession()}>
            Wear for this session
          </z-button>
        {/if}
      </div>
    {/snippet}

    {#snippet grip()}
      <button
        type="button"
        class="dock-grip fitting-grip"
        aria-label={isPeek ? 'Show the wardrobe' : 'Hide the wardrobe'}
        aria-expanded={!isPeek}
        onpointerdown={startGrip}
        onpointermove={moveGrip}
        onpointerup={finishGrip}
        onpointercancel={finishGrip}
        onclick={(event: MouseEvent) => {
          if (event.detail === 0) wardrobeState.level = isPeek ? 'browse' : 'peek'
        }}
        onkeydown={(event: KeyboardEvent) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
          event.preventDefault()
          wardrobeState.level = event.key === 'ArrowUp' ? 'library' : 'peek'
        }}
      >
        <span class="grip-mark"></span>
      </button>
    {/snippet}

    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="fitting-panel" hidden={isPeek} onclickcapture={rememberOrigin}>
      {#if wardrobeState.profile && wardrobeState.catalog}
        {#key view}
          <div class="fitting-view">
            {#if wardrobeState.detail}
              <WardrobeDetail />
            {:else}
              <WardrobeShelf />
            {/if}
          </div>
        {/key}
      {:else}
        <div class="fitting-skeleton" aria-hidden="true">
          {#each { length: 5 } as _}<span></span>{/each}
        </div>
      {/if}
    </div>

    {#snippet dock()}
      <nav class="fitting-destinations" aria-label="Wardrobe sections">
        {#each wardrobeTabs as tab (tab.id)}
          <z-button
            class="destination"
            kind="ghost"
            size="sm"
            aria-pressed={wardrobeState.activeTab === tab.id}
            aria-expanded={wardrobeState.activeTab === tab.id ? !isPeek : undefined}
            onclick={() => wardrobeState.onSelectTab(tab.id)}
          >
            <span class="destination-body"><Icon name={tab.icon} />{tab.label}</span>
          </z-button>
        {/each}
      </nav>
    {/snippet}
  </EditorDock>

  <z-dialog class="fitting-save-dialog" heading="Save this look" size="sm" isOpen={wardrobeState.isSaveDialogOpen} onclose={closeSaveDialog}>
    <form onsubmit={submitSave}>
      <z-input
        aria-label="Look name"
        is-required
        placeholder="Name it"
        maxlength={maxLookNameLength}
        value={lookName}
        oninput={(e: Event) => (lookName = readValue(e))}
      ></z-input>
      <div class="save-scope" role="group" aria-label="What to save">
        <z-button class="wardrobe-chip" kind="soft" size="sm" aria-pressed={lookScope === 'outfit'} onclick={() => (lookScope = 'outfit')}>
          Outfit
        </z-button>
        <z-button class="wardrobe-chip" kind="soft" size="sm" aria-pressed={lookScope === 'full'} onclick={() => (lookScope = 'full')}>
          Full look
        </z-button>
      </div>
      {#if lookScope === 'outfit'}
        <z-button class="wardrobe-chip hair-toggle" kind="ghost" size="sm" aria-pressed={includesHair} onclick={() => (includesHair = !includesHair)}>
          <span class="tick" aria-hidden="true">{#if includesHair}<Icon name="Check" />{/if}</span>
          Include hair
        </z-button>
      {/if}
      <p class="save-summary">
        {#if lookScope === 'full'}
          Wearing it changes clothes, underwear, colors, hair, face, skin and body.
        {:else}
          Wearing it changes clothes, their colors and underwear{includesHair ? ', plus hair' : ''}. Your face and body stay as they are.
        {/if}
      </p>
      <div class="fitting-dialog-actions">
        <z-button kind="ghost" size="sm" onclick={closeSaveDialog}>Cancel</z-button>
        <z-button kind="solid" size="sm" type="submit" isDisabled={!lookName.trim()}>Save</z-button>
      </div>
    </form>
  </z-dialog>

  <z-dialog class="fitting-save-dialog" heading="Rename look" size="sm" isOpen={Boolean(renameTarget)} onclose={closeRenameDialog}>
    <form onsubmit={submitRename}>
      <z-input
        aria-label="Look name"
        is-required
        placeholder="Name it"
        maxlength={maxLookNameLength}
        value={renameDraft}
        oninput={(e: Event) => (renameDraft = readValue(e))}
      ></z-input>
      <div class="fitting-dialog-actions">
        <z-button kind="ghost" size="sm" onclick={closeRenameDialog}>Cancel</z-button>
        <z-button kind="solid" size="sm" type="submit" isDisabled={!renameDraft.trim()}>Rename</z-button>
      </div>
    </form>
  </z-dialog>

  <z-alert-dialog
    heading="Discard unsaved changes?"
    confirm-label="Discard"
    cancel-label="Keep editing"
    size="sm"
    tone="danger"
    isOpen={wardrobeState.discardOpen}
    onconfirm={() => wardrobeState.onConfirmDiscard()}
    oncancel={() => (wardrobeState.discardOpen = false)}
  ></z-alert-dialog>
</div>
