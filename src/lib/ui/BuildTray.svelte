<script lang="ts">
  import { rail } from './rail'
  import { editorState } from '../state/editor.svelte'
  import Icon from './Icon.svelte'

  const tools = ['Walls', 'Openings', 'Stairs', 'Surfaces', 'Select'] as const
  let showWallOptions = $derived(editorState.buildTool === 'Walls')
</script>

<div id="houseTray" hidden={editorState.mode !== 'build'}>
  <span id="guide" hidden={editorState.buildCaptionHidden}>{editorState.buildCaption}</span>

  <div id="toolOptions" hidden={!showWallOptions}>
    {#if showWallOptions}
      <button type="button" onclick={() => editorState.onToggleRoomTool()}>
        {editorState.isRoomTool ? 'Room' : 'Single wall'}
      </button>
    {/if}
  </div>

  <div use:rail id="buildDetails" hidden={editorState.buildDetails.length === 0}>
    {#each editorState.buildDetails as item (item.label)}
      <button type="button" class:on={item.active} onclick={item.onClick}>
        {#if item.swatch}
          <i data-skin={item.skin} style:background-color={item.swatch}></i>
        {:else}
          <i><Icon name={item.label} /></i>
        {/if}
        <span>{item.label}</span>
      </button>
    {/each}
  </div>

  <div use:rail id="choices" aria-label="Construction tools">
    {#each tools as tool}
      <button
        type="button"
        class:on={editorState.buildTool === tool}
        onclick={() => editorState.onSelectBuildTool(tool)}
      >
        <i><Icon name={tool} /></i>
        <span>{tool}</span>
      </button>
    {/each}
  </div>
</div>
