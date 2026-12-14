<script lang="ts">
  import { editorState } from '../state/editor.svelte'
</script>

<output
  id="transformFeedback"
  hidden={!editorState.telemetry.visible}
  style:left="{editorState.telemetry.x}px"
  style:top="{editorState.telemetry.y}px"
>
  {editorState.telemetry.text}
</output>

<button id="lightAnchorHandle" type="button" aria-label="Drag light anchor" hidden>✦</button>

<button
  id="rotateHandle"
  type="button"
  class="glass"
  aria-label="Drag to rotate"
  title="Drag to rotate"
  hidden
>
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 9a8 8 0 1 1 1 8M4 4l1 5 5-1" />
  </svg>
</button>

<div id="handles" hidden>
  <button id="lift" type="button" aria-label="Drag vertically to lift" title="Drag up or down">
    <svg viewBox="0 0 24 24"><path d="M12 2v20M6 8l6-6 6 6M6 16l6 6 6-6" /></svg>
  </button>
  <button
    id="resize"
    type="button"
    aria-label="Drag diagonally to resize"
    title="Drag outward to grow"
  >
    <svg viewBox="0 0 24 24"><path d="M4 20 20 4M11 4h9v9M4 11v9h9" /></svg>
  </button>
</div>
