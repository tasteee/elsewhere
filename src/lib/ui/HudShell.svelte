<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-popover'
  import '@tasteee/zest/z-separator'
  import '@tasteee/zest/z-toggle-button-group'
  import '@tasteee/zest/z-toggle-button-group-item'
  import { toaster } from '@tasteee/zest/z-toaster'
  import '@tasteee/zest/z-toolbar'
  import '@tasteee/zest/z-tooltip'
  import { onMount } from 'svelte'
  import { atmosphereState } from '../state/atmosphere.svelte'
  import { gameState } from '../state/game.svelte'
  import { editorState } from '../state/editor.svelte'
  import { wardrobeState } from '../state/wardrobe.svelte'
  import { sessionState } from '../state/session.svelte'
  import { manualSaveIsland } from '../state/islandSync'
  import { saveStatusState } from '../state/saveStatus.svelte'
  import Icon from './Icon.svelte'
  import GameMenu from './GameMenu.svelte'
  import GraphicsNotice from './GraphicsNotice.svelte'
  import PlayControls from './PlayControls.svelte'
  import PlaySelectBar from './PlaySelectBar.svelte'
  import InteractOverlay from './InteractOverlay.svelte'
  import SkyPanel from './SkyPanel.svelte'
  import SettingsDialog from './SettingsDialog.svelte'
  import BuildTray from './BuildTray.svelte'
  import FurnishDock from './FurnishDock.svelte'
  import CatalogPanel from './CatalogPanel.svelte'
  import ItemPanel from './ItemPanel.svelte'
  import TransformHandles from './TransformHandles.svelte'
  import WardrobeSheet from './WardrobeSheet.svelte'

  let gameMenu = $state<ReturnType<typeof GameMenu> | null>(null)
  let isSaving = $state(false)

  let isEditing = $derived(editorState.mode !== 'play')
  let isBuild = $derived(editorState.mode === 'build')
  let isCatalog = $derived(editorState.mode === 'furnish')
  let isMap = $derived(!isEditing && gameState.activeView === 'map')
  let saveState = $derived(isSaving ? 'saving' : saveStatusState.status)
  let saveIcon = $derived(
    saveState === 'offline'
      ? 'CloudOff'
      : saveState === 'failed' || saveState === 'conflict'
        ? 'Alert'
        : saveState === 'saved' && saveStatusState.justSaved
          ? 'Check'
          : 'Save'
  )
  let saveLabel = $derived(
    saveState === 'saving'
      ? 'Saving…'
      : saveState === 'offline'
        ? 'Offline · will sync'
        : saveState === 'failed'
          ? 'Save failed · retry'
          : saveState === 'conflict'
            ? 'Changed on another device'
            : saveState === 'dirty'
              ? 'Unsaved changes · save'
              : 'Saved'
  )
  let saveDotTone = $derived(
    saveState === 'failed' || saveState === 'conflict'
      ? 'danger'
      : saveState === 'offline'
        ? 'warning'
        : saveState === 'dirty'
          ? 'dirty'
          : ''
  )
  let storeyPopoverEl = $state<(HTMLElement & { isOpen?: boolean }) | null>(null)
  let storeyBadge = $derived(`${editorState.storey + 1}F`)
  let activeStoreyHeight = $derived(
    String(editorState.storeys.find(s => s.f === editorState.storey)?.height ?? 3.2)
  )
  let floorLabel = $derived(`Floor ${storeyBadge} · Manage levels`)
  let wallLabel = $derived(`Walls · ${editorState.wallView}`)

  const weatherIcons: Record<string, string> = {
    overcast: 'Cloud',
    rain: 'Rain',
    storm: 'Storm',
    snow: 'Snow'
  }
  // The studio button shows the sky as it is now: the weather, or sun and moon.
  let skyIcon = $derived(
    weatherIcons[atmosphereState.weatherMode] ??
      (atmosphereState.hours >= 6 && atmosphereState.hours < 18 ? 'Sunny' : 'Moon')
  )
  // Deriving the string means the HUD only updates when the minute changes.
  let clock = $derived(atmosphereState.clock)
  let studioLabel = $derived(`World Studio — ${atmosphereState.isCycling ? clock : 'Time paused'}`)

  const toggleSkyPanel = () => {
    gameState.skyPanelOpen = !gameState.skyPanelOpen
  }

  const toggleMap = () => gameState.onSelectView('map')

  const handleManualSave = async () => {
    if (isSaving) return
    if (sessionState.playMode !== 'cloud') {
      toaster.show({ title: 'Saved to this browser', tone: 'success' })
      return
    }
    isSaving = true
    const result = await manualSaveIsland()
    isSaving = false
    if (result === 'saved') toaster.show({ title: 'Island saved', tone: 'success' })
    else if (result === 'up-to-date') toaster.show({ title: 'Already saved' })
    else if (result === 'failed') toaster.show({ title: 'Save failed · will retry', tone: 'danger' })
  }

  const handleHotkey = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    if (gameState.settingsOpen || wardrobeState.isOpen || document.body.dataset.baseline) return
    if (sessionState.renamingId) return
    const target = event.target as HTMLElement | null
    if (target?.closest?.('input, textarea, z-input, z-dialog, .game-menu')) return

    const key = event.key.toLowerCase()
    if (key === 'escape') {
      if (gameState.skyPanelOpen) {
        event.preventDefault()
        gameState.skyPanelOpen = false
      } else if (!isEditing) {
        gameMenu?.open()
      }
      return
    }
    if (key === ',') gameState.settingsOpen = true
    if (isEditing) return
    if (key === 'p' && gameState.isPhotoEnabled) gameState.onOpenPhoto()
  }

  onMount(() => {
    // Desktop-width screens get the side-nav catalog; phones keep the bottom dock.
    const wide = matchMedia('(min-width: 900px) and (pointer: fine)')
    const syncWide = () => (editorState.isWide = wide.matches)
    syncWide()
    wide.addEventListener('change', syncWide)
    window.addEventListener('keydown', handleHotkey)
    return () => {
      wide.removeEventListener('change', syncWide)
      window.removeEventListener('keydown', handleHotkey)
    }
  })
</script>

<GraphicsNotice />
<z-toaster position="top-center"></z-toaster>

<!-- Zone 1: Top-Left (Spatial view or editor mode) -->
<div class="top">
  {#if !isMap}
    <div id="savePill" class="pills">
      <z-tooltip content={gameState.isMobile ? '' : saveLabel} placement="bottom">
        <z-button
          id="manualSave"
          class={saveState === 'saving' ? 'isSaving' : ''}
          kind="ghost"
          tone={saveState === 'failed' || saveState === 'conflict' ? 'danger' : undefined}
          is-icon
          isDisabled={saveState === 'saving'}
          aria-label={saveLabel}
          onclick={handleManualSave}
        >
          <span class="hud-icon save-icon">
            <Icon name={saveIcon} />
            {#if saveDotTone}
              <span class="save-dot" data-tone={saveDotTone} aria-hidden="true"></span>
            {/if}
          </span>
        </z-button>
      </z-tooltip>
    </div>
  {/if}

  <div id="editorModes" class="pills" aria-label="Editor mode" hidden={!isEditing || !editorState.buildModeEnabled}>
    <z-button
      id="structure"
      kind={isBuild ? 'solid' : 'ghost'}
      title="Build mode (B)"
      onclick={() => editorState.onSetMode('build')}
    >
      Build
    </z-button>
    <z-button
      id="decor"
      kind={isBuild ? 'ghost' : 'solid'}
      title="Catalog (V)"
      onclick={() => editorState.onSetMode('furnish')}
    >
      Catalog
    </z-button>
  </div>
</div>

{#if isMap}
  <div id="islandName" class="pills">{sessionState.islandName || 'My island'}</div>
{/if}

<!-- Zone 2: Top-Center (History & Structural View) -->
<div
  id="studioBar"
  class="pills"
  class:catalog={isCatalog}
  role="group"
  aria-label="Editor history and visibility"
  hidden={!isEditing}
>
  <button
    id="backStep"
    type="button"
    aria-label="Undo"
    title="Undo"
    disabled={!editorState.canUndo}
    onclick={() => editorState.onUndo()}
  >
    <Icon name="Undo" />
  </button>
  <button
    id="forwardStep"
    type="button"
    aria-label="Redo"
    title="Redo"
    disabled={!editorState.canRedo}
    onclick={() => editorState.onRedo()}
  >
    <Icon name="Redo" />
  </button>
  <z-popover bind:this={storeyPopoverEl} placement="bottom" aria-label="Storey levels">
    <button
      id="storey"
      slot="trigger"
      type="button"
      class="storey-trigger"
      aria-label={floorLabel}
      title={floorLabel}
    >
      <span class="storey-badge">{storeyBadge}</span>
    </button>
    <div class="storey-popover">
      <div class="storey-levels-row">
        {#each editorState.storeys as st (st.f)}
          <z-button
            kind={st.f === editorState.storey ? 'solid' : 'ghost'}
            size="xs"
            aria-pressed={st.f === editorState.storey}
            onclick={() => {
              editorState.onSelectStorey(st.f)
              if (storeyPopoverEl) storeyPopoverEl.isOpen = false
            }}
          >
            {st.f + 1}F
          </z-button>
        {/each}
        {#if editorState.storeys.length < 12}
          <z-button
            kind="soft"
            size="xs"
            aria-label="Add upper floor"
            title="Add upper floor"
            onclick={() => editorState.onAddStorey()}
          >
            + {editorState.storeys.length + 1}F
          </z-button>
        {/if}
      </div>

      <z-separator></z-separator>

      <div class="storey-setting-row">
        <span class="storey-setting-label">Ceiling</span>
        <z-toggle-button-group
          class="build-toggle-group"
          kind="outline"
          size="xs"
          value={[activeStoreyHeight]}
          aria-label="Ceiling height"
          onchange={(e: Event) => {
            const val = (e.currentTarget as HTMLElement & { value?: string[] }).value?.[0]
            if (val) editorState.onSetStoreyHeight(Number(val))
          }}
        >
          <z-toggle-button-group-item value="3.2">3.2 m</z-toggle-button-group-item>
          <z-toggle-button-group-item value="4">4.0 m</z-toggle-button-group-item>
          <z-toggle-button-group-item value="4.8">4.8 m</z-toggle-button-group-item>
        </z-toggle-button-group>
      </div>

      {#if editorState.storey > 0}
        <div class="storey-actions-row">
          <z-button
            kind={editorState.showBlueprintGuide ? 'soft' : 'ghost'}
            size="xs"
            aria-pressed={editorState.showBlueprintGuide}
            onclick={() => editorState.onToggleBlueprintGuide()}
          >
            {editorState.storey}F guide
          </z-button>
          {#if editorState.canTraceFloorBelow}
            <z-button
              kind="soft"
              size="xs"
              onclick={() => {
                editorState.onTraceFloorBelow()
                if (storeyPopoverEl) storeyPopoverEl.isOpen = false
              }}
            >
              Trace {editorState.storey}F shell
            </z-button>
          {/if}
        </div>
      {/if}
    </div>
  </z-popover>
  <button
    id="wallVisibility"
    type="button"
    aria-label={wallLabel}
    title={wallLabel}
    onclick={() => editorState.onCycleWallView()}
  >
    <Icon name={editorState.wallView} />
  </button>
</div>

<!-- Zone 3: Top-Right (World studio, game menu & primary CTA) -->
<div id="sceneDock">
  <z-toolbar id="sceneTools" class="pills" aria-label="World and game">
    <!-- The tooltip would open over the studio's tabs, so hide it while that is up. -->
    <z-tooltip
      class={gameState.skyPanelOpen ? 'isSuppressed' : ''}
      content={gameState.isMobile ? '' : `World & Weather · ${clock}`}
      placement="bottom"
    >
      <z-button
        id="time"
        kind={gameState.skyPanelOpen ? 'soft' : 'ghost'}
        class={atmosphereState.isCycling ? 'isFlowing' : ''}
        aria-label={studioLabel}
        aria-expanded={gameState.skyPanelOpen}
        aria-controls="skySettings"
        onclick={toggleSkyPanel}
      >
        <span class="studio-face">
          <span class="hud-icon"><Icon name={skyIcon} /></span>
          <span class="studio-clock" aria-hidden="true"><span><span>{clock}</span></span></span>
        </span>
      </z-button>
    </z-tooltip>
    {#if gameState.isPhotoEnabled && !isEditing && !isMap}
      <z-button
        id="photo"
        kind="ghost"
        is-icon
        aria-label="Photo mode"
        title="Photo mode (P)"
        onclick={() => gameState.onOpenPhoto()}
      >
        <span class="hud-icon"><Icon name="Camera" /></span>
      </z-button>
    {/if}
    <GameMenu bind:this={gameMenu} />
  </z-toolbar>
  <z-button
    id="build"
    hidden={isEditing}
    onclick={() => editorState.onSetMode(editorState.buildModeEnabled ? 'build' : 'furnish')}
  >
    {editorState.buildModeEnabled ? 'Build' : 'Catalog'}
  </z-button>
  <z-button id="done" hidden={!isEditing} onclick={() => editorState.onSetMode('play')}>
    Play
  </z-button>
</div>

<button
  id="snapOrbit"
  type="button"
  class="glass"
  aria-label="Orbit 45 degrees"
  title="Orbit 45 degrees"
  hidden={!isEditing || isCatalog}
  onclick={() => editorState.onOrbitStep(1)}
>
  <Icon name="Orbit" />
</button>

{#if gameState.skyPanelOpen}
  <SkyPanel />
{/if}
<SettingsDialog />
<PlayControls />
<PlaySelectBar />
<InteractOverlay />
{#if editorState.mode === 'build'}
  <BuildTray />
{/if}
<FurnishDock />
{#if editorState.furnishOpen}
  <div class="catalog-crosshair" aria-hidden="true"></div>
{/if}
<CatalogPanel />
<ItemPanel />
<TransformHandles />
{#if wardrobeState.isOpen}
  <WardrobeSheet />
{/if}
