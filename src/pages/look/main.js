import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {chooseTier,guardTier,forgetCrash,recordCrash,getLowerTierId,tierSettings,describeGpu} from '../../lib/engine/lighting/tiers.js'
import {readEngine,saveEngine,engineOrder,engineLabels} from '../../lib/engine/lighting/engine.js'
import {craftModel,setMaterialMode,applyPalette,sharedUniforms} from '../../lib/engine/lighting/materials.js'
import {prepareReceiver,bakeOcclusion} from '../../lib/engine/lighting/occlusion.js'
import {createRig,createBounce} from '../../lib/engine/lighting/emitters.js'
import {createPost} from '../../lib/engine/lighting/post.js'
import {createEnvironment} from '../../lib/engine/lighting/environment.js'
import {moods,moodOrder} from '../../lib/engine/lighting/moods.js'
import {createRoom,floorColor,getWindowCenter} from './room.js'
import {furnitureLayout} from './layout.js'
import {createControls} from './ui.js'

const remoteModels = 'https://raw.githubusercontent.com/tasteee/models/main/'
const chosenBase = document.documentElement.dataset.modelBase || remoteModels
const modelBase = new URL(chosenBase,document.baseURI).href

const layerList = [
  {id:'palette',label:'Palette'},
  {id:'crafted',label:'Materials'},
  {id:'lamps',label:'Lamps'},
  {id:'shadows',label:'Shadows',needs:'usesShadows'},
  {id:'bakedOcclusion',label:'Soft corners'},
  {id:'screenOcclusion',label:'Screen AO',needs:'usesComposer'},
  {id:'edges',label:'Edges',needs:'usesComposer'},
  {id:'bounce',label:'Bounce',needs:'usesBounce'},
  {id:'glow',label:'Glow',needs:'usesComposer'},
  {id:'grade',label:'Grade'}
]

const statusElement = document.getElementById('status')
const noticeElement = document.getElementById('notice')
const noticeText = document.getElementById('noticeText')
const noticeButton = document.getElementById('noticeButton')
const noticeLowerButton = document.getElementById('noticeLowerButton')
const tierOrder = ['high','medium','low']
let activeTier = null

// Never reload on our own: a crash loop is worse than a clear
// message. The button is the only way to reload.
const showProblem = message => {
  noticeText.textContent = message
  noticeElement.hidden = false
}

const reloadAtTier = tierId => {
  forgetCrash()
  location.hash = `tier-${tierId}`
  location.reload()
}

const handleLowerPress = () => {
  const hasTier = activeTier !== null
  const lowerTier = hasTier ? getLowerTierId(activeTier) : 'low'
  reloadAtTier(lowerTier)
}

noticeButton.addEventListener('click',() => location.reload())
noticeLowerButton.addEventListener('click',handleLowerPress)

addEventListener('error',event => {
  showProblem(`Something broke: ${event.message}`)
})

addEventListener('unhandledrejection',event => {
  const reason = event.reason?.message ?? String(event.reason)
  showProblem(`Something broke: ${reason}`)
})

const waitForFrame = () => new Promise(resolve => requestAnimationFrame(resolve))

const readHashTier = () => {
  const match = location.hash.match(/^#tier-(high|medium|low)$/)
  if (!match) return null
  return match[1]
}

// WebGPU when the browser has it, WebGL2 otherwise. The WebGL2
// choice forces the fallback, to compare the two.
const createRenderer = async (settings,engine) => {
  // WebGPU accepts only these two values; anything else makes
  // the adapter request throw and drops to WebGL2.
  const powerPreference = settings.usesComposer ? 'high-performance' : 'low-power'
  const forceWebGL = engine === 'webgl'

  try {
    const renderer = new T.WebGPURenderer({antialias:true,powerPreference,forceWebGL})
    await renderer.init()
    return renderer
  } catch (error) {
    showProblem(`3D could not start on this device: ${error.message}`)
    return null
  }
}

const getBackendLabel = renderer => {
  const isWebGPU = renderer.backend.isWebGPUBackend === true
  if (isWebGPU) return 'WebGPU'
  return 'WebGL2'
}

const fitCamera = (camera,controls) => {
  const aspect = innerWidth/innerHeight
  const isPortrait = aspect < 1
  camera.fov = isPortrait ? 30 : 24
  camera.aspect = aspect
  camera.updateProjectionMatrix()
  const halfVertical = T.MathUtils.degToRad(camera.fov/2)
  const halfHorizontal = Math.atan(Math.tan(halfVertical)*aspect)
  const tightestHalf = Math.min(halfVertical,halfHorizontal)
  const fitRadius = isPortrait ? 4.1 : 3.25
  const distance = fitRadius/Math.sin(tightestHalf)
  const direction = camera.position.clone().sub(controls.target).normalize()
  camera.position.copy(controls.target).addScaledVector(direction,distance)
  controls.maxDistance = distance*1.6
  controls.minDistance = distance*.45
}

const createCamera = renderer => {
  const camera = new T.PerspectiveCamera(24,innerWidth/innerHeight,.1,120)
  const controls = new OrbitControls(camera,renderer.domElement)
  controls.target.set(-.1,.35,-.15)
  camera.position.set(9,8.5,9)
  controls.enableDamping = true
  controls.enablePan = false
  controls.minAzimuthAngle = .08
  controls.maxAzimuthAngle = 1.5
  controls.minPolarAngle = .45
  controls.maxPolarAngle = 1.32
  fitCamera(camera,controls)
  controls.update()
  return {camera,controls}
}

const createSkyLights = settings => {
  const sun = new T.DirectionalLight('#ffffff',0)
  sun.castShadow = settings.usesShadows
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias = -.0004
  sun.shadow.normalBias = .02
  sun.shadow.radius = 3
  const shadowCamera = sun.shadow.camera
  Object.assign(shadowCamera,{left:-4.4,right:4.4,top:4.4,bottom:-4.4,near:1,far:32})

  // Without shadow maps the walls cannot block the sun, so on
  // lighter tiers a spot light shines in through the window.
  const windowSpot = new T.SpotLight('#ffffff',0,0,.2,.85,2)
  const windowBounce = new T.PointLight('#ffffff',0,4.5,1.5)
  return {sun,windowSpot,windowBounce}
}

const loadModels = async (onProgress) => {
  const loader = new GLTFLoader()
  const cache = new Map()
  let loadedCount = 0

  const loadOne = async entry => {
    const url = new URL(entry.model,modelBase).href
    const known = cache.get(url)
    const promise = known ?? loader.loadAsync(url)
    cache.set(url,promise)
    const gltf = await promise
    loadedCount += 1
    onProgress(loadedCount,furnitureLayout.length)
    return {entry,model:gltf.scene.clone(true)}
  }

  const results = await Promise.allSettled(furnitureLayout.map(loadOne))
  const loaded = results.filter(result => result.status === 'fulfilled').map(result => result.value)
  const failed = results.filter(result => result.status === 'rejected')
  return {loaded,failedCount:failed.length}
}

const placeModel = (scene,item,settings) => {
  const model = item.model
  model.position.fromArray(item.entry.position)
  model.rotation.y = item.entry.turn
  scene.add(model)
  model.updateMatrixWorld(true)
  const meshes = craftModel(model,settings.usesEnvironment)
  return {model,meshes,entry:item.entry}
}

const setUpRigShadows = (rig,settings) => {
  const light = rig.lights[0]
  const canCast = settings.usesShadows && rig.castsShadow
  rig.canCastShadow = canCast
  if (!canCast) return
  light.shadow.mapSize.set(512,512)
  light.shadow.radius = 3
  light.shadow.bias = -.002
  light.shadow.normalBias = .02
  light.shadow.camera.near = .05
}

const getSkyDirection = look => new T.Vector3().fromArray(look.sky.from).normalize()

const getWindowPatch = direction => {
  const windowCenter = getWindowCenter()
  const travel = windowCenter.y/direction.y
  const patch = windowCenter.clone().addScaledVector(direction,-travel)
  patch.x = T.MathUtils.clamp(patch.x,-2.2,2.2)
  patch.z = T.MathUtils.clamp(patch.z,-1.8,1.8)
  return patch
}

const start = async () => {
  const hashTier = readHashTier()
  const choice = chooseTier(hashTier)
  const settings = tierSettings[choice.tier]
  activeTier = choice.tier

  // After a fallback, point the address at the tier in use, so
  // a later reload does not ask for the one that broke.
  if (choice.didFallBack) history.replaceState(null,'',`#tier-${choice.tier}`)
  const engine = readEngine()
  const renderer = await createRenderer(settings,engine)
  if (!renderer) return
  const backendLabel = getBackendLabel(renderer)

  const pixelRatio = Math.min(devicePixelRatio,settings.pixelRatioCap)
  renderer.setPixelRatio(pixelRatio)
  renderer.setSize(innerWidth,innerHeight)
  renderer.shadowMap.enabled = settings.usesShadows
  renderer.shadowMap.type = T.PCFShadowMap
  document.getElementById('stage').append(renderer.domElement)

  // Fires for a lost WebGPU device and a lost WebGL context.
  renderer.onDeviceLost = () => {
    recordCrash(choice.tier)
    showProblem('The graphics stopped on this device. Reload to try again, or pick a lower quality.')
  }

  const scene = new T.Scene()
  const view = createCamera(renderer)
  const camera = view.camera
  const controls = view.controls
  const shell = createRoom()
  scene.add(shell.group)
  const hemisphere = new T.HemisphereLight('#ffffff','#ffffff',0)
  const sky = createSkyLights(settings)
  const windowCenter = getWindowCenter()
  scene.add(hemisphere,sky.sun,sky.sun.target,sky.windowSpot,sky.windowSpot.target,sky.windowBounce)
  const post = createPost(renderer,scene,camera,settings)
  const environment = settings.usesEnvironment ? createEnvironment(renderer) : null
  const environmentCache = new Map()
  const rigs = []
  const bounces = []
  const furnitureMeshes = []
  let bakeShare = 0
  let isBaked = false

  const state = {
    mood:'night',
    layers:{...moods.night.layers}
  }

  const isLayerAvailable = layer => {
    if (!layer.needs) return true
    return settings[layer.needs] === true
  }

  const getAllMeshes = () => [...shell.meshes,...furnitureMeshes]

  const getEnvironmentTexture = moodId => {
    const known = environmentCache.get(moodId)
    if (known) return known
    const texture = environment.build(moods[moodId].environment)
    environmentCache.set(moodId,texture)
    return texture
  }

  // Shadows are drawn once per change, not every frame.
  const refreshShadows = () => {
    const rigLights = rigs.map(rig => rig.lights[0])
    const shadowLights = [sky.sun,...rigLights]

    for (const light of shadowLights) {
      light.shadow.autoUpdate = false
      light.shadow.needsUpdate = true
    }
  }

  const applySky = (look,layers) => {
    const direction = getSkyDirection(look)
    const isBefore = state.mood === 'before'
    const useWindowSpot = !settings.usesShadows && !isBefore
    const sunIntensity = useWindowSpot ? 0 : look.sky.intensity
    sky.sun.color.set(look.sky.color)
    sky.sun.intensity = sunIntensity
    sky.sun.position.copy(direction).multiplyScalar(14)
    sky.sun.castShadow = settings.usesShadows && layers.shadows
    const spotDistance = 7
    sky.windowSpot.color.set(look.sky.color)
    sky.windowSpot.intensity = useWindowSpot ? look.sky.intensity*spotDistance*spotDistance : 0
    sky.windowSpot.position.copy(windowCenter).addScaledVector(direction,spotDistance)
    sky.windowSpot.target.position.copy(windowCenter).addScaledVector(direction,-3)
    const patch = getWindowPatch(direction)
    const bounceTint = new T.Color(look.sky.color).multiply(floorColor).multiplyScalar(2)
    const usesWindowBounce = layers.bounce && settings.usesBounce
    sky.windowBounce.color.copy(bounceTint)
    sky.windowBounce.position.set(patch.x,.18,patch.z)
    sky.windowBounce.intensity = usesWindowBounce ? look.sky.intensity*look.sky.windowBounce : 0
  }

  const applyRigs = (look,layers) => {
    const levels = {lamp:look.lamps,string:look.strings,screen:look.screen}
    const usesGlow = layers.glow && settings.usesComposer

    for (const rig of rigs) {
      const level = layers.lamps ? levels[rig.kind] : 0
      rig.setLevel(level,usesGlow)
      const canCast = rig.canCastShadow === true
      rig.lights[0].castShadow = canCast && layers.shadows && level > 0
    }

    const usesBounce = layers.bounce && layers.lamps
    for (const bounce of bounces) bounce.setLevel(usesBounce ? look.lamps : 0)
  }

  const applyLook = () => {
    const look = moods[state.mood]
    const layers = state.layers
    const allMeshes = getAllMeshes()
    setMaterialMode(allMeshes,layers.crafted ? 'crafted' : 'flat')
    applyPalette(furnitureMeshes,layers.palette)
    hemisphere.color.set(look.hemisphere.sky)
    hemisphere.groundColor.set(look.hemisphere.ground)
    const usesEnvironment = environment !== null && layers.crafted
    const needsAmbientMakeUp = layers.crafted && !usesEnvironment
    const ambientMakeUp = needsAmbientMakeUp ? 1.8 : 1
    hemisphere.intensity = look.hemisphere.intensity*ambientMakeUp
    scene.environment = usesEnvironment ? getEnvironmentTexture(state.mood) : null
    scene.environmentIntensity = look.environment.intensity
    applySky(look,layers)
    applyRigs(look,layers)
    const glass = shell.glass.userData.craftedMaterial
    glass.emissive.set(look.windowGlow.color)
    glass.emissiveIntensity = look.windowGlow.intensity
    renderer.shadowMap.enabled = settings.usesShadows && layers.shadows
    refreshShadows()
    sharedUniforms.bakedStrength.value = layers.bakedOcclusion ? 1 : 0
    post.apply(look,layers)
  }

  const onMood = moodId => {
    state.mood = moodId
    state.layers = {...moods[moodId].layers}
    applyLook()
    ui.sync(state)
  }

  const onLayer = layerId => {
    state.layers[layerId] = !state.layers[layerId]
    applyLook()
    ui.sync(state)
  }

  const onTier = tierId => {
    reloadAtTier(tierId)
  }

  const onEngine = engineId => {
    saveEngine(engineId)
    const url = new URL(location.href)
    url.searchParams.delete('engine')
    location.assign(url.href)
  }

  const ui = createControls({
    moods,
    moodOrder,
    layers:layerList,
    tierOrder,
    tierSettings,
    currentTier:choice.tier,
    isLayerAvailable,
    onMood,
    onLayer,
    onTier,
    engineOrder,
    engineLabels,
    currentEngine:engine,
    onEngine
  })

  for (const layer of layerList) {
    const isAvailable = isLayerAvailable(layer)
    if (!isAvailable) state.layers[layer.id] = false
  }

  // A small hook so automated checks can drive the page.
  globalThis.lookTest = {
    onMood,
    onLayer,
    isBaked:() => isBaked,
    state
  }

  const gpuName = describeGpu(renderer)
  statusElement.title = `${choice.reason}. ${backendLabel}. GPU: ${gpuName}`
  let statusDetail = 'Loading models'

  const writeStatus = fps => {
    const fallbackNote = choice.didFallBack ? ' · lowered after a problem' : ''
    statusElement.textContent = `${backendLabel} · ${settings.label}${fallbackNote} · ${fps} fps · ${statusDetail}`
  }

  let frameCount = 0
  let lastCount = performance.now()
  let isBaking = false
  let lastRenderCost = 0
  let lastRenderTime = 0

  // While baking on a slow device, draw a few frames a second
  // so the bake gets the processor.
  const shouldSkipFrame = time => {
    const isSlowFrame = lastRenderCost > 40
    const isRecent = time-lastRenderTime < 400
    return isBaking && isSlowFrame && isRecent
  }

  const animate = time => {
    requestAnimationFrame(animate)
    controls.update()
    const isSkipped = shouldSkipFrame(time)
    if (isSkipped) return
    const seconds = time/1000
    for (const rig of rigs) rig.update(seconds)
    const renderStart = performance.now()
    post.render()
    lastRenderCost = performance.now()-renderStart
    lastRenderTime = time
    frameCount += 1
    const elapsed = time-lastCount
    const isSecondOver = elapsed > 1000
    if (!isSecondOver) return
    const fps = Math.round(frameCount*1000/elapsed)
    writeStatus(fps)
    frameCount = 0
    lastCount = time
  }

  addEventListener('resize',() => {
    renderer.setSize(innerWidth,innerHeight)
    fitCamera(camera,controls)
    post.resize()
  })

  const markHealthy = guardTier(choice.tier)
  applyLook()
  ui.sync(state)
  requestAnimationFrame(animate)

  const onLoadProgress = (loadedCount,totalCount) => {
    statusDetail = `Loading models ${loadedCount} of ${totalCount}`
  }

  const models = await loadModels(onLoadProgress)
  const placed = models.loaded.map(item => placeModel(scene,item,settings))
  for (const item of placed) furnitureMeshes.push(...item.meshes)
  const failedNote = models.failedCount > 0 ? ` (${models.failedCount} failed to load)` : ''

  for (const item of placed) {
    const emitter = item.entry.emitter
    if (!emitter) continue
    const rig = createRig(item.model,item.meshes,{...emitter,lightCount:settings.stringLightCount})
    rig.castsShadow = emitter.castsShadow === true
    setUpRigShadows(rig,settings)
    for (const light of rig.lights) scene.add(light)
    rigs.push(rig)
    const isLamp = rig.kind === 'lamp'
    const usesBounce = isLamp && settings.usesBounce
    if (!usesBounce) continue
    const bounce = createBounce(rig,floorColor)
    scene.add(bounce.light)
    bounces.push(bounce)
  }

  applyLook()
  statusDetail = `Shaping surfaces${failedNote}`
  await waitForFrame()

  shell.meshes[1].userData.skipOcclusion = true

  // The shell is built pre-split; only models need splitting.
  for (const mesh of furnitureMeshes) {
    const isSkipped = mesh.userData.skipOcclusion
    if (isSkipped) continue
    prepareReceiver(mesh,settings.tessellationEdge)
    await waitForFrame()
  }

  scene.updateMatrixWorld(true)

  const onBakeProgress = share => {
    bakeShare = share
    statusDetail = `Baking soft corners ${Math.round(bakeShare*100)}%${failedNote}`
  }

  // The camera stays in front of the cutaway, so faces that
  // point down, back or left are never seen. Skip their rays.
  const isHiddenFacing = normal => normal.y < -.9 || normal.z < -.9 || normal.x < -.9

  const bakeOptions = {
    rays:settings.occlusionRays,
    radius:.5,
    contrast:1.25,
    isHiddenFacing
  }
  const bakeStart = performance.now()
  isBaking = true
  const bakeResult = await bakeOcclusion(getAllMeshes(),bakeOptions,onBakeProgress)
  isBaking = false
  const bakeSeconds = ((performance.now()-bakeStart)/1000).toFixed(1)
  isBaked = true
  refreshShadows()
  const vertexCount = Math.round(bakeResult.vertices/1000)
  statusDetail = `Ready · baked ${vertexCount}k points in ${bakeSeconds}s${failedNote}`
  markHealthy()

}

start()
