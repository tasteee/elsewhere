import * as T from 'three/webgpu'
import {
  buildItemIndex,
  clothingSlots,
  createAvatar,
  defaultUnderwear,
  getSource,
  getWornSlots,
  loadCatalog
} from './wardrobe.js'
import {
  createDefaultProfile,
  maxSavedLooks,
  readProfile,
  writeProfile
} from './profile.js'
import { hasHeadwear, isHeadAccessory, withoutHeadwear } from './hair.js'
import { createFittingCamera } from './fitting-camera.js'
import { createFittingEffects } from './fitting-effects.js'
import {
  wardrobeState,
  type DyeRole,
  type WardrobeCatalog,
  type WardrobePreset,
  type WardrobeTab
} from '../../state/wardrobe.svelte'

const maxUndoSteps = 24

export interface FittingStageOptions {
  renderer: T.WebGPURenderer
  toast: (message: string) => void
  canSave: boolean
  onClose: (appearance: any) => void
}

export const createFittingStage = (game: FittingStageOptions) => {
  const scene = new T.Scene()
  scene.background = new T.Color('#e4e8f2')
  const camera = new T.PerspectiveCamera(28, 1, 0.1, 50)
  const turntable = new T.Group()
  scene.add(turntable)

  const hemisphere = new T.HemisphereLight('#ffffff', '#c9cfe0', 1.9)
  const key = new T.DirectionalLight('#fff3e0', 2.4)
  key.position.set(2.4, 3.6, 3.2)
  const rim = new T.DirectionalLight('#cfe0ff', 1.1)
  rim.position.set(-3, 2.2, -2.6)
  scene.add(hemisphere, key, rim)

  const floorMaterial = new T.MeshBasicMaterial({ color: '#d3d9e8' })
  const floor = new T.Mesh(new T.CircleGeometry(0.62, 48), floorMaterial)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.002
  scene.add(floor)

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
  const history: any[] = []
  const future: any[] = []

  const getFrame = () => {
    const tab = wardrobeState.activeTab
    if (tab === 'face') return 'face'
    if (tab === 'hair') return 'hair'
    if (tab !== 'clothes') return 'body'
    const cat = wardrobeState.clothesCategory
    if (cat === 'hat' || cat === 'accessory') return 'accessory'
    if (cat === 'hosiery' || cat === 'underwear') return 'bottom'
    return cat
  }

  let preview: ReturnType<typeof createFittingCamera> | null = null
  const ensurePreview = () => {
    if (preview || !wardrobeState.stageEl || !wardrobeState.topEl || !wardrobeState.trayEl) return
    preview = createFittingCamera({
      stage: wardrobeState.stageEl,
      top: wardrobeState.topEl,
      tray: wardrobeState.trayEl,
      camera,
      turntable,
      getFrame
    })
  }

  const effects = createFittingEffects({
    scene,
    floor: floorMaterial,
    fill: hemisphere,
    key,
    rim
  })

  const resize = () => preview?.resize()

  const syncDyeRoles = () => {
    if (!avatar || !profile) {
      wardrobeState.dyeRoles = []
      return
    }
    const slot = wardrobeState.clothesCategory
    if (slot === 'underwear') {
      wardrobeState.dyeRoles = []
      return
    }
    const worn = getWornSlots(profile.active.slots)
    const itemId = worn[slot]
    wardrobeState.dyeRoles = itemId ? (avatar.getRoles(slot) as DyeRole[]) : []
  }

  const syncProfileToState = () => {
    wardrobeState.profile = profile
    wardrobeState.revision += 1
    syncDyeRoles()
  }

  const syncActions = () => {
    wardrobeState.isLoading = isLoading
    wardrobeState.isDirty = isDirty
    wardrobeState.canUndo = !isLoading && history.length > 0
    wardrobeState.canRedo = !isLoading && future.length > 0
  }

  const setLoading = (value: boolean, isSwitchingHair = false) => {
    wardrobeState.isSwitchingHair = isSwitchingHair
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

  const showDraft = async (next: any, isSwitchingHair = false) => {
    const ticket = ++requestCount
    setLoading(true, isSwitchingHair)
    wardrobeState.statusText = 'Loading…'
    try {
      const isHair = wardrobeState.activeTab === 'hair'
      const slots = next.active.slots
      const hideHeadwear = isHair && (wardrobeState.isHeadwearHidden || isSwitchingHair)
      const appearance = hideHeadwear ? { ...next.active, slots: withoutHeadwear(slots) } : next.active
      const wasShown = await avatar.setLook(appearance)
      if (!isOpen || ticket !== requestCount || !wasShown) return false
      profile = next
      wardrobeState.hasHeadwear = isHair && hasHeadwear(slots)
      if (isHair) wardrobeState.isHeadwearHidden = hideHeadwear
      wardrobeState.statusText = ''
      syncProfileToState()
      return true
    } catch (error) {
      console.error(error)
      if (isOpen && ticket === requestCount) {
        wardrobeState.statusText = 'That piece could not load'
      }
      return false
    } finally {
      if (isOpen && ticket === requestCount) setLoading(false)
    }
  }

  const requestLook = async (mutate: (draft: any) => void, slot: string | null = null) => {
    const isSwitchingHair = slot === 'hair' || slot === 'fringe'
    if (!profile || (isLoading && !(isSwitchingHair && wardrobeState.isSwitchingHair))) return
    const next = structuredClone(profile)
    mutate(next)
    if (!isLoading && JSON.stringify(next) === JSON.stringify(profile)) return
    effects.reset()
    if (slot) effects.primeSound()
    const wasShown = await showDraft(next, isSwitchingHair)
    if (!wasShown) return
    recordEdit()
    if (slot) {
      effects.animateSlot(avatar, slot)
      effects.react(avatar, slot)
      effects.playCloth()
    }
    syncProfileToState()
    resize()
  }

  const restoreEdit = async (from: any[], to: any[]) => {
    const next = from.at(-1)
    if (isLoading || !next) return
    const before = structuredClone(profile)
    effects.reset()
    const wasShown = await showDraft(next)
    if (!wasShown) return
    from.pop()
    to.push(before)
    lastEdit = structuredClone(profile)
    updateDirtyStatus()
    syncProfileToState()
    resize()
  }

  const chooseItem = (slot: string, itemId: string | null) =>
    requestLook(draft => {
      const slots = draft.active.slots
      if (slot === 'top' || slot === 'bottom') slots.dress = null
      const wantsHighBun = slot === 'hair' && itemId === 'Hair_Bun'
      if (wantsHighBun || (slot === 'accessory' && isHeadAccessory(itemId))) slots.hat = null
      if (slot === 'hat' && itemId && isHeadAccessory(slots.accessory)) slots.accessory = null
      slots[slot] = itemId
      wardrobeState.dyeChannel = null
    }, slot)

  const chooseLook = (preset: WardrobePreset) =>
    requestLook(draft => {
      for (const slot of clothingSlots) {
        const isSeparate = slot === 'top' || slot === 'bottom'
        if (preset.slots.dress && isSeparate) continue
        draft.active.slots[slot] = preset.slots[slot] ?? null
      }
      if (!wardrobeState.includesPresetAppearance) return
      draft.active.colors = { ...preset.colors }
      draft.active.slots.fringe = preset.slots.fringe
      draft.active.slots.hair = preset.slots.hair
    })

  const selectTab = async (tabId: WardrobeTab) => {
    if (isLoading) return
    const previousTab = wardrobeState.activeTab
    const wasHidden = wardrobeState.isHeadwearHidden
    wardrobeState.activeTab = tabId
    wardrobeState.dyeChannel = null
    const isHair = tabId === 'hair'
    if (isHair && tabId !== previousTab) wardrobeState.isHeadwearHidden = true
    if (profile && hasHeadwear(profile.active.slots) && (isHair || previousTab === 'hair') && tabId !== previousTab) {
      const wasShown = await showDraft(profile)
      if (!isOpen) return
      if (!wasShown) {
        wardrobeState.activeTab = previousTab
        wardrobeState.isHeadwearHidden = wasHidden
      }
    }
    syncDyeRoles()
    resize()
    preview?.selectFrame(getFrame())
  }

  const selectClothesCategory = (category: string) => {
    wardrobeState.clothesCategory = category
    wardrobeState.dyeChannel = null
    syncDyeRoles()
    resize()
    preview?.selectFrame(getFrame())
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
    wardrobeState.nameDialogOpen = false
    window.removeEventListener('resize', resize)
    ;(previousFocus as HTMLElement | null)?.focus?.()
    game.onClose(appearance)
  }

  const close = (appearance: any = null) => {
    if (!isOpen) return
    if (isDirty) {
      wardrobeState.discardOpen = true
      return
    }
    finishClose(appearance)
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
    const applied = structuredClone(profile.active)
    isDirty = false
    close(applied)
  }

  const applySession = () => {
    if (isLoading || !isDirty) return
    sessionProfile = structuredClone(profile)
    const applied = structuredClone(sessionProfile.active)
    isDirty = false
    close(applied)
  }

  const prepareAvatar = async () => {
    const loaded = (await loadCatalog()) as WardrobeCatalog
    catalog = loaded
    wardrobeState.catalog = loaded
    wardrobeState.itemIndex = buildItemIndex(loaded) as Record<string, any[]>
    if (avatar) return
    const preset =
      loaded.presets.find(item => item.id === loaded.defaultPreset) ?? loaded.presets[0]
    const baseScene = await getSource(preset)
    if (avatar) return
    avatar = createAvatar(loaded, baseScene)
  }

  const open = async () => {
    if (isOpen) return
    isOpen = true
    isDirty = false
    history.length = 0
    future.length = 0
    previousFocus = document.activeElement
    document.body.classList.add('fitting')
    profile = null
    wardrobeState.profile = null
    wardrobeState.hasHeadwear = false
    wardrobeState.isHeadwearHidden = true
    wardrobeState.isOpen = true
    wardrobeState.drawerLevel = 'normal'
    wardrobeState.showSessionFallback = false
    setLoading(true)
    wardrobeState.statusText = 'Loading…'
    const ticket = ++requestCount
    window.addEventListener('resize', resize)
    queueMicrotask(() => {
      ensurePreview()
      resize()
    })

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
      selectTab(wardrobeState.activeTab)
      updateDirtyStatus()
      if (!wasShown) wardrobeState.statusText = 'Some pieces could not load. Previewing Track.'
    } catch (error) {
      console.error(error)
      if (!isOpen || ticket !== requestCount) return
      wardrobeState.statusText = 'The wardrobe could not open'
    }
  }

  // Wire all WardrobeState actions
  wardrobeState.onClose = () => close()
  wardrobeState.onConfirmDiscard = () => finishClose(null)
  wardrobeState.onApply = applyProfile
  wardrobeState.onApplySession = applySession
  wardrobeState.onUndo = () => restoreEdit(history, future)
  wardrobeState.onRedo = () => restoreEdit(future, history)
  wardrobeState.onSelectTab = selectTab
  wardrobeState.onSelectClothesCategory = selectClothesCategory
  wardrobeState.onChooseLook = chooseLook
  wardrobeState.onChooseItem = chooseItem
  wardrobeState.onLoadSavedLook = appearance =>
    requestLook(draft => {
      draft.active = structuredClone(appearance)
    })
  wardrobeState.onSaveNamedLook = name => {
    if (!profile || !name || profile.looks.length >= maxSavedLooks) return
    const appearance = structuredClone(profile.active)
    const id = crypto.randomUUID?.() ?? String(Date.now())
    profile.looks.push({ id, name, appearance })
    recordEdit()
  }
  wardrobeState.onRemoveNamedLook = id => {
    if (!profile) return
    profile.looks = profile.looks.filter((look: any) => look.id !== id)
    recordEdit()
  }
  wardrobeState.onPreviewAppearanceColor = (colorKey, hex) => {
    if (!profile || !avatar) return
    profile.active.colors[colorKey] = hex
    avatar.setColors(profile.active.colors, colorKey)
    syncProfileToState()
  }
  wardrobeState.onCommitEdit = recordEdit
  wardrobeState.onSelectDyeChannel = (slot, role) => {
    const next = wardrobeState.dyeChannel === role ? null : role
    wardrobeState.dyeChannel = next
    if (next && avatar) effects.flashDye(avatar, slot, role)
  }
  wardrobeState.onPreviewDye = (slot, itemId, role, hex) => {
    if (!profile || !avatar) return
    const dyes = profile.active.dyes
    dyes[slot] = dyes[slot] ?? {}
    dyes[slot][itemId] = dyes[slot][itemId] ?? {}
    dyes[slot][itemId][role] = hex
    avatar.setDyes(dyes, slot)
    syncProfileToState()
  }
  wardrobeState.onResetDye = (slot, itemId) => {
    if (!profile || !avatar) return
    if (profile.active.dyes[slot]) delete profile.active.dyes[slot][itemId]
    avatar.setDyes(profile.active.dyes, slot)
    wardrobeState.dyeChannel = null
    recordEdit()
  }
  wardrobeState.onPreviewUnderwear = change => {
    if (!profile || !avatar) return
    profile.active.underwear = profile.active.underwear ?? { ...defaultUnderwear }
    Object.assign(profile.active.underwear, change)
    avatar.setUnderwear(profile.active.underwear)
    syncProfileToState()
  }
  wardrobeState.onSaveUnderwear = change => {
    wardrobeState.onPreviewUnderwear(change)
    recordEdit()
  }
  wardrobeState.onChooseEyeShape = preset => {
    if (!profile || !avatar) return
    profile.active.shapes.Almond = preset.Almond
    profile.active.shapes.Upturn = preset.Upturn
    avatar.setShapes(profile.active.shapes)
    avatar.blinkNow()
    recordEdit()
  }
  wardrobeState.onPreviewShape = (shapeKey, value) => {
    if (!profile || !avatar) return
    profile.active.shapes[shapeKey] = value
    avatar.setShapes(profile.active.shapes)
    syncProfileToState()
  }
  wardrobeState.onResetShapes = keys => {
    if (!profile || !avatar) return
    for (const shapeKey of keys) delete profile.active.shapes[shapeKey]
    avatar.setShapes(profile.active.shapes)
    recordEdit()
  }
  wardrobeState.onCycleLighting = () => {
    wardrobeState.lightingLabel = `Lighting: ${effects.cycleLighting()}`
  }
  wardrobeState.onReactPose = () => {
    if (avatar) effects.react(avatar, 'pose')
  }
  wardrobeState.onToggleHeadwear = async () => {
    if (isLoading || !profile) return
    const wasHidden = wardrobeState.isHeadwearHidden
    wardrobeState.isHeadwearHidden = !wasHidden
    const wasShown = await showDraft(profile)
    if (isOpen && !wasShown) wardrobeState.isHeadwearHidden = wasHidden
  }
  wardrobeState.onResize = resize

  const update = (dt: number) => {
    preview?.update(dt)
    if (avatar && preview) effects.update(avatar, dt, preview.getFrontAngle())
  }

  const render = () => {
    game.renderer.render(scene, camera)
  }

  return { open, close, update, render, isOpen: () => isOpen }
}
