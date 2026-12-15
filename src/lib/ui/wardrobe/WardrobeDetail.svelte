<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-input'
  import { optionalSlots } from '../../engine/avatars/outfits.js'
  import { defaultUnderwear, getWornSlots, underwearPatterns } from '../../engine/avatars/wardrobe.js'
  import { maxLookNameLength, maxSavedLooks } from '../../engine/avatars/profile.js'
  import { dyeColors, patternLabels, underwearColors, wardrobeState, type SavedLook } from '../../state/wardrobe.svelte'
  import { rail } from '../rail'
  import Icon from '../Icon.svelte'
  import WardrobeRange from '../WardrobeRange.svelte'
  import WardrobeSwatches from '../WardrobeSwatches.svelte'
  import { allControls, formatShape } from './tiles'

  const underwearPartsList = [
    { id: 'color', label: 'Fabric' },
    { id: 'accent', label: 'Trim' },
    { id: 'pattern', label: 'Pattern' }
  ] as const

  let detail = $derived(wardrobeState.detail)
  let active = $derived.by(() => {
    void wardrobeState.revision
    return wardrobeState.profile?.active
  })
  let underwear = $derived(active?.underwear ?? defaultUnderwear)
  let look = $derived.by(() => {
    void wardrobeState.revision
    if (detail?.kind !== 'look') return undefined
    return (wardrobeState.profile?.looks as SavedLook[] | undefined)?.find(item => item.id === (detail as any).lookId)
  })
  let control = $derived(detail?.kind === 'adjust' ? allControls.find(item => item.key === (detail as any).key) : undefined)
  let shapeValue = $derived<number>(control ? (active?.shapes[control.key] ?? 0) : 0)
  let region = $derived(
    detail?.kind === 'item' ? wardrobeState.dyeRoles.find(role => role.role === (detail as any).region) : undefined
  )

  let isTyping = $state(false)
  let typed = $state('')
  let nameDraft = $state('')

  const readValue = (event: Event) => String((event.currentTarget as HTMLElement & { value?: string }).value ?? '')

  const startTyping = () => {
    typed = String(Math.round((shapeValue / control!.max) * 100))
    isTyping = true
  }

  const submitTyped = (event: SubmitEvent) => {
    event.preventDefault()
    isTyping = false
    const share = Number(typed)
    if (!Number.isFinite(share) || typed.trim() === '') return
    const next = Math.min(control!.max, Math.max(control!.min ?? 0, (share / 100) * control!.max))
    wardrobeState.onPreviewShape(control!.key, next)
    wardrobeState.onCommitEdit()
  }

  const resetShape = () => {
    wardrobeState.onPreviewShape(control!.key, 0)
    wardrobeState.onCommitEdit()
  }

  const startRename = () => {
    nameDraft = look!.name
    wardrobeState.detail = { kind: 'look', lookId: look!.id, view: 'rename' }
  }

  const submitRename = (event: SubmitEvent) => {
    event.preventDefault()
    const name = nameDraft.trim().slice(0, maxLookNameLength)
    if (name) wardrobeState.onUpdateLook(look!.id, { name })
    wardrobeState.detail = { kind: 'look', lookId: look!.id, view: 'actions' }
  }

  const focusOnMount = (node: HTMLElement) => {
    requestAnimationFrame(() => node.focus())
  }
</script>

{#snippet backButton()}
  <z-button class="sheet-back" kind="soft" size="sm" is-icon aria-label="Back" title="Back" onclick={() => wardrobeState.onBack()}>
    <Icon name="Back" />
  </z-button>
{/snippet}

{#if detail?.kind === 'item'}
  {@const slot = detail.slot}
  {@const itemId = detail.itemId}
  <div class="detail-head">
    {@render backButton()}
    <div use:rail class="wardrobe-rail" role="group" aria-label="Part to color">
      {#each wardrobeState.dyeRoles as role (role.role)}
        <z-button
          class="wardrobe-chip"
          kind="ghost"
          size="sm"
          aria-pressed={detail.region === role.role}
          onclick={() => wardrobeState.onSelectRegion(role.role)}
        >
          <span class="chip-dot" style:--swatch={role.color}></span>{role.label}
        </z-button>
      {/each}
    </div>
    {#if region && region.color !== region.original}
      <z-button
        class="sheet-back"
        kind="ghost"
        size="sm"
        is-icon
        aria-label="Original {region.label} color"
        title="Original color"
        onclick={() => wardrobeState.onResetDye(slot, itemId, region!.role)}
      >
        <Icon name="Reset" />
      </z-button>
    {/if}
    {#if optionalSlots.includes(slot) && getWornSlots(active.slots)[slot]}
      <z-button
        class="sheet-back"
        kind="ghost"
        size="sm"
        tone="danger"
        is-icon
        aria-label="Take off"
        title="Take off"
        onclick={() => {
          wardrobeState.onBack()
          wardrobeState.onChooseItem(slot, null)
        }}
      >
        <Icon name="Remove" />
      </z-button>
    {/if}
  </div>
  {#if region}
    <WardrobeSwatches
      label="{region.label} color"
      colors={[...new Set([region.original, ...dyeColors])]}
      current={region.color}
      original={region.original}
      onPreview={hex => wardrobeState.onPreviewDye(slot, itemId, region!.role, hex)}
      onCommit={() => wardrobeState.onCommitEdit()}
    />
  {/if}

{:else if detail?.kind === 'underwear'}
  <div class="detail-head">
    {@render backButton()}
    <div use:rail class="wardrobe-rail" role="group" aria-label="Underwear part">
      {#each underwearPartsList as part (part.id)}
        <z-button
          class="wardrobe-chip"
          kind="ghost"
          size="sm"
          aria-pressed={detail.part === part.id}
          onclick={() => (wardrobeState.detail = { kind: 'underwear', part: part.id })}
        >
          {#if part.id !== 'pattern'}<span class="chip-dot" style:--swatch={underwear[part.id]}></span>{/if}
          {part.label}
        </z-button>
      {/each}
    </div>
    <z-button
      class="sheet-back"
      kind="ghost"
      size="sm"
      is-icon
      aria-label="Reset underwear style"
      title="Reset style"
      onclick={() => wardrobeState.onResetUnderwear()}
    >
      <Icon name="Reset" />
    </z-button>
  </div>
  {#if detail.part === 'pattern'}
    <div use:rail class="wardrobe-rail pattern-row">
      {#each underwearPatterns as pattern (pattern)}
        <z-button
          class="wardrobe-chip"
          kind="soft"
          size="sm"
          aria-pressed={underwear.pattern === pattern}
          onclick={() => {
            wardrobeState.onPreviewUnderwear({ pattern })
            wardrobeState.onCommitEdit()
          }}
        >
          {patternLabels[pattern] ?? pattern}
        </z-button>
      {/each}
    </div>
  {:else}
    {@const part = detail.part}
    <WardrobeSwatches
      label={part === 'color' ? 'Fabric color' : 'Trim color'}
      colors={underwearColors}
      current={underwear[part]}
      onPreview={hex => wardrobeState.onPreviewUnderwear({ [part]: hex })}
      onCommit={() => wardrobeState.onCommitEdit()}
    />
  {/if}

{:else if detail?.kind === 'adjust' && control}
  <div class="detail-head">
    {@render backButton()}
    <span class="detail-title">{control.label}</span>
    {#if isTyping}
      <form class="value-form" onsubmit={submitTyped}>
        <z-input
          use:focusOnMount
          class="value-input"
          aria-label="{control.label} value"
          type="number"
          size="sm"
          value={typed}
          oninput={(e: Event) => (typed = readValue(e))}
        ></z-input>
        <z-button kind="solid" size="sm" is-icon type="submit" aria-label="Set value"><Icon name="Check" /></z-button>
      </form>
    {:else}
      <z-button class="value-button" kind="soft" size="sm" aria-label="Type a value for {control.label}" onclick={startTyping}>
        {formatShape(shapeValue, control.max)}
      </z-button>
    {/if}
    {#if shapeValue !== 0}
      <z-button class="sheet-back" kind="ghost" size="sm" is-icon aria-label="Reset {control.label}" title="Reset" onclick={resetShape}>
        <Icon name="Reset" />
      </z-button>
    {/if}
  </div>
  <WardrobeRange
    label={control.label}
    min={control.min ?? 0}
    max={control.max}
    value={shapeValue}
    onPreview={value => wardrobeState.onPreviewShape(control!.key, value)}
    onCommit={() => wardrobeState.onCommitEdit()}
    onCancel={() => wardrobeState.onCancelEdit()}
  />

{:else if detail?.kind === 'look' && look}
  <div class="detail-head">
    {@render backButton()}
    <span class="detail-title">
      {look.name}
      <small>{look.scope === 'full' ? 'Full look' : look.includesHair ? 'Outfit and hair' : 'Outfit'}</small>
    </span>
    <z-button
      class="sheet-back"
      kind="ghost"
      size="sm"
      is-icon
      aria-pressed={look.isFavorite}
      aria-label={look.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
      title={look.isFavorite ? 'Favorite' : 'Add to favorites'}
      onclick={() => wardrobeState.onUpdateLook(look!.id, { isFavorite: !look!.isFavorite })}
    >
      <Icon name="Star" class={look.isFavorite ? 'is-filled' : ''} />
    </z-button>
  </div>
  {#if detail.view === 'rename'}
    <form class="rename-form" onsubmit={submitRename}>
      <z-input
        use:focusOnMount
        class="rename-input"
        aria-label="Outfit name"
        maxlength={maxLookNameLength}
        value={nameDraft}
        oninput={(e: Event) => (nameDraft = readValue(e))}
      ></z-input>
      <z-button kind="solid" size="sm" type="submit">Rename</z-button>
    </form>
  {:else}
    <div class="action-row">
      <z-button class="look-action" kind="soft" size="sm" onclick={() => wardrobeState.onUpdateLook(look!.id, 'appearance')}>
        <span class="action-body"><Icon name="Save" />Update</span>
      </z-button>
      <z-button class="look-action" kind="soft" size="sm" onclick={startRename}>
        <span class="action-body"><Icon name="Edit" />Rename</span>
      </z-button>
      <z-button
        class="look-action"
        kind="soft"
        size="sm"
        isDisabled={(wardrobeState.profile?.looks.length ?? 0) >= maxSavedLooks}
        onclick={() => wardrobeState.onDuplicateLook(look!.id)}
      >
        <span class="action-body"><Icon name="Copy" />Copy</span>
      </z-button>
      <z-button class="look-action" kind="soft" size="sm" tone="danger" onclick={() => wardrobeState.onRemoveLook(look!.id)}>
        <span class="action-body"><Icon name="Remove" />Delete</span>
      </z-button>
    </div>
  {/if}
{/if}
