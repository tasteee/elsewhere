<script lang="ts">
  import '@tasteee/zest/z-button'
  import { gameState } from '../state/game.svelte'
  import { editorState } from '../state/editor.svelte'

  let sel = $derived(editorState.mode === 'play' ? gameState.playSelection : null)
  let liftText = $derived.by(() => {
    if (!sel || Math.abs(sel.lift) < 0.01) return ''
    const sign = sel.lift > 0 ? '+' : ''
    return `${sign}${sel.lift.toFixed(1)}m`
  })

  let holdTimer: ReturnType<typeof setTimeout> | undefined
  let repeatInterval: ReturnType<typeof setInterval> | undefined

  const stopRepeat = () => {
    clearTimeout(holdTimer)
    clearInterval(repeatInterval)
    holdTimer = undefined
    repeatInterval = undefined
  }

  const startRepeat = (action: () => void) => {
    stopRepeat()
    action()
    holdTimer = setTimeout(() => {
      repeatInterval = setInterval(action, 75)
    }, 240)
  }
</script>

{#if sel}
  <div
    class="play-select-bar"
    role="group"
    aria-label="Selected item controls"
    onpointerup={stopRepeat}
    onpointercancel={stopRepeat}
    onpointerleave={stopRepeat}
  >
    <span class="item-name" title={sel.name}>{sel.name}</span>

    <span class="divider" aria-hidden="true"></span>

    <div class="control-group" role="group" aria-label="Rotate">
      <z-button
        kind="ghost"
        size="sm"
        aria-label="Rotate left (Q)"
        title="Rotate left (Q or Scroll)"
        onpointerdown={() => startRepeat(() => gameState.onPlayRotate(-1))}
      >
        ↺ <kbd>Q</kbd>
      </z-button>
      <z-button
        kind="ghost"
        size="sm"
        aria-label="Rotate right (E)"
        title="Rotate right (E or Scroll)"
        onpointerdown={() => startRepeat(() => gameState.onPlayRotate(1))}
      >
        ↻ <kbd>E</kbd>
      </z-button>
    </div>

    <span class="divider" aria-hidden="true"></span>

    <div class="control-group" role="group" aria-label="Height">
      <z-button
        kind="ghost"
        size="sm"
        aria-label="Move up (R)"
        title="Move up (R or Alt+Scroll)"
        onpointerdown={() => startRepeat(() => gameState.onPlayLift(0.2))}
      >
        ↑ <kbd>R</kbd>
      </z-button>
      <z-button
        kind="ghost"
        size="sm"
        aria-label="Move down (F)"
        title="Move down (F or Alt+Scroll)"
        onpointerdown={() => startRepeat(() => gameState.onPlayLift(-0.2))}
      >
        ↓ <kbd>F</kbd>
      </z-button>
      {#if liftText}
        <z-button
          kind="soft"
          size="sm"
          class="height-reset"
          aria-label="Reset height to ground"
          title="Reset height to ground"
          onclick={() => gameState.onPlayResetLift()}
        >
          {liftText}
        </z-button>
      {/if}
    </div>

    <span class="divider" aria-hidden="true"></span>

    <z-button
      kind="solid"
      size="sm"
      aria-label="Done (Esc)"
      title="Done (Esc)"
      onclick={() => gameState.onPlayDeselect()}
    >
      ✓ Done
    </z-button>
  </div>
{/if}

<style>
  .play-select-bar {
    position: fixed;
    left: 50%;
    bottom: max(var(--space-4, 16px), env(safe-area-inset-bottom));
    transform: translateX(-50%);
    z-index: 4;
    display: flex;
    align-items: center;
    gap: var(--space-1-5, 6px);
    padding: var(--space-1-5, 6px) var(--space-2, 8px);
    max-width: calc(100vw - var(--space-6, 24px));
    background: var(--surface-overlay);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-xl);
    box-shadow: var(--shadow-overlay);
    pointer-events: auto;
  }

  .item-name {
    padding-inline: var(--space-1-5, 6px);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-medium);
    color: var(--text-primary);
    max-width: 140px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .divider {
    width: 1px;
    height: 20px;
    background: var(--border-default);
    flex: none;
  }

  .control-group {
    display: flex;
    align-items: center;
    gap: var(--space-1, 4px);
  }

  kbd {
    display: inline-block;
    margin-left: 3px;
    font-family: inherit;
    font-size: var(--font-size-xs);
    color: var(--text-muted);
  }

  .height-reset {
    font-variant-numeric: tabular-nums;
  }
</style>
