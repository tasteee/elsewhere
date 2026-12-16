import * as T from 'three/webgpu'
import {
  buildItemIndex,
  createAvatar,
  defaultUnderwear,
  getSource,
  getWornSlots,
  loadCatalog
} from './wardrobe.js'
import {
  createDefaultProfile,
  maxLookNameLength,
  maxSavedLooks,
  readProfile,
  writeProfile
} from './profile.js'
import { applyClothing, applyLook, clothingSlots, extrasSlots, slotLabels, wearItem } from './outfits.js'
import { hasHeadwear, withoutHeadwear } from './hair.js'
import { createFittingCamera } from './fitting-camera.js'
import { createFittingEffects } from './fitting-effects.js'
import { createBackdrop, createContactShadow } from './studio-set.js'
import { createThumbnailer } from './thumbnails.js'
import {
  collections,
  wardrobeState,
  type DyeRole,
  type SavedLook,
  type WardrobeCatalog,
  type WardrobePreset,
  type WardrobeTab
} from '../../state/wardrobe.svelte'

const maxUndoSteps = 24

// Material names that describe a fitting rather than a fabric color.
const fittingRoles: Record<string, string> = {
  Hardware: 'Hardware', Chrome: 'Hardware', Gold: 'Metal', Silver: 'Metal',
  Pearl: 'Pearls', Crystal: 'Gems', Ruby: 'Gems', Lace: 'Lace', Sole: 'Sole'
}
const rankedRoles = ['Main', 'Second', 'Trim', 'Accent', 'Detail', 'Edging', 'Stitching', 'Lining', 'Tips']

export interface FittingStageOptions {
  renderer: T.WebGPURenderer
  toast: (message: string) => void
  canSave: boolean
  onClose: (appearance: any) => void
}

export const createFittingStage = (game: FittingStageOptions) => {
  const scene = new T.Scene()
  const setBackdrop = createBackdrop(scene, '#aab0c6', '#6d7187', '#e8ebf7')
  const camera = new T.PerspectiveCamera(28, 1, 0.1, 50)
  const turntable = new T.Group()
  scene.add(turntable)

  const hemisphere = new T.HemisphereLight('#ffffff', '#c9cfe0', 1.9)
  const key = new T.DirectionalLight('#fff3e0', 2.4)
  key.position.set(2.4, 3.6, 3.2)
  const rim = new T.DirectionalLight('#cfe0ff', 1.1)
  rim.position.set(-3, 2.2, -2.6)
  scene.add(hemisphere, key, rim)

  const floorMaterial = new T.MeshBasicMaterial({ color: '#a3a9c0' })
  const floor = new T.Mesh(new T.CircleGeometry(0.62, 64), floorMaterial)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.003
  scene.add(floor, createContactShadow(0.5))

  let catalog: WardrobeCatalog | null = null
  let profile: any = null
  let avatar: any = null
  let isOpen = false
  let requestCount = 0
  let isLoading = false
  let isDirty = false
  let lastEdit: any = null
  let savedAppearance = ''
  let sessionProfile: any = null
  let previousFocus: Element | null = null
  let preview: ReturnType<typeof createFittingCamera> | null = null
  const history: any[] = []
  const future: any[] = []
  const raycaster = new T.Raycaster()

  const thumbnails = createThumbnailer({
    renderer: game.renderer,
    catalog: () => catalog,
    baseScene: () => getSource(getDefaultPreset())
  })
  thumbnails.onReady((id: string, key: string, url: string) => {
    if (wardrobeState.thumbs[id]?.key === key) return
    wardrobeState.thumbs = { ...wardrobeState.thumbs, [id]: { key, url } }
  })

  const getDefaultPreset = () =>
    catalog!.presets.find(item => item.id === catalog!.defaultPreset) ?? catalog!.presets[0]

  const getFrame = () => {
    const tab = wardrobeState.activeTab
    if (tab === 'face') return wardrobeState.collection.face === 'eyes' ? 'eyes' : 'face'
    if (tab === 'hair') return 'hair'
    if (tab === 'extras') {
      const collection = wardrobeState.collection.extras
      return collection === 'wearing' ? 'body' : collection
    }
    if (tab !== 'clothes') return 'body'
    const collection = wardrobeState.collection.clothes
    if (collection === 'wearing') return 'body'
    return collection === 'underwear' ? 'bottom' : collection
  }

  const getEditFrame = (slot: string) => (slot === 'underwear' ? 'bottom' : slot)

  const ensurePreview = () => {
    if (preview || !wardrobeState.stageEl || !wardrobeState.topEl || !wardrobeState.trayEl) return
    preview = createFittingCamera({
      stage: wardrobeState.stageEl,
      top: wardrobeState.topEl,
      tray: wardrobeState.trayEl,
      camera,
      turntable,
      onTap: (x: number, y: number) => pickGarment(x, y)
    })
  }

  const effects = createFittingEffects({
    setBackdrop,
    floor: floorMaterial,
    fill: hemisphere,
    key,
    rim
  })

  // Regions are named by how much of the garment they cover.
  const getRegions = (slot: string): DyeRole[] => {
    const sizes = new Map<string, number>()
    for (const mesh of avatar.getSlotMeshes(slot)) {
      const role = mesh.userData.role
      sizes.set(role, (sizes.get(role) ?? 0) + mesh.geometry.attributes.position.count)
    }
    const ordered = (avatar.getRoles(slot) as DyeRole[]).sort(
      (first, second) => (sizes.get(second.role) ?? 0) - (sizes.get(first.role) ?? 0)
    )
    let rank = 0
    const used = new Map<string, number>()
    return ordered.map((entry, index) => {
      const fitting = index > 0 ? fittingRoles[entry.role] : undefined
      const base = fitting ?? rankedRoles[rank++] ?? 'Detail'
      const count = (used.get(base) ?? 0) + 1
      used.set(base, count)
      return { ...entry, label: count > 1 ? `${base} ${count}` : base }
    })
  }

  const syncDyeRoles = () => {
    const detail = wardrobeState.detail
    wardrobeState.dyeRoles = avatar && profile && detail?.kind === 'item' ? getRegions(detail.slot) : []
  }

  const syncProfileToState = () => {
    // A fresh copy each time: the engine edits its own in place, which the UI cannot see.
    wardrobeState.profile = profile && structuredClone(profile)
    wardrobeState.revision += 1
    syncDyeRoles()
  }

  const syncActions = () => {
    wardrobeState.isLoading = isLoading
    wardrobeState.isDirty = isDirty
    wardrobeState.canUndo = !isLoading && history.length > 0
    wardrobeState.canRedo = !isLoading && future.length > 0
  }

  const setLoading = (value: boolean) => {
    isLoading = value
    syncActions()
  }

  const updateDirtyStatus = () => {
    isDirty = JSON.stringify(profile) !== savedAppearance
    wardrobeState.statusText = ''
    syncActions()
  }

  const recordEdit = () => {
    const snapshot = structuredClone(profile)
    if (JSON.stringify(snapshot) === JSON.stringify(lastEdit)) return
    history.push(lastEdit)
    future.length = 0
    if (history.length > maxUndoSteps) history.shift()
    lastEdit = snapshot
    updateDirtyStatus()
    syncProfileToState()
  }

  // Only the newest request is shown, so a slow download never
  // overwrites a later choice.
  // Outer clothes step aside while the underwear is being styled. This only
  // changes the preview, never what the player is wearing.
  let isBaseShown = false
  const isBaseView = () => {
    if (wardrobeState.activeTab !== 'clothes') return false
    const detail = wardrobeState.detail
    if (detail) return detail.kind === 'underwear'
    return wardrobeState.collection.clothes === 'underwear'
  }
  const syncBaseView = () => {
    if (isOpen && profile && isBaseView() !== isBaseShown) showDraft(profile)
  }

  const showDraft = async (next: any) => {
    const ticket = ++requestCount
    setLoading(true)
    const slowNotice = setTimeout(() => {
      if (ticket === requestCount && isLoading) wardrobeState.statusText = 'Fetching…'
    }, 450)
    try {
      const isHair = wardrobeState.activeTab === 'hair'
      const slots = next.active.slots
      const hideHeadwear = isHair && wardrobeState.isHeadwearHidden
      const showBase = isBaseView()
      const visible = hideHeadwear ? withoutHeadwear(slots) : slots
      const covered = showBase ? { dress: null, top: null, bottom: null, hosiery: null, tights: null, legLeft: null, legRight: null } : {}
      const appearance = { ...next.active, slots: { ...visible, ...covered } }
      const wasShown = await avatar.setLook(appearance)
      if (!isOpen || ticket !== requestCount || !wasShown) return false
      profile = next
      isBaseShown = showBase
      wardrobeState.hasHeadwear = isHair && hasHeadwear(slots)
      wardrobeState.statusText = ''
      syncProfileToState()
      return true
    } catch (error) {
      console.error(error)
      if (isOpen && ticket === requestCount) wardrobeState.statusText = 'That piece could not load'
      return false
    } finally {
      clearTimeout(slowNotice)
      if (isOpen && ticket === requestCount) setLoading(false)
    }
  }

  // A newer choice may replace one that is still downloading, so quick
  // browsing never drops a tap.
  const requestLook = async (mutate: (draft: any) => void, slot: string | null = null) => {
    if (!profile) return false
    const next = structuredClone(profile)
    mutate(next)
    if (!isLoading && JSON.stringify(next) === JSON.stringify(profile)) return false
    effects.reset()
    wardrobeState.failedKey = ''
    if (slot) effects.primeSound()
    const wasShown = await showDraft(next)
    if (!wasShown) return false
    recordEdit()
    if (slot) {
      effects.animateSlot(avatar, slot)
      effects.react(avatar, slot)
      effects.playCloth()
      navigator.vibrate?.(8)
    }
    return true
  }

  const restoreEdit = async (from: any[], to: any[]) => {
    const next = from.at(-1)
    if (isLoading || !next) return
    const before = structuredClone(profile)
    effects.reset()
    wardrobeState.notice = ''
    const wasShown = await showDraft(next)
    if (!wasShown) return
    from.pop()
    to.push(before)
    lastEdit = structuredClone(profile)
    updateDirtyStatus()
    // The edited piece may be gone after the step back.
    const detail = wardrobeState.detail
    if (detail?.kind === 'item' && getWornSlots(profile.active.slots)[detail.slot] !== detail.itemId) goBack()
  }

  const findItem = (slot: string, id: string) =>
    wardrobeState.itemIndex[slot]?.find(item => item.id === id)

  const describeRemoved = (removed: { slot: string; id: string }[], slot: string) => {
    const names = removed
      .filter(entry => entry.slot !== slot && entry.slot !== 'fringe')
      .map(entry => `${findItem(entry.slot, entry.id)?.label ?? ''} ${slotLabels[entry.slot as keyof typeof slotLabels].toLowerCase()}`.trim())
    return names.length ? `Took off ${names.join(' and ')}` : ''
  }

  const chooseItem = async (slot: string, itemId: string | null) => {
    let removed: { slot: string; id: string }[] = []
    const wasShown = await requestLook(draft => {
      const result = wearItem(draft.active.slots, slot, itemId, getDefaultPreset().slots.top)
      draft.active.slots = result.slots
      removed = result.removed
    }, slot)
    if (wasShown) wardrobeState.notice = describeRemoved(removed, slot)
    else if (wardrobeState.statusText) wardrobeState.failedKey = `${slot}:${itemId}`
  }

  const chooseLook = async (preset: WardrobePreset) => {
    const wasShown = await requestLook(draft => applyClothing(draft.active, preset.slots), 'look')
    if (wasShown) wardrobeState.notice = ''
  }

  const selectTab = async (tabId: WardrobeTab) => {
    if (wardrobeState.activeTab === tabId) {
      wardrobeState.level = wardrobeState.level === 'peek' ? 'browse' : 'peek'
      return
    }
    const wasHair = wardrobeState.activeTab === 'hair'
    wardrobeState.detail = null
    wardrobeState.renameLookId = null
    wardrobeState.eyesTool = 'shape'
    wardrobeState.hairTool = 'browse'
    wardrobeState.isSearching = false
    wardrobeState.query = ''
    wardrobeState.notice = ''
    if (wardrobeState.level !== 'browse') wardrobeState.level = 'browse'
    wardrobeState.activeTab = tabId
    const isHair = tabId === 'hair'
    if (isHair) wardrobeState.isHeadwearHidden = true
    preview?.restore()
    preview?.selectFrame(getFrame())
    if (tabId === 'face') preview?.faceFront()
    if (tabId === 'extras' && wardrobeState.collection.extras === 'earrings') preview?.faceAngle(0.48)
    syncBaseView()
    if (!profile || (!isHair && !wasHair)) return
    wardrobeState.hasHeadwear = false
    if (hasHeadwear(profile.active.slots)) await showDraft(profile)
  }

  const selectCollection = (id: string) => {
    const tab = wardrobeState.activeTab
    wardrobeState.collection[tab] = id
    wardrobeState.eyesTool = 'shape'
    wardrobeState.hairTool = 'browse'
    wardrobeState.query = ''
    preview?.selectFrame(getFrame())
    if (tab === 'face') preview?.faceFront()
    if (tab === 'extras' && id === 'earrings') preview?.faceAngle(0.48)
    syncBaseView()
  }

  const openDetail = (detail: typeof wardrobeState.detail, frame: string | null) => {
    wardrobeState.detail = detail
    wardrobeState.notice = ''
    if (wardrobeState.level === 'peek') wardrobeState.level = 'browse'
    syncBaseView()
    if (!frame) return
    preview?.remember()
    preview?.selectFrame(frame)
  }

  const editItem = (slot: string) => {
    const itemId = profile && getWornSlots(profile.active.slots)[slot]
    if (!itemId) return
    openDetail({ kind: 'item', slot, itemId, region: null, channel: 'color1' }, getEditFrame(slot))
    if (slot === 'earrings') preview?.faceAngle(0.48)
    syncDyeRoles()
    const main = wardrobeState.dyeRoles[0]
    if (!main || wardrobeState.detail?.kind !== 'item') return
    wardrobeState.detail = {
      ...wardrobeState.detail,
      region: main.role,
      channel: main.pattern !== 'solid' ? 'pattern' : 'color1'
    }
    effects.flashDye(avatar, slot, main.role)
  }

  const selectRegion = (role: string) => {
    const detail = wardrobeState.detail
    if (detail?.kind !== 'item') return
    const nextRole = wardrobeState.dyeRoles.find(entry => entry.role === role)
    const nextChannel = nextRole && nextRole.pattern !== 'solid' ? detail.channel : 'color1'
    wardrobeState.detail = { ...detail, region: role, channel: nextChannel }
    effects.flashDye(avatar, detail.slot, role)
  }

  const goBack = () => {
    if (wardrobeState.renameLookId) {
      wardrobeState.renameLookId = null
      return
    }
    if (wardrobeState.isSearching) {
      wardrobeState.isSearching = false
      wardrobeState.query = ''
      return
    }
    if (wardrobeState.detail) {
      wardrobeState.detail = null
      preview?.restore()
      syncBaseView()
      return
    }
    if (wardrobeState.level === 'library') {
      wardrobeState.level = 'browse'
      return
    }
    close()
  }

  // Tapping a garment on the character opens the same editor as its tile.
  const pickGarment = (x: number, y: number) => {
    if (!isOpen || !avatar || isLoading) return
    const stage = wardrobeState.stageEl!
    const point = new T.Vector2((x / stage.clientWidth) * 2 - 1, 1 - (y / stage.clientHeight) * 2)
    raycaster.setFromCamera(point, camera)
    const meshes: T.Object3D[] = []
    avatar.root.traverseVisible((part: any) => {
      if (part.isSkinnedMesh) meshes.push(part)
    })
    for (const mesh of meshes) (mesh as T.SkinnedMesh).computeBoundingSphere()
    const hit = raycaster.intersectObjects(meshes, false)[0]
    const slot = hit?.object.userData.slot
    if (!clothingSlots.includes(slot)) return
    const targetTab: WardrobeTab = extrasSlots.includes(slot) ? 'extras' : 'clothes'
    if (wardrobeState.activeTab !== targetTab) selectTab(targetTab)
    editItem(slot)
  }

  const finishClose = (appearance: any) => {
    if (!isOpen) return
    isOpen = false
    requestCount += 1
    preview?.reset()
    preview = null
    effects.reset()
    avatar?.root.removeFromParent()
    document.body.classList.remove('fitting')
    wardrobeState.isOpen = false
    wardrobeState.discardOpen = false
    wardrobeState.isSaveDialogOpen = false
    wardrobeState.detail = null
    wardrobeState.notice = ''
    ;(previousFocus as HTMLElement | null)?.focus?.()
    game.onClose(appearance)
  }

  const close = () => {
    if (!isOpen) return
    if (isDirty) {
      wardrobeState.discardOpen = true
      return
    }
    finishClose(null)
  }

  const applyProfile = () => {
    if (isLoading) return
    if (!isDirty) {
      close()
      return
    }
    const wasSaved = game.canSave && writeProfile(profile)
    if (!wasSaved) {
      wardrobeState.showSessionFallback = true
      wardrobeState.statusText = 'Could not save this look'
      return
    }
    sessionProfile = null
    isDirty = false
    finishClose(structuredClone(profile.active))
  }

  const applySession = () => {
    if (isLoading || !isDirty) return
    sessionProfile = structuredClone(profile)
    isDirty = false
    finishClose(structuredClone(sessionProfile.active))
  }

  const prepareCatalog = async () => {
    const loaded = (await loadCatalog()) as WardrobeCatalog
    catalog = loaded
    wardrobeState.catalog = loaded
    wardrobeState.itemIndex = buildItemIndex(loaded) as Record<string, any[]>
    return loaded
  }

  const prepareAvatar = async () => {
    const loaded = await prepareCatalog()
    if (avatar) return
    const baseScene = await getSource(getDefaultPreset())
    if (avatar) return
    avatar = createAvatar(loaded, baseScene)
  }

  const open = async () => {
    if (isOpen) return
    isOpen = true
    isDirty = false
    isBaseShown = false
    history.length = 0
    future.length = 0
    previousFocus = document.activeElement
    document.body.classList.add('fitting')
    profile = null
    Object.assign(wardrobeState, {
      profile: null,
      hasHeadwear: false,
      isHeadwearHidden: true,
      isOpen: true,
      activeTab: 'clothes',
      level: 'browse',
      eyesTool: 'shape',
      hairTool: 'browse',
      isSearching: false,
      query: '',
      detail: null,
      renameLookId: null,
      notice: '',
      failedKey: '',
      showSessionFallback: false
    })
    wardrobeState.collection.clothes = 'wearing'
    setLoading(true)
    wardrobeState.statusText = ''
    const ticket = ++requestCount

    try {
      await prepareAvatar()
      if (!isOpen || ticket !== requestCount) return
      const saved = sessionProfile ? structuredClone(sessionProfile) : readProfile(catalog)
      savedAppearance = JSON.stringify(saved)
      const wasShown = await showDraft(saved)
      if (!isOpen) return
      if (!wasShown && requestCount !== ticket + 1) return
      if (!wasShown) {
        const recovered = structuredClone(saved)
        recovered.active.slots = createDefaultProfile(catalog).active.slots
        const didRecover = await showDraft(recovered)
        if (!didRecover) return
        history.push(saved)
      }
      if (avatar.root.parent !== turntable) turntable.add(avatar.root)
      lastEdit = structuredClone(profile)
      ensurePreview()
      preview?.selectFrame(getFrame(), { force: true })
      updateDirtyStatus()
      if (!wasShown) wardrobeState.statusText = 'Some pieces could not load. Previewing Track.'
    } catch (error) {
      console.error(error)
      if (!isOpen || ticket !== requestCount) return
      wardrobeState.statusText = 'The wardrobe could not open'
    }
  }

  const newId = () => crypto.randomUUID?.() ?? String(Date.now())

  const changeLooks = (change: (looks: SavedLook[]) => SavedLook[]) => {
    if (!profile) return
    profile.looks = change(profile.looks)
    recordEdit()
  }

  const saveLook = (name: string, scope: 'outfit' | 'full', includesHair: boolean) => {
    const trimmed = name.trim().slice(0, maxLookNameLength)
    if (!profile || !trimmed || profile.looks.length >= maxSavedLooks) return
    const appearance = structuredClone(profile.active)
    const look = {
      id: newId(),
      name: trimmed,
      appearance,
      scope,
      includesHair: scope === 'full' || includesHair,
      isFavorite: false
    }
    changeLooks(looks => [...looks, look])
    wardrobeState.notice = `Added “${trimmed}”. Apply to keep it.`
  }

  const updateLook = (id: string, change: Partial<SavedLook> | 'appearance') => {
    changeLooks(looks =>
      looks.map(look => {
        if (look.id !== id) return look
        if (change === 'appearance') return { ...look, appearance: structuredClone(profile.active) }
        return { ...look, ...change }
      })
    )
  }

  // Favorites worn from the game menu go straight to the saved profile.
  const readStoredLooks = async () => {
    await prepareCatalog()
    const stored = sessionProfile ?? readProfile(catalog)
    return (stored.looks as SavedLook[]).filter(look => look.isFavorite)
  }

  const wearFavorite = async (id: string) => {
    await prepareCatalog()
    const stored = readProfile(catalog)
    const look = (stored.looks as SavedLook[]).find(item => item.id === id)
    if (!look || !game.canSave) return null
    const before = structuredClone(stored.active)
    stored.active = applyLook(stored.active, look)
    if (!writeProfile(stored)) return null
    game.onClose(structuredClone(stored.active))
    return () => {
      const current = readProfile(catalog)
      current.active = before
      if (writeProfile(current)) game.onClose(structuredClone(before))
    }
  }

  // Wire all WardrobeState actions
  Object.assign(wardrobeState, {
    onClose: close,
    onConfirmDiscard: () => finishClose(null),
    onApply: applyProfile,
    onApplySession: applySession,
    onUndo: () => restoreEdit(history, future),
    onRedo: () => restoreEdit(future, history),
    onSelectTab: selectTab,
    onSelectCollection: selectCollection,
    onChooseLook: chooseLook,
    onChooseItem: chooseItem,
    onEditItem: editItem,
    onEditUnderwear: () => {
      const pat = profile?.active?.underwear?.pattern ?? defaultUnderwear.pattern
      openDetail({ kind: 'underwear', zone: 'fabric', channel: pat !== 'solid' ? 'pattern' : 'color1' }, 'underwear')
    },
    onSelectRegion: selectRegion,
    onBack: goBack,
    onWearLook: (look: SavedLook) =>
      requestLook(draft => {
        draft.active = applyLook(draft.active, look)
      }, 'look'),
    onSaveLook: saveLook,
    onUpdateLook: updateLook,
    onDuplicateLook: (id: string) => {
      const look = profile?.looks.find((item: SavedLook) => item.id === id)
      if (!look || profile.looks.length >= maxSavedLooks) return
      const name = `${look.name} copy`.slice(0, maxLookNameLength)
      changeLooks(looks => [...looks, { ...structuredClone(look), id: newId(), name, isFavorite: false }])
    },
    onRemoveLook: (id: string) => {
      const look = profile?.looks.find((item: SavedLook) => item.id === id)
      if (!look) return
      changeLooks(looks => looks.filter(item => item.id !== id))
      wardrobeState.notice = `Deleted “${look.name}”`
      wardrobeState.detail = null
    },
    onPreviewColor: (colorKey: string, hex: string) => {
      if (!profile || !avatar) return
      profile.active.colors[colorKey] = hex
      if (colorKey === 'iris' && wardrobeState.isEyeLinked) delete profile.active.colors.irisRight
      avatar.setColors(profile.active.colors, colorKey === 'irisRight' ? 'iris' : colorKey)
      syncProfileToState()
    },
    onPreviewDye: (slot: string, itemId: string, role: string, hex: string) => {
      if (!profile || !avatar) return
      const dyes = profile.active.dyes
      dyes[slot] = dyes[slot] ?? {}
      dyes[slot][itemId] = dyes[slot][itemId] ?? {}
      dyes[slot][itemId][role] = hex
      avatar.setDyes(dyes, slot)
      syncProfileToState()
    },
    onPreviewPattern: (slot: string, itemId: string, role: string, pattern: string, tint?: string) => {
      if (!profile || !avatar) return
      profile.active.patterns = profile.active.patterns ?? {}
      const patterns = profile.active.patterns
      if (pattern === 'solid') {
        if (patterns[slot]?.[itemId]) {
          delete patterns[slot][itemId][role]
          if (!Object.keys(patterns[slot][itemId]).length) delete patterns[slot][itemId]
          if (!Object.keys(patterns[slot]).length) delete patterns[slot]
        }
        if (!Object.keys(patterns).length) delete profile.active.patterns
      } else {
        patterns[slot] = patterns[slot] ?? {}
        patterns[slot][itemId] = patterns[slot][itemId] ?? {}
        const prevTint = patterns[slot][itemId][role]?.tint ?? '#ffffff'
        patterns[slot][itemId][role] = { pattern, tint: tint ?? prevTint }
      }
      avatar.setPatterns(profile.active.patterns ?? {}, slot)
      syncProfileToState()
    },
    onResetDye: (slot: string, itemId: string, role: string | null) => {
      if (!profile || !avatar) return
      const roles = profile.active.dyes[slot]?.[itemId]
      if (roles) {
        if (role) delete roles[role]
        if (!role || !Object.keys(roles).length) delete profile.active.dyes[slot][itemId]
      }
      const patRoles = profile.active.patterns?.[slot]?.[itemId]
      if (patRoles) {
        if (role) delete patRoles[role]
        if (!role || !Object.keys(patRoles).length) delete profile.active.patterns[slot][itemId]
        if (!Object.keys(profile.active.patterns[slot] ?? {}).length) delete profile.active.patterns[slot]
        if (!Object.keys(profile.active.patterns ?? {}).length) delete profile.active.patterns
      }
      avatar.setDyes(profile.active.dyes, slot)
      avatar.setPatterns(profile.active.patterns ?? {}, slot)
      recordEdit()
    },
    onPreviewUnderwear: (change: Record<string, string>) => {
      if (!profile || !avatar) return
      profile.active.underwear = { ...defaultUnderwear, ...profile.active.underwear, ...change }
      avatar.setUnderwear(profile.active.underwear)
      syncProfileToState()
    },
    onResetUnderwear: () => {
      if (!profile || !avatar) return
      profile.active.underwear = { ...defaultUnderwear }
      avatar.setUnderwear(profile.active.underwear)
      recordEdit()
    },
    onChooseEyeShape: (preset: { Almond: number; Upturn: number }) => {
      if (!profile || !avatar) return
      profile.active.shapes.Almond = preset.Almond
      profile.active.shapes.Upturn = preset.Upturn
      avatar.setShapes(profile.active.shapes)
      avatar.blinkNow()
      recordEdit()
    },
    onPreviewShape: (shapeKey: string, value: number) => {
      if (!profile || !avatar) return
      profile.active.shapes[shapeKey] = value
      avatar.setShapes(profile.active.shapes)
      syncProfileToState()
    },
    onResetShapes: (keys: string[]) => {
      if (!profile || !avatar) return
      for (const key of keys) delete profile.active.shapes[key]
      avatar.setShapes(profile.active.shapes)
      recordEdit()
    },
    onCommitEdit: () => {
      if (profile) recordEdit()
    },
    // An interrupted drag puts back the value from before it started.
    onCancelEdit: () => {
      if (profile && lastEdit) showDraft(structuredClone(lastEdit))
    },
    onCycleLighting: () => {
      wardrobeState.lightingLabel = `Lighting: ${effects.cycleLighting()}`
    },
    onReactPose: () => {
      if (avatar) effects.react(avatar, 'pose')
    },
    onToggleHeadwear: async () => {
      if (isLoading || !profile) return
      const wasHidden = wardrobeState.isHeadwearHidden
      wardrobeState.isHeadwearHidden = !wasHidden
      const wasShown = await showDraft(profile)
      if (isOpen && !wasShown) wardrobeState.isHeadwearHidden = wasHidden
    },
    onRequestThumbs: (list: any[]) => {
      if (catalog) thumbnails.request(list)
    },
    onReadFavorites: readStoredLooks,
    onWearFavorite: wearFavorite
  })

  const update = (dt: number) => {
    ensurePreview()
    preview?.update(dt)
    if (avatar && preview) effects.update(avatar, dt, preview.getFrontAngle())
  }

  const render = () => {
    // The island leaves its night exposure on the shared renderer.
    const exposure = game.renderer.toneMappingExposure
    game.renderer.toneMappingExposure = 1
    game.renderer.render(scene, camera)
    game.renderer.toneMappingExposure = exposure
  }

  return { open, close, update, render, isOpen: () => isOpen }
}
