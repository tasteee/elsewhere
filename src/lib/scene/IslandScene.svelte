<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { T as Threlte, useTask, useThrelte } from '@threlte/core/webgpu'
  import * as T from 'three/webgpu'

  import {
    configureRenderer,
    saveQualityPreference,
    type GraphicsConfig,
    type GraphicsInfo,
    type QualityPreference
  } from '../engine/rendererSetup'
  import {
    buildInitialRecords,
    createModelCache,
    createStarterMeshFactory,
    createToonPalette,
    createUid,
    getAssetBase,
    starterAssets
  } from '../engine/islandData'
  import { createSeatingController } from '../engine/seating'
  import { createVfxSystem, type AppModeT, type VfxSystemT } from '../engine/vfxSystem'
  import { gameState, type CameraView, type InteractOption } from '../state/game.svelte'
  import { atmosphereState } from '../state/atmosphere.svelte'
  import { sessionState } from '../state/session.svelte'
  import { capturePendingThumbnail, saveIslandHomes, saveIslandRecords } from '../state/islandSync'
  import {
    editorState,
    type CatalogFinish,
    type InspectorView,
    type LightState,
    type StyleState,
    type TelemetryState
  } from '../state/editor.svelte'
  import { applyItemStyle } from '../engine/itemStyle.js'

  import TerrainLayer from './TerrainLayer.svelte'
  import MapLocator from './MapLocator.svelte'

  import { land, height, shore, getWaterLevel } from '../engine/landscape.js'
  import { createAmbientLife, type AmbientFrameT, type AmbientSeasonT } from '../engine/ambientLife'
  import { createShadows } from '../engine/meadow.js'
  import { createScenery } from '../engine/scenery.js'
  import { createStudio } from '../engine/studio.js'
  import { createEditorHistory } from '../engine/editorHistory.js'
  import { createSoftCorners } from '../engine/softcorners.js'
  import { createLights } from '../engine/lights.js'
  import { createPlayerTorch } from '../engine/lighting/player-torch.js'
  import { createPhotoMode } from '../engine/photo.js'
  import { createWeather } from '../engine/weather.js'
  import { createAtmosphere } from '../engine/atmosphere.js'
  import { createVignette } from '../engine/vignette.js'
  import { createDust } from '../engine/fireflies.js'
  import { createEmbers } from '../engine/embers.js'
  import { createGamePost } from '../engine/gamepost.js'
  import { createEnvironment } from '../engine/lighting/environment.js'
  import { createBaselineSession } from '../engine/baseline.js'
  import { createMotion } from '../engine/motion.js'
  import { createBuilder } from '../engine/builder.js'
  import { createFittingStage } from '../engine/avatars/fittingStage'
  import { createPlayerAvatar } from '../engine/avatars/player.js'
  import { createInteraction } from '../engine/interact.js'
  import { createViewpoint } from '../engine/viewpoint.js'
  import { startFollowZoom, wideDistance, closeDistance, followTilt } from '../engine/gestures.js'
  import { bindOrbit, bindPad, stick, orbit } from '../engine/controls.js'
  import { getPlant } from '../engine/plants.js'

  interface Props {
    graphicsConfig: GraphicsConfig
    baselineChoice: any
    probe: ((step: string) => void) | null
  }

  let { graphicsConfig, baselineChoice, probe }: Props = $props()

  const { renderer, scene, size, renderStage } = useThrelte()

  const initialBaselineChoice = untrack(() => baselineChoice)
  const saved = initialBaselineChoice ? null : sessionState.openingRecords
  const baseline = initialBaselineChoice
    ? { ...initialBaselineChoice, ...initialBaselineChoice.buildScene() }
    : null

  let cameraRef = $state.raw<T.PerspectiveCamera | undefined>(undefined)
  let hemiRef = $state.raw<T.HemisphereLight | undefined>(undefined)
  let sunRef = $state.raw<T.DirectionalLight | undefined>(undefined)
  let groundRef = $state.raw<T.Mesh | undefined>(undefined)
  let oceanRef = $state.raw<T.Mesh | undefined>(undefined)
  let pondRef = $state.raw<T.Mesh | undefined>(undefined)
  let meadowRef = $state.raw<T.Object3D | undefined>(undefined)
  let haloRef = $state.raw<T.Mesh | undefined>(undefined)
  let dotRef = $state.raw<T.Mesh | undefined>(undefined)

  let tickFn: ((dt: number, now: number) => void) | null = null
  let renderFn: (() => void) | null = null
  let resizeFn: (() => void) | null = null
  let graphicsInfo: GraphicsInfo | null = null
  let vfxRef: VfxSystemT | null = null
  let lastMobileFrame = -Infinity
  let skippedMobileFrame = false
  let pendingDelta = 0
  const isDebug = typeof location !== 'undefined' && location.search.includes('debug')
  let debugFrames = 0
  let debugTickSum = 0
  let debugRenderSum = 0
  let debugLastSample = 0

  $effect(() => {
    const _w = $size.width
    const _h = $size.height
    if (_w > 0 && _h > 0) resizeFn?.()
  })

  $effect(() => {
    const isReduced = atmosphereState.isReduced
    vfxRef?.setReduceMotion(isReduced)
  })

  $effect(() => {
    const tier = atmosphereState.activeTier
    vfxRef?.setQualityTier(tier)
  })

  useTask(
    delta => {
      if (!tickFn || !graphicsInfo || graphicsInfo.isLost()) return
      const now = performance.now()
      // Keeps the time of skipped frames, so the 30 fps limit does not slow the game.
      pendingDelta += delta
      if (gameState.isMobile && now - lastMobileFrame < 31) {
        skippedMobileFrame = true
        return
      }
      skippedMobileFrame = false
      lastMobileFrame = now
      try {
        const t0 = isDebug ? performance.now() : 0
        const step = Math.min(pendingDelta, 0.05)
        pendingDelta = 0
        tickFn(step, now)
        if (isDebug) {
          debugTickSum += performance.now() - t0
          debugFrames += 1
        }
        graphicsInfo.markHealthy()
      } catch (error) {
        console.error(error)
        probe?.('Rendering stopped')
        gameState.showProblem('The island stopped rendering. Retry to reopen your saved island.')
      }
    },
    { autoInvalidate: false }
  )

  useTask(
    () => {
      if (skippedMobileFrame || !renderFn || !graphicsInfo || graphicsInfo.isLost()) return
      try {
        const t0 = isDebug ? performance.now() : 0
        renderFn()
        if (isDebug) debugRenderSum += performance.now() - t0
      } catch (error) {
        console.error(error)
        probe?.('Rendering stopped')
        gameState.showProblem('The island stopped rendering. Retry to reopen your saved island.')
      }
    },
    { stage: renderStage, autoInvalidate: false }
  )

  onMount(() => {
    const camera = cameraRef
    const hemi = hemiRef
    const sun = sunRef
    const ground = groundRef
    const ocean = oceanRef
    const pond = pondRef
    const meadow = meadowRef
    const halo = haloRef
    const dot = dotRef
    if (!camera || !hemi || !sun || !ground || !ocean || !pond || !meadow || !halo || !dot) return

    scene.background = new T.Color('#a8dfe1')
    scene.fog = new T.Fog('#a8dfe1', 55, 125)

    const graphics = configureRenderer(renderer, graphicsConfig, probe, gameState.showProblem)
    graphicsInfo = graphics
    renderer.setPixelRatio(graphicsConfig.pixelRatio)
    renderer.setSize(window.innerWidth, window.innerHeight)
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight)
    camera.updateProjectionMatrix()

    sun.castShadow = graphics.settings.usesShadows
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, far: 240 })
    sun.shadow.bias = -0.0005
    scene.add(sun.target)

    const palette = createToonPalette()
    const { make, box, ball } = createStarterMeshFactory(palette)

    const softCorners = createSoftCorners({
      settings: graphics.settings,
      isMobile: gameState.isMobile,
      camera
    })
    ;(window as any).softCornerStats = softCorners.stats

    const scenery = createScenery({
      renderer,
      scene,
      camera,
      sun,
      hemi,
      bakePlant: (...args: any[]) => softCorners.bakeShared(...args)
    })

    const shadows = createShadows(scene)
    let lights: any = null
    const baselineSession = baseline
      ? createBaselineSession(baseline, graphics, softCorners, probe, () => lights?.getStats())
      : null

    let debugInterval: ReturnType<typeof setInterval> | undefined
    if (isDebug) {
      debugLastSample = performance.now()
      debugInterval = setInterval(() => {
        const now = performance.now()
        const sec = Math.max(0.001, (now - debugLastSample) / 1000)
        const fps = Math.round(debugFrames / sec)
        const avgTick = debugFrames ? (debugTickSum / debugFrames).toFixed(1) : '0.0'
        const avgRender = debugFrames ? (debugRenderSum / debugFrames).toFixed(1) : '0.0'
        debugFrames = 0
        debugTickSum = 0
        debugRenderSum = 0
        debugLastSample = now
        const buf = renderer.getDrawingBufferSize(new T.Vector2())
        gameState.debugText =
          `${fps} fps · tick ${avgTick}ms · render ${avgRender}ms · ${buf.x}×${buf.y} (${graphics.backend} ${graphics.tier})\n` +
          JSON.stringify(softCorners.stats, null, 1)
      }, 700)
    }

    const getModel = createModelCache({
      usesEnvironment: graphics.settings.usesEnvironment,
      makeStarter: make
    })

    let studio: any
    let needsShadows = true
    let building = false
    const objects = new Map<string, T.Object3D>()
    let records = buildInitialRecords(saved, baseline?.items)

    const toast = (message: string) => gameState.toast(message)
    const save = () => {
      needsShadows = true
      if (baseline) return
      saveIslandRecords(records, sessionState.playMode === 'guest', studio?.getState?.())
    }

    const add = async (record: any) => {
      record.asset = getPlant(record, shore(record.x, record.z))
      const g = await getModel(record.asset)
      const floor = studio?.houses.floorAt(record.x, record.z, record.storey || 0)
      const base = floor ?? height(record.x, record.z)
      g.position.set(record.x, base + (record.lift || 0), record.z)
      g.rotation.y = record.r || 0
      g.scale.setScalar(record.scale || 1)
      g.userData.record = record
      if (record.style) applyItemStyle(g, record.style, graphics.settings.usesEnvironment)
      softCorners.prepareObject(g)
      scenery.register(g)
      objects.set(record.uid, g)
      studio?.houses.anchorObject(g)
      needsShadows = true
      return g
    }

    const placementLoads = records.map(async record => {
      if (!land(record.x, record.z)) return
      try {
        await add(record)
      } catch {
        baselineSession?.onModelFailure(record)
        toast('Some models could not load')
      }
    })
    if (baselineSession) Promise.all(placementLoads).then(baselineSession.onModelsReady)

    // Player Avatar + Fallback procedural rig
    const avatar = new T.Group()
    scene.add(avatar)
    const shirt = palette.mat('#e9aa57')
    ball(avatar, 0, 1.04, 0, 0.39, shirt, 1.15)
    ball(avatar, 0, 1.75, 0, 0.43, palette.cream)
    ball(avatar, 0, 1.98, -0.04, 0.43, palette.wood, 0.65)
    for (const x of [-0.15, 0.15]) ball(avatar, x, 1.76, 0.39, 0.045, palette.dark)
    const legs = [-0.16, 0.16].map(x => box(avatar, x, 0.38, 0, 0.19, 0.76, 0.23, palette.dark))
    avatar.position.set(-1, height(-1, 1), 1)
    avatar.rotation.y = Math.PI / 4
    for (const side of [-1, 1]) {
      ball(avatar, side * 0.39, 1.06, 0, 0.135, shirt, 1.65)
      ball(avatar, side * 0.39, 0.85, 0, 0.115, palette.cream)
    }

    const waist = new T.Group()
    waist.position.y = 1.05
    const fallbackVisual = new T.Group()
    for (const part of [...avatar.children]) {
      part.position.y -= waist.position.y
      fallbackVisual.add(part)
    }
    waist.add(fallbackVisual)
    avatar.add(waist)

    const fallbackHead = new T.Group()
    fallbackHead.position.y = 0.7
    for (const part of fallbackVisual.children.slice(1, 5)) {
      part.position.y -= fallbackHead.position.y
      fallbackHead.add(part)
    }
    fallbackVisual.add(fallbackHead)

    const playerAvatar = createPlayerAvatar({
      waist,
      fallback: fallbackVisual,
      fallbackHead,
      toast
    })
    if (!baseline) playerAvatar.start()

    const placeBaselinePlayer = (share: number) => {
      const x = T.MathUtils.lerp(baseline.start[0], baseline.end[0], share)
      const z = T.MathUtils.lerp(baseline.start[1], baseline.end[1], share)
      const floor = studio?.houses.floorAt(x, z, 0)
      avatar.position.set(x, floor ?? height(x, z), z)
    }
    if (baseline) placeBaselinePlayer(0)

    const motion = createMotion(avatar.position)
    const seating = createSeatingController({
      avatar,
      waist,
      objects,
      motion,
      playerAvatar,
      toast,
      setJumpLabel: gameState.setJumpState
    })

    const animateJump = (grounded: boolean, stride: number, dt: number) => {
      const pose = motion.getPose()
      const progress = grounded ? 1 : pose.progress
      const tuck = Math.sin(progress * Math.PI) ** 2
      const rotation = progress * progress * (3 - 2 * progress)
      const complete = progress >= 1
      waist.rotation.x = complete ? 0 : rotation * Math.PI * 2
      waist.position.y = 1.05 - pose.stepOffset
      waist.scale.y = 1 - 0.16 * tuck
      legs[0].rotation.x = stride * (1 - tuck) - tuck * 1.28
      legs[1].rotation.x = -stride * (1 - tuck) - tuck * 1.28
      playerAvatar.animate(stride, tuck, dt)
      const label = pose.canBoost ? 'Boost' : pose.canFlip ? 'Flip' : 'Jump'
      gameState.setJumpState(label, pose.canFlip || pose.canBoost)
    }

    const keys = new Set<string>()
    const roomProbe = new T.Vector3()
    const vfx = createVfxSystem({
      isIndoors: (x, y, z) => Boolean(studio?.houses.locate(roomProbe.set(x, y, z))),
      scene,
      camera,
      qualityTier: graphics.tier,
      isReduceMotion: atmosphereState.isReduced,
      mode: 'play'
    })
    vfxRef = vfx

    const lightingWorld = {
      scene,
      camera,
      objects,
      avatar,
      settings: graphics.settings,
      locate: (position: T.Vector3) => studio?.houses.locate(position),
      getWindows: () => studio?.houses.windows,
      getLightWalls: () => studio?.houses.getLightWalls(),
      isLightOpening: (wall: any) => studio?.houses.isLightOpening(wall),
      isLightBlocked: (from: T.Vector3, to: T.Vector3) => studio?.houses.isLightBlocked(from, to),
      onLightToggleOn: (info: { anchor: T.Vector3; color: string; object: T.Object3D; record: any }) => {
        const floorY =
          studio?.houses.floorAt(info.anchor.x, info.anchor.z, info.record?.storey || 0) ??
          height(info.anchor.x, info.anchor.z)
        vfx.emitLightToggleOn(info.anchor.x, info.anchor.y, info.anchor.z, info.color, floorY)
      }
    }

    lights = createLights(lightingWorld)
    const ambientLife = createAmbientLife({
      vfx,
      getGroundHeight: height,
      getWaterLevel,
      isDryLand: land,
      getShoreDistance: shore,
      isIndoors: (x, y, z) => Boolean(studio?.houses.locate(roomProbe.set(x, y, z))),
      forEachLantern: visit => lights.forEachOutdoorLight(visit)
    })
    const ambientFrame: AmbientFrameT = {
      focusX: 0,
      focusZ: 0,
      dayFactor: 1,
      season: 'Summer',
      weather: 'clear',
      rain: 0,
      wind: 0,
      windDegrees: 0
    }
    const playerTorch = baseline ? null : createPlayerTorch(lightingWorld, waist)
    const daylight = createAtmosphere(
      { scene, camera, sun, hemi, focus: avatar, settings: graphics.settings },
      baseline?.hours
    )
    if (baseline?.mood) daylight.setMood(baseline.mood)
    daylight.setVfxListener((atmosphere: any) => vfx.syncAtmosphere(atmosphere))
    if (graphics.settings.usesEnvironment) {
      const environment = createEnvironment(renderer)
      scene.environment = environment.build({
        top: '#add6e5',
        horizon: '#e6d7bc',
        bottom: '#957962'
      })
    }

    const dust = createDust(scene)
    const embers = createEmbers(scene)
    const weather = createWeather({
      scene,
      isMobile: gameState.isMobile,
      isBaseline: Boolean(baseline),
      isSheltered: (position: T.Vector3) =>
        Boolean(
          studio?.houses.floorAt(position.x, position.z, 0) !== undefined ||
            studio?.houses.floorAt(position.x, position.z, 1) !== undefined
        )
    })
    vfx.setReduceMotion(weather.get().isReduced)

    const qualityParams = new URLSearchParams(location.search)
    const canUseBloom = graphics.tier === 'medium' && baseline?.overrides.post !== false
    const hasBloom = canUseBloom && qualityParams.get('bloom') === 'on'
    const usesPost = graphics.settings.usesComposer || hasBloom
    const gamePost = usesPost
      ? createGamePost(renderer, scene, camera, { ...graphics.settings, selectiveBloom: hasBloom }, daylight)
      : null
    const phoneVignette = !usesPost && baseline?.overrides.post !== false ? createVignette() : null

    atmosphereState.attach(daylight, weather, {
      canUseBloom,
      hasBloom,
      qualityPreference: graphics.preference,
      activeTier: graphics.tier,
      backend: graphics.backend,
      setBloom: (enabled: boolean) => {
        const url = new URL(location.href)
        url.searchParams.set('bloom', enabled ? 'on' : 'off')
        location.assign(url.href)
      },
      setQuality: (pref: QualityPreference) => {
        saveQualityPreference(pref)
        const url = new URL(location.href)
        url.searchParams.delete('tier')
        if (/^#tier-(high|medium|low)$/.test(url.hash)) url.hash = ''
        location.assign(url.href)
      }
    })

    let photoEffects: any = null
    const isPhotoEnabled = false
    gameState.isPhotoEnabled = isPhotoEnabled
    const photo = isPhotoEnabled
      ? createPhotoMode({
          camera,
          renderer,
          sky: daylight,
          weather,
          canFocus: graphics.settings.usesComposer,
          setEffects: (value: any) => {
            photoEffects = value
            gamePost?.setPhoto(value)
          }
        })
      : { isOpen: () => false, update: () => {}, saveShot: () => {}, open: (_f: any) => {} }

    const focus = new T.Vector3()
    gameState.onOpenPhoto = () => {
      if (!isPhotoEnabled || baseline) return
      gameState.closeSceneTools()
      keys.clear()
      studio?.cancel()
      photo.open(focus)
    }

    // The top bar's icon and clock follow the sky even with the studio closed.
    atmosphereState.syncFromSky()

    const history = createEditorHistory(({ canUndo, canRedo }: { canUndo: boolean; canRedo: boolean }) => {
      editorState.canUndo = canUndo
      editorState.canRedo = canRedo
    })
    editorState.onUndo = history.undo
    editorState.onRedo = history.redo
    editorState.getAssetBase = getAssetBase

    let cameraDrag: any = null
    const builder = createBuilder({
      history,
      isPaused: photo.isOpen,
      lights,
      vfx,
      camera,
      scene,
      ground,
      objects,
      scenery,
      save,
      toast,
      uid: createUid,
      add,
      starter: starterAssets,
      getModel,
      getBase: getAssetBase,
      usesEnvironment: graphics.settings.usesEnvironment,
      previewNight: (enabled: boolean) => daylight.setPreviewTime(enabled ? 0 : null),
      previewNeutral: (enabled: boolean) => daylight.setPreviewTime(enabled ? 12 : null),
      surface: renderer.domElement,
      cancelCamera: () => cameraDrag?.cancel(),
      inspect: (record: any) => studio.inspect(record),
      level: () => studio.level(),
      floorAt: (x: number, z: number, f: number) => studio.houses.floorAt(x, z, f),
      floors: () => studio.houses.floors,
      refreshShadows: () => {
        needsShadows = true
      },
      appendRecord: (record: any) => records.push(record),
      removeRecord: (record: any) => {
        records = records.filter(item => item.uid !== record.uid)
      },
      ui: {
        setOpen: (open: boolean) => (editorState.furnishOpen = open),
        setCatalog: (assets: any[]) => editorState.setCatalog(assets),
        setSelection: (record: any, name: string, finishes: CatalogFinish[], canReset: boolean) => {
          editorState.selectedRecord = record
          editorState.selectedName = name
          editorState.selectedFinishes = finishes
          editorState.canResetTransform = canReset
        },
        setTelemetry: (telemetry: TelemetryState) => (editorState.telemetry = telemetry),
        setInspectorView: (view: InspectorView) => (editorState.inspectorView = view),
        setLight: (light: LightState | null, nightPreview: boolean) => {
          editorState.selectedLight = light
          editorState.isNightPreview = nightPreview
        },
        setStyle: (style: StyleState | null) => {
          editorState.selectedStyle = style
        },
        closeSearch: () => editorState.closeSearch()
      }
    })

    editorState.onCardPointerDown = builder.startCatalogDrag
    editorState.onCardPointerMove = builder.updateCatalogDrag
    editorState.onCardPointerUp = builder.finishCatalogDrag
    editorState.onCardPointerCancel = builder.cancelCatalogDrag
    editorState.onDropAtCenter = builder.dropAtCenter
    editorState.onDeselect = builder.deselect
    editorState.onDuplicate = builder.duplicate
    editorState.onResetTransform = builder.resetTransform
    editorState.onRemoveItem = builder.remove
    editorState.onChangeAsset = builder.changeCurrentAsset
    editorState.onSetInspectorView = builder.setInspectorView
    editorState.onPreviewLight = builder.previewLight
    editorState.onChangeLight = builder.changeLight
    editorState.onCommitLightPreview = builder.commitLightPreview
    editorState.onToggleNightPreview = builder.toggleNightPreview
    editorState.onResetAnchor = builder.resetAnchor
    editorState.onSelectStyleSlot = builder.selectStyleSlot
    editorState.onPreviewStyleSlot = builder.previewStyleSlot
    editorState.onChangeStyleSlot = builder.changeStyleSlot
    editorState.onCommitStylePreview = builder.commitStylePreview
    editorState.onResetStyleSlot = builder.resetStyleSlot
    editorState.onResetAllStyle = builder.resetAllStyle
    editorState.onCopyStyle = builder.copyStyle
    editorState.onPasteStyle = builder.pasteStyle
    editorState.onSaveStylePalette = builder.saveStylePalette
    editorState.onApplyStylePalette = builder.applyStylePalette
    editorState.onRemoveStylePalette = builder.removeStylePalette
    editorState.onToggleNeutralPreview = builder.toggleNeutralPreview

    const fittingRoom = createFittingStage({
      renderer,
      toast,
      canSave: !baseline,
      onClose: (appearance: any) => {
        keys.clear()
        if (appearance) playerAvatar.refresh(appearance)
        vfx.setMode(resolveVfxMode())
      }
    })

    const resolveVfxMode = (): AppModeT => {
      if (fittingRoom.isOpen()) return 'wardrobe'
      if (photo.isOpen()) return 'photo'
      if (editorState.mode === 'furnish') return 'furnish'
      if (editorState.mode === 'build') return 'build'
      return 'play'
    }

    let movementPad: any = null
    const openFittingRoom = () => {
      gameState.closeSceneTools()
      keys.clear()
      movementPad?.reset()
      cameraDrag?.cancel()
      vfx.setMode('wardrobe')
      fittingRoom.open()
    }

    const interaction = createInteraction({
      scene,
      camera,
      avatar,
      objects,
      lights,
      toast,
      save,
      getRecords: () => records,
      getNight: () => daylight.getNight(),
      getYaw: () => orbit.yaw,
      getHouses: () => studio.houses,
      pickObjectHit: (event: any) => builder.pickObjectHit(event),
      isEnabled: () => !baseline && !building && !photo.isOpen() && !fittingRoom.isOpen(),
      getSeat: seating.getSeat,
      isPhoto: photo.isOpen,
      lookAt: playerAvatar.lookAt,
      createUi: (onPick: (key: string, optionId: string) => void) => {
        gameState.onPickInteract = onPick
        let lastActionsSig = ''
        let lastPipVisible = false
        let lastPipX = 0
        let lastPipY = 0
        let lastRippleVisible = false
        return {
          setActions: (key: string, options: InteractOption[], name = '') => {
            const visible = options.length > 0
            if (!visible && !gameState.interactVisible) return
            if (!visible) {
              lastActionsSig = ''
              gameState.interactVisible = false
              gameState.interactKey = ''
              gameState.interactName = ''
              gameState.interactOptions = []
              return
            }
            const sig =
              key + '|' + name + '|' + options.map(o => `${o.id}:${o.label}`).join('|')
            if (sig === lastActionsSig) return
            lastActionsSig = sig
            gameState.interactVisible = true
            gameState.interactKey = key
            gameState.interactName = name
            gameState.interactOptions = options
          },
          showPip: (x: number, y: number, visible: boolean) => {
            if (!visible && !lastPipVisible) return
            if (
              visible === lastPipVisible &&
              Math.abs(x - lastPipX) < 0.25 &&
              Math.abs(y - lastPipY) < 0.25
            ) {
              return
            }
            lastPipVisible = visible
            lastPipX = x
            lastPipY = y
            gameState.interactPip = { visible, x, y }
          },
          showRipple: (x: number, y: number, share: number, visible: boolean) => {
            if (!visible && !lastRippleVisible) return
            lastRippleVisible = visible
            gameState.interactRipple = {
              visible,
              x,
              y,
              scale: 0.35 + share * 1.4,
              opacity: 0.7 * (1 - share)
            }
          }
        }
      },
      actions: {
        startSeat: seating.startSeat,
        openWardrobe: () => {
          seating.standUp()
          openFittingRoom()
        }
      }
    })

    const jump = () => {
      if (building || photo.isOpen() || fittingRoom.isOpen()) return
      if (seating.getSeat()) return seating.standUp()
      motion.jump()
    }
    gameState.onJump = jump

    const handleTap = (event: PointerEvent) => {
      if (baseline || photo.isOpen() || fittingRoom.isOpen()) return
      if (building && !builder.isOpen()) return
      if (building) return builder.tap(event)
      if (interaction.tap(event)) gameState.trackHint('interact')
    }

    const canOrbit = () => !baseline && !photo.isOpen() && !fittingRoom.isOpen()
    cameraDrag = bindOrbit(
      renderer.domElement,
      () => {},
      handleTap,
      () => building,
      () => {
        if (!building && !photo.isOpen()) gameState.trackHint('rotate')
      },
      canOrbit
    )

    const padEl = document.getElementById('pad')
    const canMoveWithTouch = () =>
      !baseline && !building && !photo.isOpen() && !fittingRoom.isOpen()
    movementPad = padEl
      ? bindPad(padEl, renderer.domElement, canMoveWithTouch, handleTap)
      : { reset: () => {} }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (baseline || photo.isOpen() || fittingRoom.isOpen()) return
      if (sessionState.renamingId) return
      const target = event.target as HTMLElement | null
      if (target?.matches?.('input, select, textarea, [contenteditable], z-input')) return
      // Arrow keys and Space belong to the sky studio and settings while focused.
      if (target?.closest?.('.sky-panel, z-dialog, .game-menu')) return
      // Space on the focused menu button opens the menu instead of jumping.
      if (event.code === 'Space' && target?.closest?.('#sceneMenu')) return
      const key = event.key.toLowerCase()
      if (event.code === 'Space' && !event.repeat && !building) {
        event.preventDefault()
        jump()
      }
      keys.add(key)
      if (building && (event.ctrlKey || event.metaKey) && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) history.redo()
        else history.undo()
        return
      }
      if (building && !event.repeat && (key === 'q' || key === 'e')) {
        studio.orbitStep(key === 'q' ? -1 : 1)
      }
      if (key === 'escape' && building) studio.exit()
      if (key === 'e' && !building && !event.repeat && interaction.performPrimary()) {
        gameState.trackHint('interact')
      }
      if (key === 'r' && building) builder.rotate(1)
      const isZoomKey = key === '=' || key === '+' || key === '-'
      if (isZoomKey && !building && activeView !== 'map') {
        applyFollowZoom(followDistance + (key === '-' ? 6 : -6))
      }
    }
    const handleKeyUp = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase())
    const handleBlur = () => keys.clear()

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)

    let activeView: CameraView = 'follow'
    let followDistance = wideDistance

    const applyFollowZoom = (dist: number) => {
      followDistance = T.MathUtils.clamp(dist, closeDistance, wideDistance)
    }

    // Selecting the map while on it returns to following the player.
    const selectView = (view: CameraView) => {
      activeView = view === 'map' && activeView === 'map' ? 'follow' : view
      gameState.activeView = activeView
    }
    gameState.onSelectView = selectView
    selectView(activeView)

    const handlePlayWheel = (event: WheelEvent) => {
      if (baseline || building || photo.isOpen() || fittingRoom.isOpen() || activeView === 'map') return
      event.preventDefault()
      const scale = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? 160 : 1
      applyFollowZoom(followDistance + event.deltaY * scale * 0.04)
    }
    renderer.domElement.addEventListener('wheel', handlePlayWheel, { passive: false })

    let activePinch = false
    const endZoom = () => {
      activePinch = false
    }
    const startZoom = (start: any) => {
      if (activeView === 'map') return () => {}
      activePinch = true
      const view = {
        name: activeView,
        distance: followDistance,
        zoom: applyFollowZoom
      }
      const update = startFollowZoom(start, view)
      const yaw = orbit.yaw
      return (pair: any) => {
        if (!activePinch || activeView === 'map' || building) return
        const difference = pair.angle - start.angle
        const angle = Math.atan2(Math.sin(difference), Math.cos(difference))
        if (Math.abs(angle) > 0.05) orbit.yaw = yaw - angle
        update(pair)
      }
    }

    let editorTransition: { position: T.Vector3; rotation: T.Quaternion; age: number } | null = null
    const reducesMotion = matchMedia('(prefers-reduced-motion: reduce)')
    const startEditorTransition = () => {
      if (reducesMotion.matches) return
      editorTransition = {
        position: camera.position.clone(),
        rotation: camera.quaternion.clone(),
        age: 0
      }
    }

    studio = createStudio({
      baselineHouse: baseline?.house,
      initialHouse:
        sessionState.playMode === 'cloud'
          ? (sessionState.openingHomes ?? { walls: [], stairs: [] })
          : (sessionState.openingHomes ?? undefined),
      saveHouse: (homes: any) => saveIslandHomes(homes, sessionState.playMode === 'guest', records),
      history,
      isPaused: photo.isOpen,
      vfx,
      camera,
      scene,
      ground,
      scenery,
      add,
      appendRecord: (record: any) => records.push(record),
      removeRecord: (record: any) => {
        records = records.filter(item => item.uid !== record.uid)
      },
      save,
      surface: renderer.domElement,
      avatar,
      objects,
      builder,
      toast,
      uid: createUid,
      orbit,
      selectView,
      world: [
        ground,
        meadow,
        ocean,
        pond,
        shadows.mesh,
        daylight.dome,
        dust.points,
        embers.points
      ],
      cancelOrbit: cameraDrag.cancel,
      cancelPad: movementPad.reset,
      startZoom,
      endZoom,
      setBuilding: (value: boolean) => {
        if (value) seating.standUp(true)
        movementPad.reset()
        if (value !== building) startEditorTransition()
        avatar.visible = !value
        interaction.hide()
        endZoom()
        building = value
        gameState.mode = value ? 'build' : 'play'
        keys.clear()
        needsShadows = true
      },
      softCorners,
      dirty: () => {
        needsShadows = true
      },
      ui: {
        setTelemetry: (telemetry: TelemetryState) => (editorState.telemetry = telemetry),
        sync: (next: any) => {
          editorState.mode = next.mode
          editorState.storey = next.storey
          editorState.hasUpperFloor = next.hasUpperFloor
          editorState.wallView = next.wallView
          editorState.isGridEnabled = next.isGridEnabled
          editorState.buildTool = next.buildTool
          editorState.selectFilter = next.selectFilter ?? ''
          editorState.isMultiSelect = Boolean(next.isMultiSelect)
          editorState.selectionCount = Number(next.selectionCount ?? 0)
          editorState.deckTool = next.deckTool ?? 'Deck'
          editorState.pathSurface = next.pathSurface ?? 'Dirt'
          editorState.pathWidth = next.pathWidth ?? 'Standard'
          editorState.hasSelectedPath = Boolean(next.hasSelectedPath)
          editorState.greeneryMix = next.greeneryMix ?? 'grove'
          editorState.greeneryAssetId = next.greeneryAssetId ?? ''
          editorState.greeneryMode = next.greeneryMode ?? 'place'
          editorState.greenerySize = next.greenerySize ?? 'M'
          editorState.greeneryDensity = next.greeneryDensity ?? 0.6
          editorState.greeneryScaleVar = next.greeneryScaleVar ?? 0.25
          editorState.isRoomTool = next.isRoomTool
          editorState.buildCaption = next.buildCaption
          editorState.buildCaptionHidden = next.buildCaptionHidden
          editorState.buildDetails = next.buildDetails
          vfx.setMode(resolveVfxMode())
        }
      }
    })

    editorState.onSetMode = studio.setMode
    editorState.onToggleStorey = studio.toggleStorey
    editorState.onCycleWallView = studio.cycleWallView
    editorState.onToggleGrid = studio.toggleGrid
    editorState.onOrbitStep = studio.orbitStep
    editorState.onSelectBuildTool = studio.selectTool
    editorState.onToggleSelect = studio.toggleSelect
    editorState.onSetSelectFilter = studio.setSelectFilter
    editorState.onToggleMultiSelect = studio.toggleMultiSelect
    editorState.onSetDeckTool = studio.setDeckTool
    editorState.onSetPathSurface = studio.setPathSurface
    editorState.onSetPathWidth = studio.setPathWidth
    editorState.onEraseSelectedPath = studio.eraseSelectedPath
    editorState.onClearPathSelection = studio.clearPathSelection
    editorState.onSetGreeneryMix = studio.setGreeneryMix
    editorState.onSetGreeneryAsset = studio.setGreeneryAsset
    editorState.onSetGreeneryMode = studio.setGreeneryMode
    editorState.onSetGreenerySize = studio.setGreenerySize
    editorState.onSetGreeneryDensity = studio.setGreeneryDensity
    editorState.onSetGreeneryScaleVar = studio.setGreeneryScaleVar
    editorState.onToggleRoomTool = studio.toggleRoomTool

    let elapsed = 0
    let distance = 54
    let eyeHeight = avatar.position.y
    let prevAvatarX = avatar.position.x
    let prevAvatarZ = avatar.position.z
    let strideDistance = 0
    let isRightFoot = false
    const positionCamera = createViewpoint(camera)
    let mapBlend = 0

    const movePlayer = (dt: number, time: number) => {
      const right = keys.has('d') || keys.has('arrowright')
      const left = keys.has('a') || keys.has('arrowleft')
      const up = keys.has('w') || keys.has('arrowup')
      const down = keys.has('s') || keys.has('arrowdown')
      let x = stick.x + Number(right) - Number(left)
      let z = stick.z + Number(down) - Number(up)
      const deflection = Math.hypot(x, z)
      const isSteering = deflection > 0.15
      if (isSteering) interaction.cancelWalk()
      if (seating.updateSeated(dt, time, deflection)) {
        strideDistance = 0
        prevAvatarX = avatar.position.x
        prevAvatarZ = avatar.position.z
        eyeHeight += (avatar.position.y - eyeHeight) * (1 - Math.exp(-dt * 12))
        focus.set(avatar.position.x, eyeHeight + 0.65, avatar.position.z)
        return
      }
      const autoWalk = isSteering || building ? null : interaction.getWalkInput(dt)
      if (autoWalk) {
        x = autoWalk.x
        z = autoWalk.z
      }
      const speed = Math.min(1, Math.hypot(x, z))
      const moving = !building && speed > 0.05
      const angle = Math.atan2(x, z) + orbit.yaw
      const pace = moving ? speed * 4 : 0
      if (moving) {
        avatar.rotation.y = angle
        gameState.trackHint('move', dt)
      }
      const grounded = building
        ? true
        : motion.advance(dt, Math.sin(angle) * pace, Math.cos(angle) * pace)

      if (!building && !baselineSession) {
        const motionEvents = motion.getEvents()
        if (motionEvents.didTakeoff) {
          vfx.emitJumpTakeoff(avatar.position.x, motionEvents.takeoffY, avatar.position.z)
          strideDistance = 0
        }
        if (motionEvents.didLand && motionEvents.landingSpeed > 1.8) {
          vfx.emitJumpLanding(
            avatar.position.x,
            avatar.position.y,
            avatar.position.z,
            motionEvents.landingSpeed
          )
          strideDistance = 0
        }
        const stepDx = avatar.position.x - prevAvatarX
        const stepDz = avatar.position.z - prevAvatarZ
        const stepDist = Math.hypot(stepDx, stepDz)
        const isFullWalk = grounded && moving && speed >= 0.72 && stepDist > 0.001
        if (isFullWalk) {
          strideDistance += stepDist
          // The distance covered in one leg swing of the sin(time * 6) walk cycle.
          const strideLength = (pace * Math.PI) / 6
          if (strideDistance >= strideLength) {
            strideDistance -= strideLength
            isRightFoot = !isRightFoot
            vfx.emitFootstep(
              avatar.position.x,
              avatar.position.y,
              avatar.position.z,
              avatar.rotation.y,
              isRightFoot
            )
          }
        }
        if (!isFullWalk) strideDistance = 0
      }
      if (building) strideDistance = 0
      prevAvatarX = avatar.position.x
      prevAvatarZ = avatar.position.z

      const walk = moving ? Math.sin(time * 6) * 0.45 : 0
      animateJump(grounded, grounded ? walk : 0.48, dt)
      eyeHeight += (avatar.position.y - eyeHeight) * (1 - Math.exp(-dt * 12))
      focus.set(avatar.position.x, eyeHeight + 0.65, avatar.position.z)
    }

    const updateLocator = () => {
      const isMap = !photo.isOpen() && !building && activeView === 'map' && mapBlend > 0.7
      const markerSize = (distance * 7) / Math.max(1, window.innerHeight)
      for (const marker of [halo, dot]) {
        marker.visible = isMap
        marker.position.copy(avatar.position)
        marker.position.y += 1.2
        marker.quaternion.copy(camera.quaternion)
        marker.scale.setScalar(markerSize)
      }
    }

    const updateCamera = (dt: number) => {
      const overview = Math.min(1320, 404 / Math.min(1, camera.aspect))
      const goal = building ? studio.distance() : activeView === 'map' ? overview : followDistance
      const speed = 1 - Math.exp(-dt * 7)
      distance += (goal - distance) * speed
      mapBlend += ((!building && activeView === 'map' ? 1 : 0) - mapBlend) * speed
      focus.multiplyScalar(1 - mapBlend)
      const tilt = building ? 0 : followTilt(distance) * (1 - mapBlend)
      const pitch = Math.max(-0.21, orbit.pitch + tilt)
      const arm = positionCamera(focus, { yaw: orbit.yaw, pitch }, distance, mapBlend, building, speed)
      if (editorTransition) {
        editorTransition.age += dt
        const progress = Math.min(1, editorTransition.age / 0.38)
        const remaining = (1 - progress) ** 3
        camera.position.lerp(editorTransition.position, remaining)
        camera.quaternion.slerp(editorTransition.rotation, remaining)
        camera.updateMatrixWorld()
        if (progress >= 1) editorTransition = null
      }
      // Follows the camera itself, so haze stays off until a map view has zoomed back in.
      daylight.setFarClear(T.MathUtils.smoothstep(distance, wideDistance, wideDistance + 16))
      const clouds = weather.getState().cloud
      const fog = scene.fog as T.Fog
      fog.near = arm + 25 + mapBlend * 130 - clouds * 14
      fog.far = arm + 115 + mapBlend * 130 - clouds * 29
    }

    const fitBaselineCamera = () => {
      camera.zoom = Math.min(1, camera.aspect / 0.99)
      camera.updateProjectionMatrix()
    }
    if (baseline) fitBaselineCamera()

    const aimBaselineCamera = (share: number) => {
      const x = (baseline.end[0] - baseline.start[0]) * share
      const z = (baseline.end[1] - baseline.start[1]) * share
      camera.position.fromArray(baseline.camera)
      camera.position.x += x
      camera.position.z += z
      focus.fromArray(baseline.target)
      focus.x += x
      focus.z += z
      camera.lookAt(focus)
      camera.updateMatrixWorld()
      const fog = scene.fog as T.Fog
      fog.near = 50
      fog.far = 140
    }

    resizeFn = () => {
      if (baseline) fitBaselineCamera()
      gamePost?.resize()
    }

    tickFn = (dt, frameTime) => {
      elapsed += dt
      vfx.setMode(resolveVfxMode())
      if (fittingRoom.isOpen()) {
        fittingRoom.update(dt)
        return
      }
      softCorners.update(performance.now())
      weather.update(dt, elapsed, avatar.position)
      daylight.setWeather(weather.getState())
      daylight.update(dt)
      scene.environmentIntensity = 0.12 + (1 - daylight.getNight()) * 0.32
      phoneVignette?.update(daylight.getNight(), daylight.getSunColor(), daylight.getMoodAura())
      if (!gamePost) {
        renderer.toneMappingExposure = photoEffects?.exposure ?? 1 + daylight.getNight() * 0.2
      }
      const sunShare = daylight.getSunHeightShare()
      const lowSunShare = sunShare > 0.02 ? 1 - Math.min(1, sunShare / 0.6) : 0
      const dustGlow = sunShare > 0.02 ? 0.25 + lowSunShare * 0.75 : 0
      const weatherState = weather.getState()
      const available = (1 - weatherState.rain * 0.84) * (weather.get().isReduced ? 0.25 : 1)
      dust.update(elapsed, dustGlow * available, avatar.position)
      embers.update(elapsed, lights.getFireAnchors(), camera.position)
      atmosphereState.syncFromSky()

      lights.update(dt, daylight.getNight(), {
        direction: daylight.getCurrentSunDirection(),
        share: Math.max(0, sunShare) * (1 - weatherState.cloud * 0.8),
        color: daylight.getSunColor()
      })
      if (needsShadows && !building) motion.refresh(objects, studio.getSolids())
      cameraDrag.update(dt)

      if (baselineSession) {
        const share = baselineSession.getWalkShare(frameTime)
        placeBaselinePlayer(share)
        aimBaselineCamera(share)
        animateJump(true, share > 0 ? Math.sin(elapsed * 12) * 0.45 : 0, dt)
      }
      if (!baselineSession && !photo.isOpen()) {
        movePlayer(dt, elapsed)
        studio.aim(focus)
        updateCamera(dt)
      }

      interaction.update(dt)
      photo.update()
      ambientFrame.focusX = focus.x
      ambientFrame.focusZ = focus.z
      ambientFrame.dayFactor = 1 - daylight.getNight()
      ambientFrame.season = weatherState.season as AmbientSeasonT
      ambientFrame.weather = weatherState.mode
      ambientFrame.rain = weatherState.rain
      ambientFrame.wind = weatherState.wind
      ambientFrame.windDegrees = weatherState.direction
      ambientLife.update(dt, ambientFrame)
      vfx.update(dt)
      updateLocator()

      if (needsShadows) {
        shadows.refresh(objects)
        needsShadows = false
      }
      shadows.follow(avatar)
      const isOverview = distance > 110
      playerTorch?.update(dt, elapsed, daylight.getNight(), avatar.visible && activeView !== 'map' && !isOverview)
      studio.update(dt, isOverview)
      meadow.visible = !isOverview && ground.visible
      shadows.mesh.visible = !isOverview && ground.visible
      const usesSunShadow = graphics.settings.usesShadows && !isOverview && sun.intensity > 0.01
      sun.shadow.intensity = usesSunShadow ? 1 : 0
      sun.shadow.autoUpdate = usesSunShadow
      builder.update()
      scenery.update(isOverview, builder.getSelection(), elapsed)
      baselineSession?.onFrame(frameTime)
    }

    renderFn = () => {
      if (fittingRoom.isOpen()) {
        fittingRoom.render()
        return
      }
      if (gamePost) gamePost.render()
      else renderer.render(scene, camera)
      photo.saveShot()
      capturePendingThumbnail(renderer.domElement)
    }

    if (graphics.didFallBack) toast('Graphics lowered after a problem')

    return () => {
      tickFn = null
      renderFn = null
      resizeFn = null
      vfxRef = null
      vfx.dispose()
      clearInterval(debugInterval)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
      renderer.domElement.removeEventListener('wheel', handlePlayWheel)
      // Prevent duplicate world objects/listeners stacking across Vite HMR updates
      if (import.meta.hot) location.reload()
    }
  })
</script>

<Threlte.PerspectiveCamera
  bind:ref={cameraRef}
  makeDefault
  fov={43}
  near={0.1}
  far={1600}
/>
<Threlte.HemisphereLight bind:ref={hemiRef} args={['#fff9eb', '#9cb5ba', 1.6]} />
<Threlte.DirectionalLight
  bind:ref={sunRef}
  args={['#fff4db', 2.3]}
  position={[-79, 78, 32]}
/>

<TerrainLayer
  savedItems={saved ?? []}
  bind:groundRef
  bind:oceanRef
  bind:pondRef
  bind:meadowRef
/>

<MapLocator bind:haloRef bind:dotRef />
