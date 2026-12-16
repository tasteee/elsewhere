<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-popover'
  import '@tasteee/zest/z-toggle-button-group'
  import '@tasteee/zest/z-toggle-button-group-item'
  import { optionalSlots, slotLabels } from '../../engine/avatars/outfits.js'
  import { defaultUnderwear, garmentPatterns, getWornSlots, underwearPatterns } from '../../engine/avatars/wardrobe.js'
  import {
    dyeColors,
    nameColor,
    patternLabels,
    underwearColors,
    wardrobeState,
    type PatternChannel
  } from '../../state/wardrobe.svelte'
  import { rail } from '../rail'
  import Icon from '../Icon.svelte'
  import WardrobeSwatches from '../WardrobeSwatches.svelte'

  const nonSolidGarmentPatterns = garmentPatterns.filter(pattern => pattern !== 'solid')
  const nonSolidUnderwearPatterns = underwearPatterns.filter(pattern => pattern !== 'solid')

  // Remember each zone's last pattern + tint so toggling Pattern → Solid → Pattern is non-destructive.
  const patternMemory = new Map<string, { pattern: string; tint: string }>()
  let lastUnderwearPattern = 'stripes'

  let itemPartPopover = $state<(HTMLElement & { isOpen?: boolean }) | null>(null)
  let underwearPartPopover = $state<(HTMLElement & { isOpen?: boolean }) | null>(null)
  let itemModeGroupEl = $state<(HTMLElement & { value?: string[] }) | null>(null)
  let underwearModeGroupEl = $state<(HTMLElement & { value?: string[] }) | null>(null)

  let detail = $derived(wardrobeState.detail)
  let active = $derived.by(() => {
    void wardrobeState.revision
    return wardrobeState.profile?.active
  })
  let underwear = $derived(active?.underwear ?? defaultUnderwear)
  let region = $derived(
    detail?.kind === 'item' ? wardrobeState.dyeRoles.find(role => role.role === detail.region) : undefined
  )

  let isSingleZone = $derived(wardrobeState.dyeRoles.length <= 1)
  let isRegionPatterned = $derived(Boolean(region && region.pattern !== 'solid'))
  let isUnderwearPatterned = $derived(underwear.pattern !== 'solid')
  let otherRegions = $derived(
    wardrobeState.dyeRoles.filter(role => role.role !== region?.role).slice(0, 3)
  )

  let isRoleModified = (role: { color: string; original: string; pattern: string }) =>
    role.color.toLowerCase() !== role.original.toLowerCase() || role.pattern !== 'solid'

  let isItemCustomized = $derived(wardrobeState.dyeRoles.some(isRoleModified))
  let isUnderwearCustomized = $derived(
    underwear.color.toLowerCase() !== defaultUnderwear.color.toLowerCase() ||
      underwear.accent.toLowerCase() !== defaultUnderwear.accent.toLowerCase() ||
      underwear.pattern !== defaultUnderwear.pattern
  )

  let itemName = $derived.by(() => {
    if (detail?.kind !== 'item') return ''
    const item = wardrobeState.itemIndex[detail.slot]?.find(entry => entry.id === detail.itemId)
    return item?.label ?? slotLabels[detail.slot as keyof typeof slotLabels] ?? detail.slot
  })

  let itemCategory = $derived.by(() => {
    if (detail?.kind !== 'item') return ''
    return slotLabels[detail.slot as keyof typeof slotLabels] ?? detail.slot
  })

  const labelRegionColor = (hex: string, original?: string) => {
    if (original && hex.toLowerCase() === original.toLowerCase()) return 'Original'
    return nameColor(hex)
  }

  let itemSubtitle = $derived.by(() => {
    if (detail?.kind !== 'item' || !region) return itemCategory
    if (region.pattern === 'solid') {
      return `${itemCategory} · ${labelRegionColor(region.color, region.original)}`
    }
    const patName = patternLabels[region.pattern] ?? region.pattern
    if (detail.channel === 'color1') {
      return `${itemCategory} · ${patName} · ${labelRegionColor(region.color, region.original)}`
    }
    if (detail.channel === 'color2') {
      return `${itemCategory} · ${patName} · ${nameColor(region.tint)}`
    }
    return `${itemCategory} · ${patName}`
  })

  let underwearSubtitle = $derived.by(() => {
    if (detail?.kind !== 'underwear') return ''
    if (detail.zone === 'trim') return `Base · ${nameColor(underwear.accent)}`
    if (underwear.pattern === 'solid') return `Base · ${nameColor(underwear.color)}`
    const patName = patternLabels[underwear.pattern] ?? underwear.pattern
    if (detail.channel === 'color1') return `Base · ${patName} · ${nameColor(underwear.color)}`
    if (detail.channel === 'color2') return `Base · ${patName} · ${nameColor(underwear.accent)}`
    return `Base · ${patName}`
  })

  $effect(() => {
    if (detail?.kind !== 'item' || !itemModeGroupEl || isRegionPatterned) return
    itemModeGroupEl.value = ['solid']
  })

  $effect(() => {
    if (detail?.kind !== 'underwear' || !underwearModeGroupEl || detail.zone !== 'fabric' || isUnderwearPatterned) return
    underwearModeGroupEl.value = ['solid']
  })

  // Auto-seed a contrasting second color when enabling a pattern on a light or dark base.
  const getContrastingTint = (hex: string): string => {
    const clean = hex.replace('#', '')
    if (clean.length !== 6) return '#faf7f3'
    const r = parseInt(clean.slice(0, 2), 16)
    const g = parseInt(clean.slice(2, 4), 16)
    const b = parseInt(clean.slice(4, 6), 16)
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b
    return luminance > 185 ? '#3a3444' : '#faf7f3'
  }

  const memoryKey = (slot: string, itemId: string, role: string) => `${slot}:${itemId}:${role}`

  const setItemChannel = (channel: PatternChannel) => {
    if (detail?.kind !== 'item') return
    wardrobeState.detail = { ...detail, channel }
  }

  const enableItemPattern = () => {
    if (detail?.kind !== 'item' || !region) return
    const key = memoryKey(detail.slot, detail.itemId, region.role)
    const saved = patternMemory.get(key)
    const nextPattern = saved?.pattern ?? nonSolidGarmentPatterns[0] ?? 'stripes'
    const nextTint = saved?.tint ?? getContrastingTint(region.color)
    wardrobeState.onPreviewPattern(detail.slot, detail.itemId, region.role, nextPattern, nextTint)
    wardrobeState.onCommitEdit()
    wardrobeState.detail = { ...detail, channel: 'pattern' }
  }

  const switchItemToSolid = () => {
    if (detail?.kind !== 'item' || !region) return
    if (region.pattern !== 'solid') {
      patternMemory.set(memoryKey(detail.slot, detail.itemId, region.role), {
        pattern: region.pattern,
        tint: region.tint
      })
    }
    wardrobeState.onPreviewPattern(detail.slot, detail.itemId, region.role, 'solid')
    wardrobeState.onCommitEdit()
    wardrobeState.detail = { ...detail, channel: 'color1' }
  }

  const swapItemColors = () => {
    if (detail?.kind !== 'item' || !region || region.pattern === 'solid') return
    const nextBase = region.tint
    const nextTint = region.color
    wardrobeState.onPreviewDye(detail.slot, detail.itemId, region.role, nextBase)
    wardrobeState.onPreviewPattern(detail.slot, detail.itemId, region.role, region.pattern, nextTint)
    wardrobeState.onCommitEdit()
  }

  const handleItemSurfaceChange = (event: Event) => {
    if (detail?.kind !== 'item') return
    const target = event.currentTarget as HTMLElement & { value?: string[] }
    const next = target.value?.[0]
    if (next === 'pattern') {
      enableItemPattern()
      return
    }
    if (itemModeGroupEl) itemModeGroupEl.value = ['solid']
  }

  const setUnderwearChannel = (channel: PatternChannel) => {
    if (detail?.kind !== 'underwear') return
    wardrobeState.detail = { ...detail, channel }
  }

  const enableUnderwearPattern = () => {
    if (detail?.kind !== 'underwear') return
    const nextPattern = lastUnderwearPattern || nonSolidUnderwearPatterns[0] || 'stripes'
    const change: Record<string, string> = { pattern: nextPattern }
    if (underwear.color.toLowerCase() === underwear.accent.toLowerCase()) {
      change.accent = getContrastingTint(underwear.color)
    }
    wardrobeState.onPreviewUnderwear(change)
    wardrobeState.onCommitEdit()
    wardrobeState.detail = { kind: 'underwear', zone: 'fabric', channel: 'pattern' }
  }

  const switchUnderwearToSolid = () => {
    if (detail?.kind !== 'underwear') return
    if (underwear.pattern !== 'solid') lastUnderwearPattern = underwear.pattern
    wardrobeState.onPreviewUnderwear({ pattern: 'solid' })
    wardrobeState.onCommitEdit()
    wardrobeState.detail = { kind: 'underwear', zone: 'fabric', channel: 'color1' }
  }

  const swapUnderwearColors = () => {
    if (detail?.kind !== 'underwear' || underwear.pattern === 'solid') return
    wardrobeState.onPreviewUnderwear({ color: underwear.accent, accent: underwear.color })
    wardrobeState.onCommitEdit()
  }

  const handleUnderwearSurfaceChange = (event: Event) => {
    if (detail?.kind !== 'underwear') return
    const target = event.currentTarget as HTMLElement & { value?: string[] }
    const next = target.value?.[0]
    if (next === 'pattern') {
      enableUnderwearPattern()
      return
    }
    if (underwearModeGroupEl) underwearModeGroupEl.value = ['solid']
  }

  const selectItemRegion = (role: string) => {
    wardrobeState.onSelectRegion(role)
    if (itemPartPopover) itemPartPopover.isOpen = false
  }

  const selectUnderwearZone = (zone: 'fabric' | 'trim') => {
    wardrobeState.detail = {
      kind: 'underwear',
      zone,
      channel: zone === 'fabric' && underwear.pattern !== 'solid' ? 'pattern' : 'color1'
    }
    if (underwearPartPopover) underwearPartPopover.isOpen = false
  }

  const unequipItem = (slot: string) => {
    wardrobeState.onBack()
    wardrobeState.onChooseItem(slot, null)
  }
</script>

{#snippet backButton()}
  <z-button
    class="sheet-back"
    kind="soft"
    size="sm"
    is-icon
    aria-label="Back to items"
    title="Back to items"
    onclick={() => wardrobeState.onBack()}
  >
    <Icon name="Back" />
  </z-button>
{/snippet}

{#if detail?.kind === 'item'}
  {@const slot = detail.slot}
  {@const itemId = detail.itemId}
  {@const isRemovable = Boolean(optionalSlots.includes(slot) && getWornSlots(active.slots)[slot])}

  <div class="customizer-shell">
    <!-- Row 1: Two-line header + anchored right actions -->
    <div class="customizer-row-head">
      {@render backButton()}
      <div class="customizer-heading">
        <span class="customizer-name">{itemName}</span>
        <span class="customizer-sub" aria-live="polite">{itemSubtitle}</span>
      </div>
      <div class="customizer-actions">
        {#if isItemCustomized}
          <z-button
            class="sheet-back"
            kind="soft"
            size="sm"
            is-icon
            aria-label="Reset item customization"
            title="Reset all parts"
            onclick={() => wardrobeState.onResetDye(slot, itemId, null)}
          >
            <Icon name="Reset" />
          </z-button>
        {/if}
        {#if isRemovable}
          <z-button
            class="detail-unequip"
            kind="soft"
            size="sm"
            tone="danger"
            onclick={() => unequipItem(slot)}
          >
            Unequip
          </z-button>
        {/if}
      </div>
    </div>

    <!-- Row 2: Part picker left | Solid/Pattern & channel controls right -->
    {#if region}
      <div class="customizer-row-bar">
        <div class="customizer-zones">
          {#if isSingleZone}
            <span class="zone-pill-static">
              <span
                class="part-swatch"
                data-pattern={region.pattern}
                style:--pat-base={region.color}
                style:--pat-tint={region.tint}
              ></span>
              <span>{region.label}</span>
            </span>
          {:else}
            <z-popover
              class="part-popover"
              bind:this={itemPartPopover}
              placement="top-start"
              aria-label="Garment parts"
            >
              <z-button
                slot="trigger"
                class="part-picker-trigger"
                kind="soft"
                size="xs"
                aria-label="Garment part: {region.label}"
              >
                <span
                  class="part-swatch"
                  data-pattern={region.pattern}
                  style:--pat-base={region.color}
                  style:--pat-tint={region.tint}
                ></span>
                <span class="part-trigger-label">{region.label}</span>
                {#if otherRegions.length}
                  <span class="part-dots" aria-hidden="true">
                    {#each otherRegions as other (other.role)}
                      <span class="part-dot" style:--swatch={other.color}></span>
                    {/each}
                  </span>
                {/if}
                <Icon name="Collapse" class="part-caret" />
              </z-button>

              <div class="part-menu-list" role="group" aria-label="Garment parts">
                {#each wardrobeState.dyeRoles as role (role.role)}
                  {@const isZoneSelected = detail.region === role.role}
                  {@const isModified = isRoleModified(role)}
                  <div class="part-menu-row" data-selected={isZoneSelected ? '' : undefined}>
                    <z-button
                      class="part-menu-item"
                      kind="ghost"
                      size="sm"
                      aria-pressed={isZoneSelected}
                      onclick={() => selectItemRegion(role.role)}
                    >
                      <span class="part-menu-main">
                        <span
                          class="part-swatch is-menu"
                          data-pattern={role.pattern}
                          style:--pat-base={role.color}
                          style:--pat-tint={role.tint}
                        ></span>
                        <span class="part-menu-label">{role.label}</span>
                        {#if isZoneSelected}
                          <span class="part-menu-check" aria-hidden="true"><Icon name="Check" /></span>
                        {/if}
                      </span>
                    </z-button>
                    {#if isModified}
                      <z-button
                        class="part-menu-reset"
                        kind="ghost"
                        size="xs"
                        is-icon
                        aria-label="Reset {role.label}"
                        title="Reset {role.label}"
                        onclick={() => wardrobeState.onResetDye(slot, itemId, role.role)}
                      >
                        <Icon name="Reset" />
                      </z-button>
                    {/if}
                  </div>
                {/each}
              </div>
            </z-popover>
          {/if}
        </div>

        <div class="customizer-mode">
          {#if !isRegionPatterned}
            <z-toggle-button-group
              bind:this={itemModeGroupEl}
              class="customizer-mode-group"
              size="xs"
              kind="outline"
              value={['solid']}
              aria-label="Surface style"
              onchange={handleItemSurfaceChange}
            >
              <z-toggle-button-group-item value="solid">Solid</z-toggle-button-group-item>
              <z-toggle-button-group-item value="pattern">Pattern</z-toggle-button-group-item>
            </z-toggle-button-group>
          {:else}
            <div class="pattern-capsule" role="group" aria-label="Pattern controls">
              <z-button
                class="pattern-solid-btn"
                kind="ghost"
                size="xs"
                onclick={switchItemToSolid}
              >
                Solid
              </z-button>
              <span class="pattern-capsule-sep" aria-hidden="true"></span>
              <z-button
                class="pattern-ch-btn"
                kind="ghost"
                size="xs"
                is-icon
                aria-label="Pattern shape"
                title="Pattern shape"
                aria-pressed={detail.channel === 'pattern'}
                onclick={() => setItemChannel('pattern')}
              >
                <Icon name="Grid" />
              </z-button>
              <z-button
                class="pattern-ch-btn"
                kind="ghost"
                size="xs"
                is-icon
                aria-label="Pattern color 1: {labelRegionColor(region.color, region.original)}"
                title="Pattern color 1"
                aria-pressed={detail.channel === 'color1'}
                onclick={() => setItemChannel('color1')}
              >
                <span class="channel-dot" style:--swatch={region.color}></span>
              </z-button>
              <z-button
                class="pattern-ch-btn"
                kind="ghost"
                size="xs"
                is-icon
                aria-label="Pattern color 2: {nameColor(region.tint)}"
                title="Pattern color 2"
                aria-pressed={detail.channel === 'color2'}
                onclick={() => setItemChannel('color2')}
              >
                <span class="channel-dot" style:--swatch={region.tint}></span>
              </z-button>
            </div>
            <z-button
              class="pattern-swap-btn"
              kind="soft"
              size="xs"
              is-icon
              aria-label="Swap pattern colors"
              title="Swap colors"
              onclick={swapItemColors}
            >
              <Icon name="Swap" />
            </z-button>
          {/if}
        </div>
      </div>

      <!-- Row 3: Constant-height 44px swatch or pattern strip -->
      <div class="customizer-row-stage">
        {#if !isRegionPatterned || detail.channel === 'color1'}
          <WardrobeSwatches
            label="{region.label} color"
            colors={[...new Set([region.original, ...dyeColors])]}
            current={region.color}
            original={region.original}
            isHeaderHidden={true}
            onPreview={hex => wardrobeState.onPreviewDye(slot, itemId, region!.role, hex)}
            onCommit={() => wardrobeState.onCommitEdit()}
          />
        {:else if detail.channel === 'color2'}
          <WardrobeSwatches
            label="{region.label} pattern accent color"
            colors={dyeColors}
            current={region.tint}
            isHeaderHidden={true}
            onPreview={hex => wardrobeState.onPreviewPattern(slot, itemId, region!.role, region!.pattern, hex)}
            onCommit={() => wardrobeState.onCommitEdit()}
          />
        {:else}
          <div use:rail class="wardrobe-rail pattern-tiles" role="group" aria-label="{region.label} pattern">
            {#each nonSolidGarmentPatterns as pattern (pattern)}
              {@const isPatternSelected = region.pattern === pattern}
              <z-button
                class="pattern-tile"
                kind="plain"
                size="sm"
                aria-pressed={isPatternSelected}
                aria-label={patternLabels[pattern] ?? pattern}
                title={patternLabels[pattern] ?? pattern}
                onclick={() => {
                  wardrobeState.onPreviewPattern(slot, itemId, region!.role, pattern, region!.tint)
                  wardrobeState.onCommitEdit()
                }}
              >
                <span
                  class="pattern-sample"
                  data-pattern={pattern}
                  data-selected={isPatternSelected ? '' : undefined}
                  style:--pat-base={region.color}
                  style:--pat-tint={region.tint}
                >
                  {#if isPatternSelected}
                    <span class="swatch-check" aria-hidden="true"><Icon name="Check" /></span>
                  {/if}
                </span>
              </z-button>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>

{:else if detail?.kind === 'underwear'}
  {@const isFabric = detail.zone === 'fabric'}

  <div class="customizer-shell">
    <!-- Row 1: Two-line header + conditional Reset -->
    <div class="customizer-row-head">
      {@render backButton()}
      <div class="customizer-heading">
        <span class="customizer-name">Underwear</span>
        <span class="customizer-sub" aria-live="polite">{underwearSubtitle}</span>
      </div>
      <div class="customizer-actions">
        {#if isUnderwearCustomized}
          <z-button
            class="sheet-back"
            kind="soft"
            size="sm"
            is-icon
            aria-label="Reset underwear style"
            title="Reset underwear style"
            onclick={() => wardrobeState.onResetUnderwear()}
          >
            <Icon name="Reset" />
          </z-button>
        {/if}
      </div>
    </div>

    <!-- Row 2: Part picker left | Solid/Pattern & channel controls right -->
    <div class="customizer-row-bar">
      <div class="customizer-zones">
        <z-popover
          class="part-popover"
          bind:this={underwearPartPopover}
          placement="top-start"
          aria-label="Underwear parts"
        >
          <z-button
            slot="trigger"
            class="part-picker-trigger"
            kind="soft"
            size="xs"
            aria-label="Underwear part: {isFabric ? 'Fabric' : 'Trim'}"
          >
            <span
              class="part-swatch"
              data-pattern={isFabric ? underwear.pattern : 'solid'}
              style:--pat-base={isFabric ? underwear.color : underwear.accent}
              style:--pat-tint={underwear.accent}
            ></span>
            <span class="part-trigger-label">{isFabric ? 'Fabric' : 'Trim'}</span>
            <span class="part-dots" aria-hidden="true">
              <span class="part-dot" style:--swatch={isFabric ? underwear.accent : underwear.color}></span>
            </span>
            <Icon name="Collapse" class="part-caret" />
          </z-button>

          <div class="part-menu-list" role="group" aria-label="Underwear parts">
            <div class="part-menu-row" data-selected={isFabric ? '' : undefined}>
              <z-button
                class="part-menu-item"
                kind="ghost"
                size="sm"
                aria-pressed={isFabric}
                onclick={() => selectUnderwearZone('fabric')}
              >
                <span class="part-menu-main">
                  <span
                    class="part-swatch is-menu"
                    data-pattern={underwear.pattern}
                    style:--pat-base={underwear.color}
                    style:--pat-tint={underwear.accent}
                  ></span>
                  <span class="part-menu-label">Fabric</span>
                  {#if isFabric}
                    <span class="part-menu-check" aria-hidden="true"><Icon name="Check" /></span>
                  {/if}
                </span>
              </z-button>
            </div>
            <div class="part-menu-row" data-selected={!isFabric ? '' : undefined}>
              <z-button
                class="part-menu-item"
                kind="ghost"
                size="sm"
                aria-pressed={!isFabric}
                onclick={() => selectUnderwearZone('trim')}
              >
                <span class="part-menu-main">
                  <span
                    class="part-swatch is-menu"
                    data-pattern="solid"
                    style:--pat-base={underwear.accent}
                    style:--pat-tint={underwear.accent}
                  ></span>
                  <span class="part-menu-label">Trim</span>
                  {#if !isFabric}
                    <span class="part-menu-check" aria-hidden="true"><Icon name="Check" /></span>
                  {/if}
                </span>
              </z-button>
            </div>
          </div>
        </z-popover>
      </div>

      {#if isFabric}
        <div class="customizer-mode">
          {#if !isUnderwearPatterned}
            <z-toggle-button-group
              bind:this={underwearModeGroupEl}
              class="customizer-mode-group"
              size="xs"
              kind="outline"
              value={['solid']}
              aria-label="Fabric surface style"
              onchange={handleUnderwearSurfaceChange}
            >
              <z-toggle-button-group-item value="solid">Solid</z-toggle-button-group-item>
              <z-toggle-button-group-item value="pattern">Pattern</z-toggle-button-group-item>
            </z-toggle-button-group>
          {:else}
            <div class="pattern-capsule" role="group" aria-label="Pattern controls">
              <z-button
                class="pattern-solid-btn"
                kind="ghost"
                size="xs"
                onclick={switchUnderwearToSolid}
              >
                Solid
              </z-button>
              <span class="pattern-capsule-sep" aria-hidden="true"></span>
              <z-button
                class="pattern-ch-btn"
                kind="ghost"
                size="xs"
                is-icon
                aria-label="Pattern shape"
                title="Pattern shape"
                aria-pressed={detail.channel === 'pattern'}
                onclick={() => setUnderwearChannel('pattern')}
              >
                <Icon name="Grid" />
              </z-button>
              <z-button
                class="pattern-ch-btn"
                kind="ghost"
                size="xs"
                is-icon
                aria-label="Fabric color: {nameColor(underwear.color)}"
                title="Fabric color"
                aria-pressed={detail.channel === 'color1'}
                onclick={() => setUnderwearChannel('color1')}
              >
                <span class="channel-dot" style:--swatch={underwear.color}></span>
              </z-button>
              <z-button
                class="pattern-ch-btn"
                kind="ghost"
                size="xs"
                is-icon
                aria-label="Pattern accent color: {nameColor(underwear.accent)}"
                title="Pattern accent color"
                aria-pressed={detail.channel === 'color2'}
                onclick={() => setUnderwearChannel('color2')}
              >
                <span class="channel-dot" style:--swatch={underwear.accent}></span>
              </z-button>
            </div>
            <z-button
              class="pattern-swap-btn"
              kind="soft"
              size="xs"
              is-icon
              aria-label="Swap fabric and accent colors"
              title="Swap colors"
              onclick={swapUnderwearColors}
            >
              <Icon name="Swap" />
            </z-button>
          {/if}
        </div>
      {/if}
    </div>

    <!-- Row 3: Constant-height 44px swatch or pattern strip -->
    <div class="customizer-row-stage">
      {#if !isFabric || (isUnderwearPatterned && detail.channel === 'color2')}
        <WardrobeSwatches
          label={isFabric ? 'Pattern accent color' : 'Trim color'}
          colors={underwearColors}
          current={underwear.accent}
          isHeaderHidden={true}
          onPreview={hex => wardrobeState.onPreviewUnderwear({ accent: hex })}
          onCommit={() => wardrobeState.onCommitEdit()}
        />
      {:else if !isUnderwearPatterned || detail.channel === 'color1'}
        <WardrobeSwatches
          label="Fabric color"
          colors={underwearColors}
          current={underwear.color}
          isHeaderHidden={true}
          onPreview={hex => wardrobeState.onPreviewUnderwear({ color: hex })}
          onCommit={() => wardrobeState.onCommitEdit()}
        />
      {:else}
        <div use:rail class="wardrobe-rail pattern-tiles" role="group" aria-label="Underwear pattern">
          {#each nonSolidUnderwearPatterns as pattern (pattern)}
            {@const isPatternSelected = underwear.pattern === pattern}
            <z-button
              class="pattern-tile"
              kind="plain"
              size="sm"
              aria-pressed={isPatternSelected}
              aria-label={patternLabels[pattern] ?? pattern}
              title={patternLabels[pattern] ?? pattern}
              onclick={() => {
                wardrobeState.onPreviewUnderwear({ pattern })
                wardrobeState.onCommitEdit()
              }}
            >
              <span
                class="pattern-sample"
                data-pattern={pattern}
                data-selected={isPatternSelected ? '' : undefined}
                style:--pat-base={underwear.color}
                style:--pat-tint={underwear.accent}
              >
                {#if isPatternSelected}
                  <span class="swatch-check" aria-hidden="true"><Icon name="Check" /></span>
                {/if}
              </span>
            </z-button>
          {/each}
        </div>
      {/if}
    </div>
  </div>
{/if}
