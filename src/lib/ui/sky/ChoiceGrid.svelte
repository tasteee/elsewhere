<script lang="ts">
  import '@tasteee/zest/z-toggle-button-group'
  import '@tasteee/zest/z-toggle-button-group-item'
  import Icon from '../Icon.svelte'

  export interface Choice {
    value: string
    label: string
    icon?: string
    /** Small muted line under the label. */
    detail?: string
    /** Token color for a small leading dot. */
    dot?: string
  }

  interface Props {
    label: string
    choices: Choice[]
    value: string
    columns: number
    /** Icon above the label instead of beside it. */
    isTile?: boolean
    onpick: (value: string) => void
  }

  let { label, choices, value, columns, isTile = false, onpick }: Props = $props()

  const handleChange = (event: Event) => {
    const group = event.currentTarget as HTMLElement & { value?: string[] }
    const picked = (event as CustomEvent<{ value?: string }>).detail?.value
    if (picked) onpick(picked)
    // Pressing the active choice again must not leave the group empty.
    queueMicrotask(() => (group.value = value ? [value] : []))
  }
</script>

<z-toggle-button-group
  class="choice-grid"
  class:is-tile={isTile}
  aria-label={label}
  kind="outline"
  {columns}
  value={value ? [value] : []}
  onchange={handleChange}
>
  {#each choices as choice (choice.value)}
    <z-toggle-button-group-item value={choice.value} aria-label={choice.label}>
      <span class="choice">
        {#if choice.icon}<Icon name={choice.icon} />{/if}
        {#if choice.dot}<i style:background={choice.dot}></i>{/if}
        <span class="choice-text">
          {choice.label}
          {#if choice.detail}<small>{choice.detail}</small>{/if}
        </span>
      </span>
    </z-toggle-button-group-item>
  {/each}
</z-toggle-button-group>

<style>
  .choice-grid {
    width: 100%;
    --z-toggle-button-group-gap: var(--space-1);
  }
  z-toggle-button-group-item {
    --z-toggle-button-height: 2.5rem;
    --z-toggle-button-padding-inline: 0;
    --z-toggle-button-min-width: 0;
    --z-toggle-button-font-size: var(--font-size-xs);
    --z-toggle-button-border: var(--border-default);
  }
  .is-tile z-toggle-button-group-item {
    --z-toggle-button-height: 3.25rem;
  }
  .choice {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .is-tile .choice {
    flex-direction: column;
  }
  .choice-text {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-0-5);
  }
  small {
    font-size: var(--font-size-2xs);
    opacity: 0.65;
  }
  i {
    width: 6px;
    height: 6px;
    border-radius: var(--radius-full);
  }
  .choice :global(svg) {
    width: 1rem;
    height: 1rem;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
