<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-dialog'
  import type { IslandSummaryT } from '../../api/elsewhereApi'
  import { removeIsland, sessionState } from '../../state/session.svelte'

  interface Props {
    island: IslandSummaryT | null
    onclose: () => void
  }

  let { island, onclose }: Props = $props()

  const confirm = async () => {
    if (!island) return
    await removeIsland(island)
    onclose()
  }
</script>

<z-dialog
  is-open={island !== null || undefined}
  heading={island ? `Delete "${island.name}"?` : 'Delete island?'}
  description="The island and everything built on it are removed for good. This cannot be undone."
  size="sm"
  is-close-hidden
  {onclose}
>
  <z-button slot="footer" kind="soft" onclick={onclose}>Cancel</z-button>
  <z-button slot="footer" tone="danger" isLoading={sessionState.isBusy} onclick={confirm}>
    Delete island
  </z-button>
</z-dialog>

<style>
  z-dialog::part(footer) {
    justify-content: flex-end;
    gap: var(--space-2);
  }
  z-button {
    min-height: 2.5rem;
  }
</style>
