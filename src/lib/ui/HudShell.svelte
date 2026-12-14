<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-toolbar'
  import '@tasteee/zest/z-tooltip'
  import { onMount } from 'svelte'
  import { atmosphereState } from '../state/atmosphere.svelte'
  import { gameState } from '../state/game.svelte'
  import { editorState } from '../state/editor.svelte'
  import { wardrobeState } from '../state/wardrobe.svelte'
  import { sessionState } from '../state/session.svelte'
  import Icon from './Icon.svelte'
  import GameMenu from './GameMenu.svelte'
  import GraphicsNotice from './GraphicsNotice.svelte'
  import PlayControls from './PlayControls.svelte'
  import InteractOverlay from './InteractOverlay.svelte'
  import SkyPanel from './SkyPanel.svelte'
  import SettingsDialog from './SettingsDialog.svelte'
  import BuildTray from './BuildTray.svelte'
  import FurnishDock from './FurnishDock.svelte'
  import TransformHandles from './TransformHandles.svelte'
  import WardrobeSheet from './WardrobeSheet.svelte'

  let gameMenu = $state<ReturnType<typeof GameMenu> | null>(null)

  let isEditing = $derived(editorState.mode !== 'play')
  let isBuild = $derived(editorState.mode === 'build')
  let isMap = $derived(!isEditing && gameState.activeView === 'map')
  let floorIcon = $derived(editorState.storey ? 'Second floor' : 'First floor')
  let floorLabel = $derived(`${floorIcon} · Switch floor`)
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
  let skyLabel = $derived(`World & Weather · ${gameState.timeLabel}`)

  const toggleSkyPanel = () => {
    gameState.skyPanelOpen = !gameState.skyPanelOpen
  }

  const toggleMap = () => gameState.onSelectView('map')

  const handleHotkey = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    if (gameState.settingsOpen || wardrobeState.isOpen || document.body.dataset.baseline) return
    if (sessionState.renamingId) return
    const target = event.target as HTMLElement | null
    if (target?.closest?.('input, textarea, z-input, z-dialog, .game-menu')) return

    const key = event.key.toLowerCase()
    if (key === 'escape') {
      if (gameState.skyPanelOpen) gameState.skyPanelOpen = false
      else if (isMap) toggleMap()
      else if (!isEditing) gameMenu?.open()
      return
    }
    if (key === ',') gameState.settingsOpen = true
    if (isEditing) return
    if (key === 'm') toggleMap()
    if (key === 'p' && gameState.isPhotoEnabled) gameState.onOpenPhoto()
  }

  onMount(() => {
    window.addEventListener('keydown', handleHotkey)
    return () => window.removeEventListener('keydown', handleHotkey)
  })
</script>

<GraphicsNotice />

<!-- Zone 1: Top-Left (Spatial view or editor mode) -->
<div class="top">
  <div id="views" class="pills" hidden={isEditing}>
    <z-button
      id="map"
      kind={isMap ? 'soft' : 'ghost'}
      aria-label={isMap ? 'Back from map' : 'Map'}
      title={isMap ? 'Back (M)' : 'Map (M)'}
      onclick={toggleMap}
    >
      <span class="hud-icon"><Icon name={isMap ? 'Back' : 'Map'} /></span>
      <span class="hud-label">{isMap ? 'Back' : 'Map'}</span>
    </z-button>
  </div>

  <div id="editorModes" class="pills" aria-label="Editor mode" hidden={!isEditing}>
    <z-button
      id="structure"
      kind={isBuild ? 'solid' : 'ghost'}
      onclick={() => editorState.onSetMode('build')}
    >
      Build
    </z-button>
    <z-button
      id="decor"
      kind={isBuild ? 'ghost' : 'solid'}
      onclick={() => editorState.onSetMode('furnish')}
    >
      Furnish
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
  <button
    id="storey"
    type="button"
    aria-label={floorLabel}
    title={floorLabel}
    disabled={!editorState.hasUpperFloor}
    onclick={() => editorState.onToggleStorey()}
  >
    <Icon name={floorIcon} />
  </button>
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
      content={gameState.isMobile ? '' : skyLabel}
      placement="bottom"
    >
      <z-button
        id="time"
        kind={gameState.skyPanelOpen ? 'soft' : 'ghost'}
        is-icon
        aria-label={skyLabel}
        aria-expanded={gameState.skyPanelOpen}
        aria-controls="skySettings"
        onclick={toggleSkyPanel}
      >
        <span class="hud-icon"><Icon name={skyIcon} /></span>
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
  <z-button id="build" hidden={isEditing} onclick={() => editorState.onSetMode('build')}>
    Build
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
  hidden={!isEditing}
  onclick={() => editorState.onOrbitStep(1)}
>
  <Icon name="Orbit" />
</button>

{#if gameState.skyPanelOpen}
  <SkyPanel />
{/if}
<SettingsDialog />
<PlayControls />
<InteractOverlay />
{#if editorState.mode === 'build'}
  <BuildTray />
{/if}
<FurnishDock />
<TransformHandles />
{#if wardrobeState.isOpen}
  <WardrobeSheet />
{/if}
