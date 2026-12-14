<script lang="ts">
  const paths: Record<string, string> = {
    Undo: 'M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3',
    Redo: 'm15 5 5 5-5 5m5-5H10a5 5 0 0 0 0 10h3',
    'First floor': 'm3 9 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5m-14 2 5 3 5-3',
    'Second floor': 'm3 9 9-5 9 5-9 5-9-5Zm4 0 5-3 5 3m-14 5 9 5 9-5',
    Cutaway: 'M3 19V8l9-5 9 5v11l-9 3-9-3Zm9 3v-5m-9-4 9 4 9-4M12 3v7',
    Full: 'M3 8l9-5 9 5v11l-9 3-9-3V8Zm0 0 9 5 9-5m-9 5v9',
    Down: 'm3 14 9-4 9 4-9 5-9-5Zm3-6 6 4 6-4m-6 4V3',
    Scene: 'M5 12h.01M12 12h.01M19 12h.01',
    Search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 5 6 6',
    Openings: 'M4 21V3h16v18M4 21h16M13 3v18m-6-8h3',
    Surfaces: 'm3 12 9-6 9 6-9 6-9-6Zm5-3 9 6m-9 0 9-6',
    Walls: 'M3 18V7l14-4v11L3 18Zm14-15 4 2v11l-4-2M3 18l4 3 14-5M7 21V10l14-5',
    Select: 'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5M9 8l10 5-4 1-2 4Z',
    Pan: 'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14 0 3-3-3-3',
    Moon: 'M20.8 14.3A8.8 8.8 0 1 1 9.7 3.2a7.2 7.2 0 0 0 11.1 11.1Z',
    Fixture: 'M9 19h6m-5 3h4M8 15c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7v1H8Z',
    'Studio light': 'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    'Studio pose': 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8 14q4 5 8 0M9 9v1m6-1v1',
    'Studio hat': 'M3 16h18M6 16l2-9 4 2 4-2 2 9m-12 3h12',
    Orbit: 'M4 13a8 8 0 1 1 3 5M3 8l1 5 5-2M9 12h6M12 9v6',
    Preview: 'M2 12Q12-2 22 12Q12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    Stairs: 'M2 20h20V4h-5v4h-5v4H7v4H2Z',
    Outside: 'M2 11 12 3l10 8M5 9v12h14V9M5 13h14M5 17h14',
    Inside: 'M4 4h13v16H4ZM17 20a4 4 0 0 0 4-4V4h-4M8 4v16M13 4v16',
    Roof: 'M2 14l7-9h9l4 9H2Zm7-9 5 9M4 14v5h16v-5',
    Base: 'M3 6h18v4H3ZM6 10v8m12-8v8M2 19h20',
    All: 'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
    Doors: 'M5 21V3h14v18M3 21h18M14 13h2M9 7h6v3H9Z',
    Windows: 'M4 4h16v16H4ZM12 4v16M4 12h16M2 21h20',
    Erase: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7M14 10v7',
    Clear: 'M6 6l12 12M6 18 18 6',
    Back: 'M19 12H4m7-7-7 7 7 7',
    Gable: 'M2 12l10-8 10 8M5 10v10h14V10',
    Shed: 'M2 12 22 4M5 11v9h14V6',
    Flat: 'M2 6h20v3H2ZM5 9v10h14V9',
    Picture: 'M3 6h18v12H3ZM8 11l3-3m1 4 2-2',
    High: 'M4 3h16v18H4ZM4 9h16',
    Double: 'M4 21V3h16v18H4ZM12 3v18M9 12v2m6-2v2',
    'Full glass': 'M5 2h14v20H5ZM9 12l5-5m-3 9 3-3',
    'Cart garage': 'M2 20V6h20v14H2ZM2 10h20M2 15h20',
    Columns: 'M3 5h18M3 19h18M5 7h4v10H5Zm10 0h4v10h-4Z',
    Stilts: 'M2 5h20M5 5v14m14-14v14M5 7l14 10M19 7 5 17',
    Slab: 'M2 9h20v7H2Z',
    Divided: 'M4 4h16v16H4ZM12 4v16M4 12h16M2 21h20',
    Oak: 'M5 21V3h14v18M3 21h18M14 13h2M9 7h6v3H9Z',
    'Single pane': 'M3 6h18v12H3ZM8 11l3-3m1 4 2-2',
    Remove: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7M14 10v7',
    '1-car garage': 'M2 20V6h20v14H2ZM2 10h20M2 15h20',
    '2-car garage': 'M2 20V6h20v14H2ZM2 10h20M2 15h20'
  }

  interface Props {
    name: string
    class?: string
  }

  let { name, class: className = '' }: Props = $props()
  let d = $derived(paths[name] ?? '')
</script>

{#if d}
  <svg viewBox="0 0 24 24" aria-hidden="true" class={className}>
    <path {d} />
  </svg>
{/if}
