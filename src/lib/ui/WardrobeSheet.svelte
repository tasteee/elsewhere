<script lang="ts">
  import { rail } from './rail'
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-tabs'
  import '@tasteee/zest/z-color-swatch'
  import '@tasteee/zest/z-input'
  import '@tasteee/zest/z-dialog'
  import '@tasteee/zest/z-alert-dialog'
  import {
    clothingCategories,
    dyeColors,
    eyeColors,
    faceSections,
    hairColors,
    hairSections,
    hairThumbnails,
    lookSections,
    patternLabels,
    skinTones,
    underwearColors,
    underwearParts,
    wardrobeState,
    wardrobeTabs,
    type DrawerLevel,
    type WardrobePreset,
    type WardrobeTab
  } from '../state/wardrobe.svelte'
  import {
    clothingSlots,
    defaultUnderwear,
    getWornSlots,
    optionalSlots,
    underwearPatterns
  } from '../engine/avatars/wardrobe.js'
  import { getFrontChoices, getHairPortrait, getHairStyle } from '../engine/avatars/hair.js'
  import { maxLookNameLength, maxSavedLooks } from '../engine/avatars/profile.js'
  import { eyeShapes, eyeTilt, shapeControls } from '../engine/avatars/shapes.js'
  import Icon from './Icon.svelte'
  import WardrobeSwatches from './WardrobeSwatches.svelte'
  import WardrobeRange from './WardrobeRange.svelte'

  const lookbookColumns = 5
  const faceKeys = new Set(['FaceWidth', 'Chin'])
  const drawerLevels: DrawerLevel[] = ['peek', 'normal', 'expanded']

  const getChannelLabel = (role: string) =>
    role.replaceAll('_', ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2')

  let rootEl = $state<HTMLDivElement | null>(null)
  let tabRowEl = $state<(HTMLElement & { tabs?: { value: string; label: string }[]; value?: string }) | null>(null)
  let panelEl = $state<HTMLDivElement | null>(null)
  let grabEl = $state<HTMLElement | null>(null)
  let lookNameInput = $state('')
  let grabPoint: { id: number; y: number; height: number } | null = null

  let profile = $derived.by(() => {
    void wardrobeState.revision
    return wardrobeState.profile
  })

  let chosenHair = $derived(profile?.active.slots.hair)
  let studioStyle = $derived(getHairStyle(chosenHair))
  let studioFronts = $derived(getFrontChoices(chosenHair))
  let availableHairSections = $derived(hairSections.filter(section =>
    section.id !== 'fringe' || !studioStyle || studioFronts.length > 0
  ))
  let chosenFront = $derived(profile?.active.slots.fringe)
  let preferredFront = $derived(studioFronts.find(front => front.preference === chosenFront)
    ?? studioFronts.find(front => front.id === studioStyle?.defaultFront))
  let hairSection = $derived(availableHairSections.some(section => section.id === wardrobeState.hairSection)
    ? wardrobeState.hairSection : 'style')
  let wornSlots = $derived(profile ? getWornSlots(profile.active.slots) : {})
  let underwear = $derived(profile?.active?.underwear ?? { ...defaultUnderwear })
  let shapes = $derived<Record<string, number>>(profile?.active?.shapes ?? {})
  let colors = $derived<Record<string, string>>(profile?.active?.colors ?? {})
  let savedLooks = $derived<any[]>(profile?.looks ?? [])
  let isPeek = $derived(wardrobeState.drawerLevel === 'peek')
  let activeDyeRole = $derived(
    wardrobeState.dyeRoles.find(r => r.role === wardrobeState.dyeChannel) ?? null
  )
  let currentClothesMeta = $derived(
    clothingCategories.find(c => c.id === wardrobeState.clothesCategory)
  )
  let faceShapeControls = $derived(shapeControls.filter((c: any) => faceKeys.has(c.key)))
  let bodyShapeControls = $derived(shapeControls.filter((c: any) => !faceKeys.has(c.key)))

  $effect(() => {
    if (!tabRowEl) return
    tabRowEl.tabs = wardrobeTabs.map(t => ({ value: t.id, label: t.label }))
    tabRowEl.value = wardrobeState.activeTab
  })

  const getPresetIndex = (presetId?: string): number =>
    wardrobeState.catalog?.presets.findIndex(p => p.id === presetId) ?? 0

  const isLookSelected = (preset: WardrobePreset): boolean => {
    if (!profile) return false
    return clothingSlots.every(slot => (preset.slots[slot] ?? null) === (wornSlots[slot] ?? null))
  }

  const setDrawer = (level: DrawerLevel) => {
    wardrobeState.drawerLevel = level
    queueMicrotask(() => wardrobeState.onResize())
  }

  const startDrawer = (event: PointerEvent) => {
    if (grabPoint || event.button !== 0 || !wardrobeState.trayEl) return
    grabPoint = {
      id: event.pointerId,
      y: event.clientY,
      height: wardrobeState.trayEl.offsetHeight
    }
    grabEl?.setPointerCapture(event.pointerId)
  }

  const moveDrawer = (event: PointerEvent) => {
    if (event.pointerId !== grabPoint?.id || !wardrobeState.trayEl) return
    const travel = grabPoint.y - event.clientY
    const minimum = Math.max(42, window.innerHeight * 0.08)
    const maximum = window.innerHeight * 0.56
    const h = Math.max(minimum, Math.min(maximum, grabPoint.height + travel))
    wardrobeState.trayEl.style.setProperty('--drawer-drag-height', `${h}px`)
    wardrobeState.onResize()
  }

  const resetDrawerDrag = () => {
    grabPoint = null
    wardrobeState.trayEl?.style.removeProperty('--drawer-drag-height')
  }

  const finishDrawer = (event: PointerEvent) => {
    if (event.pointerId !== grabPoint?.id) return
    const travel = event.clientY - grabPoint.y
    resetDrawerDrag()
    const index = drawerLevels.indexOf(wardrobeState.drawerLevel)
    if (Math.abs(travel) < 22) {
      setDrawer(index === 1 ? 'peek' : 'normal')
      return
    }
    const direction = travel < 0 ? 1 : -1
    const next = Math.min(2, Math.max(0, index + direction))
    setDrawer(drawerLevels[next])
  }

  const handleWindowKeyDown = (event: KeyboardEvent) => {
    if (!wardrobeState.isOpen || wardrobeState.nameDialogOpen || wardrobeState.discardOpen || event.defaultPrevented) {
      return
    }
    if (panelEl?.querySelector('z-color-picker[is-open]')) return
    if (event.key === 'Escape') {
      event.preventDefault()
      wardrobeState.onClose()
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
      const targets = rootEl.querySelectorAll(
        'z-button:not([is-disabled]), z-tabs, z-slider, z-color-picker'
      )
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

  const handleSaveLookSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    const trimmed = lookNameInput.trim()
    if (!trimmed) return
    wardrobeState.nameDialogOpen = false
    lookNameInput = ''
    wardrobeState.onSaveNamedLook(trimmed)
  }

  const readZInputValue = (event: Event): string =>
    String((event.currentTarget as HTMLElement & { value?: string }).value ?? '')
</script>

<svelte:window
  onkeydown={handleWindowKeyDown}
  onpointercancel={() => {
    if (grabPoint) {
      resetDrawerDrag()
      wardrobeState.onResize()
    }
  }}
/>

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
      class="fitting-back-button"
      kind="ghost"
      size="sm"
      is-icon
      aria-label="Back to the island"
      title="Back to the island"
      onclick={() => wardrobeState.onClose()}
    >
      <Icon name="Back" />
    </z-button>

    <div class="pills fitting-history">
      <z-button
        kind="ghost"
        size="sm"
        is-icon
        aria-label="Undo"
        title="Undo"
        isDisabled={!wardrobeState.canUndo}
        onclick={() => wardrobeState.onUndo()}
      >
        <Icon name="Undo" />
      </z-button>
      <z-button
        kind="ghost"
        size="sm"
        is-icon
        aria-label="Redo"
        title="Redo"
        isDisabled={!wardrobeState.canRedo}
        onclick={() => wardrobeState.onRedo()}
      >
        <Icon name="Redo" />
      </z-button>
    </div>

    <z-button
      class="fitting-apply"
      kind="solid"
      size="sm"
      isDisabled={wardrobeState.isLoading}
      onclick={() => wardrobeState.onApply()}
    >
      {wardrobeState.isDirty ? 'Apply' : 'Done'}
    </z-button>
  </div>

  <!-- Right-edge floating stage buttons (max 3) -->
  <div class="fitting-stage-tools">
    <z-button
      kind="ghost"
      size="sm"
      is-icon
      aria-label={wardrobeState.lightingLabel}
      title={wardrobeState.lightingLabel}
      onclick={() => wardrobeState.onCycleLighting()}
    >
      <Icon name="Studio light" />
    </z-button>
    <z-button
      kind="ghost"
      size="sm"
      is-icon
      aria-label="Preview expression"
      title="Preview expression"
      isDisabled={wardrobeState.isLoading}
      onclick={() => wardrobeState.onReactPose()}
    >
      <Icon name="Studio pose" />
    </z-button>
    <z-button
      kind="ghost"
      size="sm"
      is-icon
      hidden={!wardrobeState.hasHeadwear}
      isDisabled={wardrobeState.isLoading}
      aria-pressed={wardrobeState.isHeadwearHidden}
      aria-label={wardrobeState.isHeadwearHidden ? 'Show headwear' : 'Hide headwear'}
      title={wardrobeState.isHeadwearHidden ? 'Show headwear' : 'Hide headwear'}
      onclick={() => wardrobeState.onToggleHeadwear()}
    >
      <Icon name="Studio hat" />
    </z-button>
  </div>

  <!-- Collapsible 3-detent studio sheet -->
  <div class="fitting-tray" bind:this={wardrobeState.trayEl} data-level={wardrobeState.drawerLevel}>
    <z-button
      class="fitting-grab"
      bind:this={grabEl}
      kind="ghost"
      size="sm"
      aria-label="Resize wardrobe drawer"
      aria-expanded={!isPeek}
      onpointerdown={startDrawer}
      onpointermove={moveDrawer}
      onpointerup={finishDrawer}
      onclick={(event: MouseEvent) => {
        if (event.detail !== 0) return
        setDrawer(wardrobeState.drawerLevel === 'normal' ? 'peek' : 'normal')
      }}
      onkeydown={(event: KeyboardEvent) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        setDrawer(event.key === 'ArrowUp' ? 'expanded' : 'peek')
      }}
    >
      <span class="fitting-grab-mark"></span>
    </z-button>

    <z-tabs
      class="fitting-tabs"
      bind:this={tabRowEl}
      kind="pill"
      aria-label="Wardrobe categories"
      hidden={isPeek}
      inert={wardrobeState.isLoading}
      onchange={(event: Event) => {
        const value = (event as CustomEvent<{ value?: WardrobeTab }>).detail?.value
        if (value) {
          if (panelEl) panelEl.scrollTop = 0
          wardrobeState.onSelectTab(value)
        }
      }}
    ></z-tabs>

    <div
      class="fitting-panel"
      bind:this={panelEl}
      hidden={isPeek}
      inert={wardrobeState.isLoading && !wardrobeState.isSwitchingHair}
    >
      {#if profile && wardrobeState.catalog}
        <!-- LOOKS -->
        {#if wardrobeState.activeTab === 'looks'}
          <div class="fitting-colors">
            <div use:rail class="fitting-strip fitting-segments">
              {#each lookSections as sec}
                <z-button
                  class="fitting-chip"
                  kind="ghost"
                  size="sm"
                  aria-pressed={wardrobeState.looksSection === sec.id}
                  onclick={() => (wardrobeState.looksSection = sec.id)}
                >
                  {sec.label}
                </z-button>
              {/each}
              {#if wardrobeState.looksSection === 'presets'}
                <z-button
                  class="fitting-chip"
                  kind="ghost"
                  size="sm"
                  aria-pressed={wardrobeState.includesPresetAppearance}
                  onclick={() =>
                    (wardrobeState.includesPresetAppearance = !wardrobeState.includesPresetAppearance)}
                >
                  Include hair & colors
                </z-button>
              {/if}
            </div>

            {#if wardrobeState.looksSection === 'presets'}
              <div use:rail class="fitting-looks">
                {#each wardrobeState.catalog.presets as preset, index (preset.id)}
                  {@const selected = isLookSelected(preset)}
                  <z-button
                    class="fitting-look-card {selected ? 'isSelected' : ''}"
                    kind="plain"
                    size="sm"
                    data-column={index % lookbookColumns}
                    data-row={Math.floor(index / lookbookColumns)}
                    data-crop="look"
                    aria-pressed={selected}
                    onclick={() => wardrobeState.onChooseLook(preset)}
                  >
                    <span class="fitting-look-picture" aria-hidden="true"></span>
                    <span class="fitting-look-name">{preset.label}</span>
                  </z-button>
                {/each}
              </div>
            {:else}
              <div use:rail class="fitting-looks">
                <z-button
                  class="fitting-look-card isEmpty"
                  kind="plain"
                  size="sm"
                  isDisabled={savedLooks.length >= maxSavedLooks}
                  onclick={() => {
                    lookNameInput = ''
                    wardrobeState.nameDialogOpen = true
                  }}
                >
                  <span class="fitting-look-picture" aria-hidden="true"></span>
                  <span class="fitting-look-name">+ Save Current</span>
                </z-button>
                {#each savedLooks as look (look.id)}
                  <div class="fitting-saved-card">
                    <z-button
                      class="fitting-look-card isEmpty"
                      kind="plain"
                      size="sm"
                      onclick={() => wardrobeState.onLoadSavedLook(look.appearance)}
                    >
                      <span class="fitting-look-picture" aria-hidden="true"></span>
                      <span class="fitting-look-name">{look.name}</span>
                    </z-button>
                    <z-button
                      kind="ghost"
                      size="sm"
                      is-icon
                      aria-label="Remove {look.name}"
                      title="Remove {look.name}"
                      onclick={() => wardrobeState.onRemoveNamedLook(look.id)}
                    >
                      <Icon name="Clear" />
                    </z-button>
                  </div>
                {/each}
              </div>
            {/if}
          </div>

        <!-- FACE -->
        {:else if wardrobeState.activeTab === 'face'}
          <div class="fitting-colors">
            <div use:rail class="fitting-strip fitting-segments">
              {#each faceSections as sec}
                <z-button
                  class="fitting-chip"
                  kind="ghost"
                  size="sm"
                  aria-pressed={wardrobeState.faceSection === sec.id}
                  onclick={() => (wardrobeState.faceSection = sec.id)}
                >
                  {sec.label}
                </z-button>
              {/each}
            </div>

            {#if wardrobeState.faceSection === 'eyes'}
              <div class="fitting-group-title">Eye shape</div>
              <div use:rail class="fitting-strip">
                {#each eyeShapes as preset (preset.label)}
                  {@const selected =
                    preset.Almond === (shapes.Almond ?? 0) &&
                    preset.Upturn === (shapes.Upturn ?? 0)}
                  <z-button
                    class="fitting-chip"
                    kind="ghost"
                    size="sm"
                    aria-pressed={selected}
                    onclick={() => wardrobeState.onChooseEyeShape(preset)}
                  >
                    {preset.label}
                  </z-button>
                {/each}
              </div>
              <WardrobeRange
                label={eyeTilt.label}
                min={eyeTilt.min ?? 0}
                max={eyeTilt.max}
                value={shapes[eyeTilt.key] ?? 0}
                onPreview={v => wardrobeState.onPreviewShape(eyeTilt.key, v)}
                onCommit={() => wardrobeState.onCommitEdit()}
              />
              <div class="fitting-group-title">Eye color</div>
              <WardrobeSwatches
                colors={eyeColors}
                current={colors.iris ?? eyeColors[0]}
                onPreview={hex => wardrobeState.onPreviewAppearanceColor('iris', hex)}
                onCommit={() => wardrobeState.onCommitEdit()}
              />
            {:else if wardrobeState.faceSection === 'features'}
              {#each faceShapeControls as control (control.key)}
                <WardrobeRange
                  label={control.label}
                  min={('min' in control ? Number(control.min) : 0)}
                  max={control.max}
                  value={shapes[control.key] ?? 0}
                  onPreview={v => wardrobeState.onPreviewShape(control.key, v)}
                  onCommit={() => wardrobeState.onCommitEdit()}
                />
              {/each}
              <z-button
                class="fitting-reset-link"
                kind="plain"
                size="sm"
                onclick={() => wardrobeState.onResetShapes(faceShapeControls.map((c: any) => c.key))}
              >
                Reset all
              </z-button>
            {:else}
              <WardrobeSwatches
                colors={skinTones}
                current={colors.skin ?? skinTones[0]}
                onPreview={hex => wardrobeState.onPreviewAppearanceColor('skin', hex)}
                onCommit={() => wardrobeState.onCommitEdit()}
              />
            {/if}
          </div>

        <!-- HAIR -->
        {:else if wardrobeState.activeTab === 'hair'}
          <div class="fitting-colors">
            <div use:rail class="fitting-strip fitting-segments">
              {#each availableHairSections as sec}
                <z-button
                  class="fitting-chip"
                  kind="ghost"
                  size="sm"
                  isDisabled={wardrobeState.isLoading}
                  aria-pressed={hairSection === sec.id}
                  onclick={() => (wardrobeState.hairSection = sec.id)}
                >
                  {sec.label}
                </z-button>
              {/each}
            </div>

            {#if hairSection === 'color'}
              <WardrobeSwatches
                colors={hairColors}
                current={colors.hair ?? hairColors[0]}
                onPreview={hex => wardrobeState.onPreviewAppearanceColor('hair', hex)}
                onCommit={() => wardrobeState.onCommitEdit()}
              />
            {:else}
              {@const slot = hairSection === 'style' ? 'hair' : 'fringe'}
              {@const useStudioFronts = slot === 'fringe' && studioStyle}
              {@const items = useStudioFronts
                ? studioFronts.map(front => ({ id: front.preference, label: front.label, presetId: undefined }))
                : wardrobeState.itemIndex[slot] ?? []}
              <div use:rail class="fitting-looks">
                {#each items as item (item.id)}
                  {@const portrait = slot === 'hair' ? getHairStyle(item.id)
                    : studioFronts.find(front => front.preference === item.id)}
                  {@const presetIndex = getPresetIndex(item.presetId)}
                  {@const hairIndex = hairThumbnails.indexOf(item.id)}
                  {@const selected = (slot === 'hair' ? chosenHair
                    : useStudioFronts ? preferredFront?.preference : chosenFront) === item.id}
                  <z-button
                    class="fitting-look-card {portrait ? 'hasPortrait' : ''} {selected ? 'isSelected' : ''}"
                    kind="plain"
                    size="sm"
                    data-column={presetIndex % lookbookColumns}
                    data-row={Math.floor(presetIndex / lookbookColumns)}
                    data-crop={portrait ? undefined : 'hair'}
                    aria-label={selected ? `${item.label}, selected` : item.label}
                    title={item.label}
                    style:--hair-tile={hairIndex >= 0 ? hairIndex : undefined}
                    aria-pressed={selected}
                    onclick={() => wardrobeState.onChooseItem(slot, item.id)}
                  >
                    {#if portrait}
                      <img class="fitting-look-picture" src={getHairPortrait(portrait)} alt="" draggable="false" />
                    {:else}
                      <span class="fitting-look-picture" aria-hidden="true"></span>
                      <span class="fitting-look-name">{item.label}</span>
                    {/if}
                  </z-button>
                {/each}
              </div>
            {/if}
          </div>

        <!-- BODY -->
        {:else if wardrobeState.activeTab === 'body'}
          <div class="fitting-colors">
            {#each bodyShapeControls as control (control.key)}
              <WardrobeRange
                label={control.label}
                min={('min' in control ? Number(control.min) : 0)}
                max={control.max}
                value={shapes[control.key] ?? 0}
                onPreview={v => wardrobeState.onPreviewShape(control.key, v)}
                onCommit={() => wardrobeState.onCommitEdit()}
              />
            {/each}
            <z-button
              class="fitting-reset-link"
              kind="plain"
              size="sm"
              onclick={() => wardrobeState.onResetShapes(bodyShapeControls.map((c: any) => c.key))}
            >
              Reset all
            </z-button>
          </div>

        <!-- CLOTHES -->
        {:else}
          <div class="fitting-colors">
            <div use:rail class="fitting-strip fitting-segments">
              {#each clothingCategories as cat (cat.id)}
                <z-button
                  class="fitting-chip"
                  kind="ghost"
                  size="sm"
                  aria-pressed={wardrobeState.clothesCategory === cat.id}
                  onclick={() => wardrobeState.onSelectClothesCategory(cat.id)}
                >
                  {cat.label}
                </z-button>
              {/each}
            </div>

            {#if wardrobeState.clothesCategory === 'underwear'}
              <div class="fitting-palette">
                {#each underwearPatterns as pattern}
                  {@const active = underwear.pattern === pattern}
                  <z-button
                    class="fitting-pattern {active ? 'isSelected' : ''}"
                    kind="ghost"
                    size="sm"
                    aria-pressed={active}
                    onclick={() => wardrobeState.onSaveUnderwear({ pattern })}
                  >
                    {patternLabels[pattern] ?? pattern}
                  </z-button>
                {/each}
              </div>
              {#each underwearParts as part}
                <div class="fitting-group-title">{part.label}</div>
                <WardrobeSwatches
                  colors={underwearColors}
                  current={underwear[part.key] ?? underwearColors[0]}
                  onPreview={hex => wardrobeState.onPreviewUnderwear({ [part.key]: hex })}
                  onCommit={() => wardrobeState.onCommitEdit()}
                />
              {/each}
            {:else}
              {@const slot = wardrobeState.clothesCategory}
              {@const itemId = wornSlots[slot] ?? null}
              {#if itemId && wardrobeState.dyeRoles.length > 0}
                <div use:rail class="fitting-strip fitting-dyes">
                  {#each wardrobeState.dyeRoles as role (role.role)}
                    <z-button
                      class="fitting-dye-chip"
                      kind="ghost"
                      size="sm"
                      aria-pressed={wardrobeState.dyeChannel === role.role}
                      onclick={() => wardrobeState.onSelectDyeChannel(slot, role.role)}
                    >
                      <z-color-swatch
                        class="fitting-dye-dot"
                        value={role.color}
                        size="sm"
                        is-round
                        is-value-hidden
                        aria-hidden="true"
                      ></z-color-swatch>
                      {getChannelLabel(role.role)}
                    </z-button>
                  {/each}
                  <z-button
                    kind="ghost"
                    size="sm"
                    is-icon
                    aria-label="Reset garment dyes"
                    title="Reset garment dyes"
                    onclick={() => wardrobeState.onResetDye(slot, itemId)}
                  >
                    <Icon name="Undo" />
                  </z-button>
                </div>
              {/if}

              {#if activeDyeRole && itemId}
                <div class="fitting-colors">
                  <z-button
                    class="fitting-dye-back"
                    kind="ghost"
                    size="sm"
                    onclick={() => wardrobeState.onSelectDyeChannel(slot, activeDyeRole.role)}
                  >
                    ← Back to {currentClothesMeta?.label ?? 'Clothes'}
                  </z-button>
                  <WardrobeSwatches
                    colors={[...new Set([activeDyeRole.original, ...dyeColors])]}
                    current={activeDyeRole.color}
                    onPreview={hex => wardrobeState.onPreviewDye(slot, itemId, activeDyeRole.role, hex)}
                    onCommit={() => wardrobeState.onCommitEdit()}
                  />
                </div>
              {:else}
                {@const items = wardrobeState.itemIndex[slot] ?? []}
                <div use:rail class="fitting-looks">
                  {#if optionalSlots.includes(slot)}
                    {@const noneSelected = !itemId}
                    <z-button
                      class="fitting-look-card isEmpty {noneSelected ? 'isSelected' : ''}"
                      kind="plain"
                      size="sm"
                      data-slot={slot}
                      aria-pressed={noneSelected}
                      onclick={() => wardrobeState.onChooseItem(slot, null)}
                    >
                      <span class="fitting-look-picture" aria-hidden="true"></span>
                      <span class="fitting-look-name">∅ None</span>
                    </z-button>
                  {/if}
                  {#each items as item (item.id)}
                    {@const presetIndex = getPresetIndex(item.presetId)}
                    {@const selected = itemId === item.id}
                    <z-button
                      class="fitting-look-card {selected ? 'isSelected' : ''}"
                      kind="plain"
                      size="sm"
                      data-column={presetIndex % lookbookColumns}
                      data-row={Math.floor(presetIndex / lookbookColumns)}
                      data-crop={slot}
                      aria-pressed={selected}
                      onclick={() => wardrobeState.onChooseItem(slot, item.id)}
                    >
                      <span class="fitting-look-picture" aria-hidden="true"></span>
                      <span class="fitting-look-name">{item.label}</span>
                    </z-button>
                  {/each}
                </div>
              {/if}
            {/if}
          </div>
        {/if}
      {/if}
    </div>

    <div class="fitting-status" role="status" hidden={!wardrobeState.statusText}>
      {wardrobeState.statusText}
    </div>

    <z-button
      kind="soft"
      size="sm"
      hidden={!wardrobeState.showSessionFallback}
      isDisabled={wardrobeState.isLoading || !wardrobeState.isDirty}
      onclick={() => wardrobeState.onApplySession()}
    >
      Wear for this session
    </z-button>
  </div>

  <!-- Save Look Dialog -->
  <z-dialog
    class="fitting-name-dialog"
    heading="Save current look"
    size="sm"
    isOpen={wardrobeState.nameDialogOpen}
    onclose={() => (wardrobeState.nameDialogOpen = false)}
  >
    <form onsubmit={handleSaveLookSubmit}>
      <z-input
        class="fitting-look-input"
        aria-label="Look name"
        is-required
        placeholder="Look name"
        maxlength={maxLookNameLength}
        value={lookNameInput}
        oninput={(e: Event) => (lookNameInput = readZInputValue(e))}
      ></z-input>
      <div class="fitting-dialog-actions">
        <z-button kind="ghost" size="sm" onclick={() => (wardrobeState.nameDialogOpen = false)}>
          Cancel
        </z-button>
        <z-button kind="solid" size="sm" type="submit">Save</z-button>
      </div>
    </form>
  </z-dialog>

  <!-- Discard Changes Alert Dialog -->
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
