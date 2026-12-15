<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-scroll-area'
  import '@tasteee/zest/z-surface'
  import '@tasteee/zest/z-tab'
  import '@tasteee/zest/z-tabs'
  import { gameState } from '../state/game.svelte'
  import Icon from './Icon.svelte'
  import MoodsTab from './sky/MoodsTab.svelte'
  import SkyTab from './sky/SkyTab.svelte'
  import WeatherTab from './sky/WeatherTab.svelte'

  const tabs = [
    { id: 'sky', label: 'Sky' },
    { id: 'weather', label: 'Weather' },
    { id: 'moods', label: 'Moods' }
  ]

  let tab = $state('sky')

  const handleTab = (event: Event) => {
    // Controls inside a tab also fire change; only the tab list switches tabs.
    if (event.target !== event.currentTarget) return
    tab = (event as CustomEvent<{ value: string }>).detail.value
  }

  const close = () => {
    gameState.skyPanelOpen = false
    document.getElementById('time')?.focus()
  }

  // The 3D view stays usable for looking at the sky; any other HUD press closes the studio.
  const handleOutside = (event: PointerEvent) => {
    const isKept = event
      .composedPath()
      .some(node => node instanceof Element && node.matches('.sky-panel, #time, z-toaster, canvas'))
    if (!isKept) gameState.skyPanelOpen = false
  }

  const handleKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    event.preventDefault()
    close()
  }
</script>

<svelte:window onpointerdowncapture={handleOutside} />

<z-surface
  id="skySettings"
  class="sky-panel"
  level="1"
  role="dialog"
  tabindex="-1"
  aria-label="World studio"
  onkeydown={handleKey}
>
  <div class="sky-header">
    <z-tabs kind="pill" value={tab} onchange={handleTab}>
      {#each tabs as item}
        <z-tab value={item.id}>{item.label}</z-tab>
      {/each}
    </z-tabs>
    <z-button size="sm" kind="ghost" is-icon aria-label="Close world studio" onclick={close}>
      <Icon name="Clear" class="sky-glyph" />
    </z-button>
  </div>

  <z-scroll-area class="sky-scroll" overscroll="contain" scrollbar="hidden">
    {#key tab}
      <div class="sky-body">
        {#if tab === 'sky'}
          <SkyTab />
        {:else if tab === 'weather'}
          <WeatherTab />
        {:else}
          <MoodsTab />
        {/if}
      </div>
    {/key}
  </z-scroll-area>
</z-surface>
