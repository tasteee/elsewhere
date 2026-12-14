<script lang="ts">
  import '@tasteee/zest/z-button'
  import { onMount } from 'svelte'
  import { gameState, type CameraView } from '../state/game.svelte'
  import { editorState } from '../state/editor.svelte'
  import { wardrobeState } from '../state/wardrobe.svelte'
  import { leaveIsland, sessionState, signOut } from '../state/session.svelte'
  import Icon from './Icon.svelte'
  import GraphicsNotice from './GraphicsNotice.svelte'
  import PlayControls from './PlayControls.svelte'
  import InteractOverlay from './InteractOverlay.svelte'
  import SkyPanel from './SkyPanel.svelte'
  import BuildTray from './BuildTray.svelte'
  import FurnishDock from './FurnishDock.svelte'
  import TransformHandles from './TransformHandles.svelte'
  import WardrobeSheet from './WardrobeSheet.svelte'

  const cameraViews: { id: CameraView; label: string }[] = [
    { id: 'close', label: 'Close' },
    { id: 'wide', label: 'Wide' }
  ]

  let sceneMenuEl = $state<HTMLButtonElement | null>(null)
  let sceneOptionsEl = $state<HTMLDivElement | null>(null)

  let isEditing = $derived(editorState.mode !== 'play')
  let isCloudPlay = $derived(sessionState.playMode === 'cloud')
  let isBuild = $derived(editorState.mode === 'build')
  let floorIcon = $derived(editorState.storey ? 'Second floor' : 'First floor')
  let floorLabel = $derived(`${floorIcon} · Switch floor`)
  let wallLabel = $derived(`Walls · ${editorState.wallView}`)

  const toggleSceneMenu = () => {
    if (gameState.sceneMenuOpen) {
      gameState.closeSceneTools()
      return
    }
    gameState.sceneMenuOpen = true
  }

  const toggleSkyPanel = () => {
    gameState.skyPanelOpen = !gameState.skyPanelOpen
  }

  onMount(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!gameState.sceneMenuOpen) return
      const target = event.target as Node | null
      const skyEl = document.getElementById('skySettings')
      const isInside =
        sceneMenuEl?.contains(target) ||
        sceneOptionsEl?.contains(target) ||
        skyEl?.contains(target)
      if (!isInside) gameState.closeSceneTools()
    }
    document.addEventListener('pointerdown', handlePointerDown, true)
    return () => document.removeEventListener('pointerdown', handlePointerDown, true)
  })
</script>

<GraphicsNotice />

<!-- Zone 1: Top-Left (Mode / View Context) -->
<div class="top">
  <div id="views" role="group" aria-label="Camera distance" hidden={isEditing}>
    {#each cameraViews as view}
      {@const selected = gameState.activeView === view.id}
      <z-button
        id={view.id}
        kind={selected ? 'solid' : 'ghost'}
        aria-pressed={selected}
        onclick={() => gameState.onSelectView(view.id)}
      >
        {view.label}
      </z-button>
    {/each}
    <z-button
      id="map"
      kind={gameState.activeView === 'map' ? 'solid' : 'ghost'}
      aria-pressed={gameState.activeView === 'map'}
      aria-label={gameState.activeView === 'map' ? 'Exit map' : 'Map'}
      onclick={() => gameState.onSelectView('map')}
    >
      Map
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

<!-- Zone 3: Top-Right (Scene Tools & Primary CTA) -->
<div id="sceneDock">
  <div class="pills" id="sceneTools">
    <button
      id="sceneMenu"
      type="button"
      bind:this={sceneMenuEl}
      aria-label="Scene tools"
      aria-expanded={gameState.sceneMenuOpen}
      aria-controls="sceneOptions"
      onclick={toggleSceneMenu}
    >
      <Icon name="Scene" />
    </button>
    <div id="sceneOptions" class="glass" bind:this={sceneOptionsEl} hidden={!gameState.sceneMenuOpen}>
      <z-button
        id="time"
        kind={gameState.skyPanelOpen ? 'soft' : 'ghost'}
        aria-expanded={gameState.skyPanelOpen}
        aria-controls="skySettings"
        onclick={toggleSkyPanel}
      >
        {gameState.timeLabel}
      </z-button>
      <z-button
        id="photo"
        kind="ghost"
        hidden={!gameState.isPhotoEnabled}
        onclick={() => gameState.onOpenPhoto()}
      >
        Photo
      </z-button>
      {#if isCloudPlay}
        <z-button id="islands" kind="ghost" onclick={leaveIsland}>Islands</z-button>
        <z-button id="signOut" kind="ghost" onclick={signOut}>Sign out</z-button>
      {:else}
        <z-button id="signIn" kind="ghost" onclick={leaveIsland}>Sign in</z-button>
      {/if}
      <button
        id="showGrid"
        type="button"
        aria-pressed={editorState.isGridEnabled}
        hidden={!isEditing}
        onclick={() => editorState.onToggleGrid()}
      >
        Grid
      </button>
    </div>
  </div>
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
