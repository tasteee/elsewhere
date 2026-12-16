<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-popover'
  import '@tasteee/zest/z-separator'
  import Icon from '../Icon.svelte'

  interface Props {
    name: string
    /** The `⋯` trigger shows on the selected card only; right-click opens the menu on any. */
    isSelected: boolean
    canUpdate: boolean
    onupdate: () => void
    onrename: () => void
    ondelete: () => void
  }

  let { name, isSelected, canUpdate, onupdate, onrename, ondelete }: Props = $props()
  let menuEl = $state<(HTMLElement & { isOpen?: boolean }) | null>(null)

  export const open = () => {
    if (menuEl) menuEl.isOpen = true
  }

  const choose = (action: () => void) => {
    if (menuEl) menuEl.isOpen = false
    action()
  }

  // Attached directly: the rail listens on an ancestor and must never see this press.
  const isolate = (node: HTMLElement) => {
    const stop = (event: Event) => event.stopPropagation()
    node.addEventListener('pointerdown', stop)
    return { destroy: () => node.removeEventListener('pointerdown', stop) }
  }
</script>

<z-popover class="mood-menu{isSelected ? ' is-selected' : ''}" bind:this={menuEl} placement="bottom-end">
  <span slot="trigger" class="anchor" use:isolate>
    <z-button class="more" size="xs" kind="soft" is-icon aria-label="Manage {name}">
      <Icon name="Scene" class="sky-glyph" />
    </z-button>
  </span>
  <div class="mood-actions" role="group" aria-label="Manage {name}">
    {#if canUpdate}
      <z-button kind="ghost" is-full-width onclick={() => choose(onupdate)}>
        <span class="action"><Icon name="Save" class="sky-glyph" /><span>Update "{name}"</span></span>
      </z-button>
    {/if}
    <z-button kind="ghost" is-full-width onclick={() => choose(onrename)}>
      <span class="action"><Icon name="Edit" class="sky-glyph" /><span>Rename</span></span>
    </z-button>
    <z-separator></z-separator>
    <z-button kind="ghost" tone="danger" is-full-width onclick={() => choose(ondelete)}>
      <span class="action"><Icon name="Remove" class="sky-glyph" /><span>Delete</span></span>
    </z-button>
  </div>
</z-popover>

<style>
  .mood-menu {
    position: absolute;
    top: var(--space-1);
    right: var(--space-1);
    --z-popover-min-width: 11rem;
    --z-popover-max-width: min(16rem, calc(100vw - 1rem));
    --z-popover-padding: var(--space-1);
  }
  .anchor {
    display: block;
  }
  /* A solid surface so the glyph reads over any sky. */
  .more {
    --control-height-xs: 24px;
    visibility: hidden;
    background: var(--surface-overlay);
    border-radius: var(--radius-sm);
  }
  .is-selected .more {
    visibility: visible;
  }
  /* The hit area is larger than the button. */
  .more::part(base) {
    position: relative;
  }
  .more::part(base)::after {
    content: '';
    position: absolute;
    inset: -8px;
  }
  .mood-actions {
    display: flex;
    flex-direction: column;
    text-align: left;
  }
  .mood-actions z-button::part(base) {
    width: 100%;
    justify-content: flex-start;
  }
  .mood-actions z-button::part(label) {
    flex: 1;
    min-width: 0;
  }
  .action {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }
  .action span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  z-separator {
    margin-block: var(--space-1);
  }
</style>
