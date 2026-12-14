<script lang="ts">
  import { gameState } from '../state/game.svelte'

  const handleJumpPointerDown = () => {
    gameState.onJump()
  }

  const handleJumpClick = (event: MouseEvent) => {
    if (event.detail === 0) gameState.onJump()
  }
</script>

{#if gameState.debugText}
  <pre class="debug-overlay">{gameState.debugText}</pre>
{/if}

<div
  id="hint"
  class="hint"
  class:isRetired={gameState.hintRetired}
  hidden={gameState.hintRetired}
  aria-hidden={gameState.hintRetired}
>
  {gameState.hintText}
</div>

<div id="toast" class="toast" style:opacity={gameState.toastVisible ? 1 : 0}>
  {gameState.toastText}
</div>

<button
  id="jump"
  type="button"
  class:ready={gameState.jumpReady}
  class:isEngaged={gameState.jumpEngaged}
  aria-label={gameState.jumpLabel}
  onpointerdown={handleJumpPointerDown}
  onclick={handleJumpClick}
>
  <span class="jump-icons" aria-hidden="true">
    <svg
      class="jump-icon"
      viewBox="0 0 32 32"
      width="30"
      height="30"
      fill="none"
      stroke="currentColor"
      stroke-width="3"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M16 24V5M7 14l9-9 9 9M6 28h20" />
    </svg>
    <svg
      class="stand-icon"
      viewBox="0 0 32 32"
      width="30"
      height="30"
      fill="none"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <circle cx="16" cy="6" r="2.5" />
      <path d="M16 11v8m-6-4 6-4 6 4m-6 4-4 8m4-8 4 8" />
    </svg>
  </span>
  <span id="jumpLabel">{gameState.jumpLabel}</span>
</button>

<div id="pad" role="group" aria-label="Drag to walk">
  <svg viewBox="0 0 128 128">
    <path d="M55 21L64 10L73 21Z M55 107L64 118L73 107Z M21 55L10 64L21 73Z M107 55L118 64L107 73Z" />
  </svg>
  <span></span>
</div>

<style>
  .debug-overlay {
    position: fixed;
    left: 8px;
    top: 8px;
    z-index: 99;
    margin: 0;
    padding: 6px;
    font: 11px monospace;
    color: var(--text-primary);
    background: var(--surface-overlay);
    pointer-events: none;
    max-width: 60vw;
    white-space: pre-wrap;
    border-radius: var(--radius-sm);
  }
</style>
