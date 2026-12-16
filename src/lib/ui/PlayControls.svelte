<script lang="ts">
  import { gameState } from '../state/game.svelte'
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
