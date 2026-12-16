<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    id?: string
    class?: string
    hidden?: boolean
    level?: string
    dataInspector?: string
    dragOffset?: number
    el?: HTMLDivElement | null
    toasts?: Snippet
    grip?: Snippet
    children?: Snippet
    dock?: Snippet
  }

  let {
    id,
    class: className = '',
    hidden = false,
    level,
    dataInspector,
    dragOffset = 0,
    el = $bindable(null),
    toasts,
    grip,
    children,
    dock
  }: Props = $props()
</script>

<div
  {id}
  class="editor-dock {className}"
  bind:this={el}
  {hidden}
  data-level={level}
  data-inspector={dataInspector}
  style:--grip-drag="{dragOffset}px"
>
  {#if toasts}{@render toasts()}{/if}
  {#if grip}{@render grip()}{/if}
  {#if children}{@render children()}{/if}
  {#if dock}{@render dock()}{/if}
</div>
