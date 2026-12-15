<script lang="ts">
  import '@tasteee/zest/z-toaster'
  import { onMount } from 'svelte'
  import { Canvas } from '@threlte/core/webgpu'
  import * as T from 'three/webgpu'
  import { readBaseline } from './lib/engine/baseline-scenes.js'
  import { trackProbe } from './lib/engine/probe.js'
  import {
    createWebGPURendererForCanvas,
    resolveGraphicsConfigAsync,
    type GraphicsConfig
  } from './lib/engine/rendererSetup'
  import { gameState } from './lib/state/game.svelte'
  import IslandScene from './lib/scene/IslandScene.svelte'
  import HudShell from './lib/ui/HudShell.svelte'
  import GateScreen from './lib/ui/GateScreen.svelte'
  import RenameIslandDialog from './lib/ui/RenameIslandDialog.svelte'
  import { loadSession, sessionState, watchBackButton } from './lib/state/session.svelte'

  const baselineChoice = readBaseline()
  if (baselineChoice?.name) {
    document.body.dataset.baseline = baselineChoice.name
  }

  const probe = baselineChoice ? trackProbe() : null
  let graphicsConfig = $state.raw<GraphicsConfig | null>(null)

  onMount(() => {
    let cancelled = false
    watchBackButton()
    // Baseline test scenes skip sign-in.
    if (baselineChoice) sessionState.screen = 'playing'
    if (!baselineChoice) loadSession()
    resolveGraphicsConfigAsync(gameState.isMobile, baselineChoice?.overrides).then(config => {
      if (!cancelled) graphicsConfig = config
    })
    return () => {
      cancelled = true
    }
  })

  // No browser context menu in the island scene. The save button keeps it, as a way into devtools.
  const handleContextMenu = (event: MouseEvent) => {
    if (sessionState.screen !== 'playing') return
    const isSaveButton = event.composedPath().some(node => (node as Element).id === 'manualSave')
    if (!isSaveButton) event.preventDefault()
  }

  const makeCreateRenderer =(config: GraphicsConfig) => (canvas: HTMLCanvasElement) =>
    createWebGPURendererForCanvas(canvas, config, message => {
      probe?.('Renderer could not start')
      gameState.showProblem(message)
    })
</script>

<svelte:window oncontextmenucapture={handleContextMenu} />

{#if sessionState.screen !== 'playing'}
  <GateScreen />
{:else}
<div class="viewport-root">
  {#if graphicsConfig}
    <Canvas
      createRenderer={makeCreateRenderer(graphicsConfig)}
      autoRender={false}
      renderMode="always"
      dpr={graphicsConfig.pixelRatio}
      shadows={T.PCFShadowMap}
      toneMapping={T.ACESFilmicToneMapping}
    >
      <IslandScene {graphicsConfig} {baselineChoice} {probe} />
    </Canvas>
  {/if}
</div>

<HudShell />
{/if}

<RenameIslandDialog />
<z-toaster position="top-center" maxVisible={2}></z-toaster>
