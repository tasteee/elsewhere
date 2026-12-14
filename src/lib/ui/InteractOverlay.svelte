<script lang="ts">
  import { gameState } from '../state/game.svelte'

  const iconPaths: Record<string, string> = {
    'light-on':
      'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z',
    'light-off':
      'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z',
    sit: 'M7 3v10h10M7 13v8M17 13v8M7 8h5',
    lie: 'M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6',
    'door-open': 'M5 21V4l9 2v13l-9 2ZM14 8h4v13M3 21h18',
    'door-close': 'M6 21V4h12v17M4 21h16',
    hanger:
      'M12 7.5a2.2 2.2 0 1 1 2.2 2.2c-1.2.3-2.2 1-2.2 2.3v.5l8.2 5.6a1 1 0 0 1-.6 1.8H4.4a1 1 0 0 1-.6-1.8L12 12.5'
  }

  let displayedOptions = $derived(gameState.interactOptions.slice(0, 3).reverse())
</script>

<div
  class="interact-pip"
  hidden={!gameState.interactPip.visible}
  style:left="{gameState.interactPip.x}px"
  style:top="{gameState.interactPip.y}px"
></div>

<div
  class="interact-ripple"
  hidden={!gameState.interactRipple.visible}
  style:left="{gameState.interactRipple.x}px"
  style:top="{gameState.interactRipple.y}px"
  style:scale={gameState.interactRipple.scale}
  style:opacity={gameState.interactRipple.opacity}
></div>

<div
  class="interact-cluster"
  class:isVisible={gameState.interactVisible}
  role="group"
  aria-label="Nearby actions"
  inert={!gameState.interactVisible}
>
  <div class="interact-caption" hidden={!gameState.interactName}>
    {gameState.interactName}
  </div>
  <div class="interact-actions">
    {#each displayedOptions as option (option.id)}
      {@const isPrimary = option === gameState.interactOptions[0] && !option.requiredState}
      <button
        type="button"
        class="interact-action"
        class:isPrimary
        data-option={option.id}
        onclick={event => {
          event.stopPropagation()
          gameState.onPickInteract(gameState.interactKey, option.id)
        }}
      >
        <span class="interact-icon">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {#if iconPaths[option.icon]}
              <path d={iconPaths[option.icon]} />
            {/if}
            {#if option.icon === 'light-off'}
              <path d="m4 4 16 16" />
            {:else if option.icon === 'lie'}
              <circle cx="7" cy="11" r="2" />
            {:else if option.icon === 'door-close'}
              <circle cx="15" cy="12.5" r=".8" />
            {/if}
          </svg>
        </span>
        <span class="interact-label">{option.label}</span>
        {#if isPrimary && !gameState.hasTouch}
          <kbd class="interact-key">E</kbd>
        {/if}
      </button>
    {/each}
  </div>
</div>
