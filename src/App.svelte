<script lang="ts">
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

  const baselineChoice = readBaseline()
  if (baselineChoice?.name) {
    document.body.dataset.baseline = baselineChoice.name
  }

  const probe = baselineChoice ? trackProbe() : null
  let graphicsConfig = $state.raw<GraphicsConfig | null>(null)

  onMount(() => {
    let cancelled = false
    resolveGraphicsConfigAsync(gameState.isMobile, baselineChoice?.overrides).then(config => {
      if (!cancelled) graphicsConfig = config
    })
    return () => {
      cancelled = true
    }
  })

  const makeCreateRenderer = (config: GraphicsConfig) => (canvas: HTMLCanvasElement) =>
    createWebGPURendererForCanvas(canvas, config, message => {
      probe?.('Renderer could not start')
      gameState.showProblem(message)
    })
</script>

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
