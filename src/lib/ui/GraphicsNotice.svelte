<script lang="ts">
  import '@tasteee/zest/z-button'
  import { gameState } from '../state/game.svelte'
</script>

{#if gameState.problem}
  <div id="notice" role="alert">
    <section class="glass">
      <h1>Little Elsewhere</h1>
      <p id="reason">{gameState.problem}</p>
      <z-button id="retry" onclick={() => location.reload()}>Retry 3D</z-button>
    </section>
  </div>
{/if}
