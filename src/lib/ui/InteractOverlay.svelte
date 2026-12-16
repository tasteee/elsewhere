<script lang="ts">
  import { gameState } from '../state/game.svelte'
  import { editorState } from '../state/editor.svelte'

  let isPlayMode = $derived(editorState.mode === 'play')
  let isSeated = $derived(gameState.jumpEngaged)

  let displayStep = $state(0)
  let lastKey = ''

  // Smoothly rotate displayStep toward interactSelectedStep like a Ferris wheel.
  $effect(() => {
    const key = gameState.interactKey
    const target = gameState.interactSelectedStep
    if (key !== lastKey) {
      lastKey = key
      displayStep = target
      return
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      displayStep = target
      return
    }
    let frame = 0
    let prevTime = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - prevTime) / 1000)
      prevTime = now
      const gap = target - displayStep
      if (Math.abs(gap) < 0.002) {
        displayStep = target
        return
      }
      displayStep += gap * (1 - Math.exp(-dt * 18))
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  })

  let wheelItems = $derived.by(() => {
    const list = gameState.interactOptions
    const count = list.length
    if (count === 0) return []
    const radiusPx = 24

    return list.map((option, index) => {
      if (count === 1) {
        return { option, y: 0, scale: 1, opacity: 0.9, isFront: true }
      }
      let offset = ((index - displayStep) % count + count) % count
      if (count === 2) {
        // Wrap around seam at -0.5 / +1.5 so the 2nd option rests below at +1
        // and orbits smoothly up/down through the center slot on scroll.
        if (offset > 1.5) offset -= 2
        const angle = offset * (Math.PI * 0.42)
        const y = Math.sin(angle) * radiusPx
        const front = Math.max(0, Math.cos(angle))
        const seamFade = offset < -0.25 ? Math.max(0, 1 - (-0.25 - offset) / 0.25) : offset > 1.25 ? Math.max(0, 1 - (offset - 1.25) / 0.25) : 1
        const scale = 0.78 + 0.22 * front
        const opacity = 0.9 * Math.pow(front, 0.85) * seamFade
        return { option, y, scale, opacity, isFront: Math.abs(offset) < 0.35 }
      }

      if (offset > count / 2) offset -= count
      const stepAngle = Math.min(Math.PI * 0.36, (Math.PI * 1.35) / count)
      const angle = offset * stepAngle
      const y = Math.sin(angle) * radiusPx
      const front = Math.max(0, Math.cos(angle))
      const scale = 0.72 + 0.28 * front
      const opacity = 0.9 * Math.pow(front, 0.9)
      return { option, y, scale, opacity, isFront: Math.abs(offset) < 0.35 }
    })
  })

  let hasPrompt = $derived(
    isPlayMode && !gameState.playSelection && (wheelItems.length > 0 || isSeated)
  )
</script>

{#if isPlayMode && !gameState.playSelection}
  <div
    class="gaze-reticle"
    class:isUsable={wheelItems.length > 0}
    aria-hidden="true"
  ></div>
{/if}

<div
  class="gaze-prompt"
  class:isVisible={hasPrompt}
  role="status"
  aria-live="polite"
  aria-label="Interaction prompt"
>
  {#if wheelItems.length > 0}
    <div class="gaze-wheel" class:isMulti={wheelItems.length > 1}>
      <kbd class="gaze-key" aria-hidden="true">E</kbd>
      <div class="gaze-drum">
        {#each wheelItems as item (item.option.id)}
          <span
            class="gaze-option"
            class:isActive={item.isFront}
            style:transform="translateY(calc(-50% + {item.y.toFixed(2)}px)) scale({item.scale.toFixed(3)})"
            style:opacity={item.opacity.toFixed(3)}
          >
            {item.option.label}
          </span>
        {/each}
      </div>
    </div>
  {/if}
  {#if isSeated}
    <div class="gaze-seated">
      <kbd class="gaze-key">Space</kbd>
      <span class="gaze-option-inline">Stand up</span>
    </div>
  {/if}
</div>
