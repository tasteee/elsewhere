import * as T from 'three/webgpu'
import {
  abs,
  attribute,
  clamp,
  exponentialHeightFogFactor,
  float,
  length,
  max,
  mix,
  mul,
  positionWorld,
  rangeFogFactor,
  smoothstep,
  uniform,
  uv,
  varying,
  vec2,
  vec3
} from 'three/tsl'

export type GraphicsQualityT = 'low' | 'medium' | 'high'
export type AppModeT = 'play' | 'build' | 'furnish' | 'photo' | 'wardrobe'
export type VfxEmitterKindT = 'ambient' | 'build' | 'furnish' | 'locomotion' | 'light'

export interface Vec3LikeT {
  x: number
  y: number
  z: number
}

export interface ColorLikeT {
  r: number
  g: number
  b: number
}

export interface WallSegmentVfxT {
  startX: number
  startZ: number
  endX: number
  endZ: number
  y: number
}

export interface SoftPuffParamsT {
  x: number
  y: number
  z: number
  vx?: number
  vy?: number
  vz?: number
  drag?: number
  gravity?: number
  lifetime?: number
  startScale?: number
  peakScale?: number
  endScale?: number
  color?: string | number | ColorLikeT
  opacity?: number
  rotation?: number
  spin?: number
  softness?: number
  emitterKind?: VfxEmitterKindT
}

export interface EmissiveMoteParamsT {
  x: number
  y: number
  z: number
  vx?: number
  vy?: number
  vz?: number
  drag?: number
  gravity?: number
  lifetime?: number
  startScale?: number
  peakScale?: number
  endScale?: number
  color?: string | number | ColorLikeT
  opacity?: number
  intensity?: number
  moodBlend?: number
  coreSoftness?: number
  rotation?: number
  spin?: number
  emitterKind?: VfxEmitterKindT
}

export interface SurfaceRingParamsT {
  x: number
  y: number
  z: number
  vy?: number
  lifetime?: number
  startScale?: number
  endScale?: number
  color?: string | number | ColorLikeT
  opacity?: number
  thickness?: number
  isEmissive?: boolean
  emitterKind?: VfxEmitterKindT
}

export interface VfxAtmosphereStateT {
  dayFactor: number
  lightTint: ColorLikeT
  skyTint: ColorLikeT
  ambientColor: ColorLikeT
  exposure: number
  fogColor: ColorLikeT
  fogNear: number
  fogFar: number
  fogMistAmount?: number
  fogFarClear?: number
  moodTint?: ColorLikeT
  moodStrength?: number
}

export interface VfxCreateOptionsT {
  scene: T.Scene
  camera: T.Camera
  qualityTier?: GraphicsQualityT
  isReduceMotion?: boolean
  mode?: AppModeT
  isIndoors?: (x: number, y: number, z: number) => boolean
}

export interface VfxStatsT {
  qualityTier: GraphicsQualityT
  isReduceMotion: boolean
  mode: AppModeT
  isPaused: boolean
  activePuffs: number
  activeMotes: number
  activeRings: number
  capacityA: number
  capacityB: number
  capacityC: number
}

/**
 * Direct writes into each pool's ambient range. These slots sit after the
 * burst ring buffer, so action effects never overwrite ambient particles.
 */
export interface AmbientWriterT {
  /** shape 0 is a round puff, 1 is a pointed petal or leaf. */
  writeDrifter: (
    slot: number, x: number, y: number, z: number, width: number, height: number,
    rotation: number, color: T.Color, alpha: number, shape: number
  ) => void
  writeMote: (
    slot: number, x: number, y: number, z: number, size: number,
    color: T.Color, alpha: number, intensity: number
  ) => void
  writeRing: (
    slot: number, x: number, y: number, z: number, scale: number,
    color: T.Color, alpha: number, lifeShare: number
  ) => void
  setCounts: (drifters: number, motes: number, rings: number) => void
}

export interface VfxSystemT {
  ambient: AmbientWriterT
  getQualityTier: () => GraphicsQualityT
  getIsReduceMotion: () => boolean
  emitSoftPuff: (params: SoftPuffParamsT) => boolean
  emitEmissiveMote: (params: EmissiveMoteParamsT) => boolean
  emitSurfaceRing: (params: SurfaceRingParamsT) => boolean
  syncAtmosphere: (state: VfxAtmosphereStateT) => void
  setQualityTier: (tier: GraphicsQualityT) => void
  setReduceMotion: (isEnabled: boolean) => void
  setMode: (mode: AppModeT) => void
  update: (deltaSeconds: number) => void
  dispose: () => void
  emitFurniturePlace: (object: T.Object3D, baseScale: number) => void
  emitWallPlace: (segments: WallSegmentVfxT[], corners: Vec3LikeT[]) => void
  emitDeleteBurst: (centerX: number, centerY: number, centerZ: number, baseY: number, radius?: number) => void
  emitLightToggleOn: (
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    color: string | number | ColorLikeT,
    floorY?: number
  ) => void
  emitJumpTakeoff: (x: number, y: number, z: number) => void
  emitJumpLanding: (x: number, y: number, z: number, impactSpeed: number) => void
  emitFootstep: (x: number, y: number, z: number, yaw: number, isRightFoot: boolean) => void
  cancelMicroSquash: (object: T.Object3D) => void
  getStats: () => VfxStatsT
}

interface TierBudgetT {
  poolA: number
  poolB: number
  poolC: number
  burstScale: number
}

interface PoolBuffersT {
  maxCapacity: number
  activeCapacity: number
  ambientCount: number
  head: number
  activeCount: number
  isDirty: boolean
  isActive: Uint8Array
  flags: Uint8Array
  posX: Float32Array
  posY: Float32Array
  posZ: Float32Array
  velX: Float32Array
  velY: Float32Array
  velZ: Float32Array
  drag: Float32Array
  gravity: Float32Array
  age: Float32Array
  lifetime: Float32Array
  startScale: Float32Array
  peakScale: Float32Array
  endScale: Float32Array
  colorR: Float32Array
  colorG: Float32Array
  colorB: Float32Array
  opacity: Float32Array
  rotation: Float32Array
  spin: Float32Array
  param0: Float32Array
  param1: Float32Array
  param2: Float32Array
  attrColorArray: Float32Array
  attrParamArray: Float32Array
  attrColor: T.InstancedBufferAttribute
  attrParam: T.InstancedBufferAttribute
  geometry: T.PlaneGeometry
  material: T.MeshBasicNodeMaterial
  mesh: T.InstancedMesh
}

interface SquashSlotT {
  isActive: boolean
  object: T.Object3D | null
  baseScale: number
  age: number
  duration: number
}

const MAX_POOL_A = 512
const MAX_POOL_B = 256
const MAX_POOL_C = 128
const MAX_SQUASH_SLOTS = 16
export const AMBIENT_CAPACITY = { drifters: 100, motes: 64, rings: 48 }
const TWO_PI = Math.PI * 2
const PEAK_SCALE_TIME = 0.32
const REDUCED_RING_LIFETIME = 0.18
const SQUASH_DURATION = 0.14
// Roofs block the sun, so dust and rings inside a room are dimmed to match.
const INDOOR_SHADE = 0.55

const TIER_BUDGETS: Record<GraphicsQualityT, TierBudgetT> = {
  low: { poolA: 128, poolB: 64, poolC: 32, burstScale: 0.5 },
  medium: { poolA: 256, poolB: 128, poolC: 64, burstScale: 0.75 },
  high: { poolA: 512, poolB: 256, poolC: 128, burstScale: 1 }
}

const DEFAULT_DUST_HEX = '#e3dbd0'
const DEFAULT_PLASTER_HEX = '#eae1d4'
// Earthier than building dust, so it reads against pale grass.
const GROUND_DUST_HEX = '#b39a72'
const DEFAULT_RING_HEX = '#e8e2d8'
const DEFAULT_SPARK_HEX = '#ffd49b'

// Module-scoped reusable scratch instances (zero per-frame allocations)
const scratchMatrix = new T.Matrix4()
const zeroMatrix = new T.Matrix4().makeScale(0, 0, 0)
const scratchPos = new T.Vector3()
const scratchScale = new T.Vector3()
const scratchCamQuat = new T.Quaternion()
const scratchSpinQuat = new T.Quaternion()
const scratchQuat = new T.Quaternion()
const scratchZAxis = new T.Vector3(0, 0, 1)
const scratchColor = new T.Color()
const scratchLight = new T.Color()
const scratchBox = new T.Box3()
const scratchCenter = new T.Vector3()
const scratchSize = new T.Vector3()

const scratchPuffParams: SoftPuffParamsT = { x: 0, y: 0, z: 0 }
const scratchMoteParams: EmissiveMoteParamsT = { x: 0, y: 0, z: 0 }
const scratchRingParams: SurfaceRingParamsT = { x: 0, y: 0, z: 0 }

const clampNumber = (value: number, minVal: number, maxVal: number): number => {
  if (value < minVal) return minVal
  if (value > maxVal) return maxVal
  return value
}

const smooth01 = (t: number): number => {
  const c = clampNumber(t, 0, 1)
  return c * c * (3 - 2 * c)
}

const resolveColorIntoScratch = (
  input: string | number | ColorLikeT | undefined,
  fallbackHex: string
): T.Color => {
  if (input === undefined) {
    scratchColor.set(fallbackHex)
    return scratchColor
  }
  if (typeof input === 'string' || typeof input === 'number') {
    scratchColor.set(input)
    return scratchColor
  }
  scratchColor.setRGB(input.r, input.g, input.b)
  return scratchColor
}

const evaluateScale = (
  startScale: number,
  peakScale: number,
  endScale: number,
  lifeShare: number
): number => {
  if (peakScale < 0) {
    const eased = 1 - (1 - lifeShare) * (1 - lifeShare)
    return startScale + (endScale - startScale) * eased
  }
  if (lifeShare < PEAK_SCALE_TIME) {
    const u = lifeShare / PEAK_SCALE_TIME
    const eased = 1 - (1 - u) * (1 - u)
    return startScale + (peakScale - startScale) * eased
  }
  const u = (lifeShare - PEAK_SCALE_TIME) / (1 - PEAK_SCALE_TIME)
  const eased = smooth01(u)
  return peakScale + (endScale - peakScale) * eased
}

const evaluateAlpha = (peakOpacity: number, lifeShare: number, fadeInEnd: number): number => {
  const fadeIn = lifeShare < fadeInEnd ? smooth01(lifeShare / fadeInEnd) : 1
  const remain = clampNumber(1 - (lifeShare - fadeInEnd) / (1 - fadeInEnd), 0, 1)
  const fadeOut = remain * Math.sqrt(remain)
  return peakOpacity * fadeIn * fadeOut
}

const evaluateSquashY = (share: number): number => {
  if (share < 0.35) {
    const t = smooth01(share / 0.35)
    return 1 + (0.96 - 1) * t
  }
  if (share < 0.72) {
    const t = smooth01((share - 0.35) / 0.37)
    return 0.96 + (1.01 - 0.96) * t
  }
  const t = smooth01((share - 0.72) / 0.28)
  return 1.01 + (1 - 1.01) * t
}

const createPoolBuffers = (
  maxCapacity: number,
  activeCapacity: number,
  geometry: T.PlaneGeometry,
  material: T.MeshBasicNodeMaterial,
  renderOrder: number,
  ambientCapacity: number
): PoolBuffersT => {
  const totalCapacity = maxCapacity + ambientCapacity
  const attrColorArray = new Float32Array(totalCapacity * 4)
  const attrParamArray = new Float32Array(totalCapacity * 4)
  const attrColor = new T.InstancedBufferAttribute(attrColorArray, 4).setUsage(T.DynamicDrawUsage)
  const attrParam = new T.InstancedBufferAttribute(attrParamArray, 4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('aVfxColor', attrColor)
  geometry.setAttribute('aVfxParam', attrParam)

  const mesh = new T.InstancedMesh(geometry, material, totalCapacity)
  mesh.frustumCulled = false
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.renderOrder = renderOrder
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)

  for (let index = 0; index < totalCapacity; index += 1) {
    mesh.setMatrixAt(index, zeroMatrix)
  }
  mesh.instanceMatrix.needsUpdate = true
  mesh.count = 0
  mesh.visible = false

  return {
    maxCapacity,
    activeCapacity,
    ambientCount: 0,
    head: 0,
    activeCount: 0,
    isDirty: false,
    isActive: new Uint8Array(maxCapacity),
    flags: new Uint8Array(maxCapacity),
    posX: new Float32Array(maxCapacity),
    posY: new Float32Array(maxCapacity),
    posZ: new Float32Array(maxCapacity),
    velX: new Float32Array(maxCapacity),
    velY: new Float32Array(maxCapacity),
    velZ: new Float32Array(maxCapacity),
    drag: new Float32Array(maxCapacity),
    gravity: new Float32Array(maxCapacity),
    age: new Float32Array(maxCapacity),
    lifetime: new Float32Array(maxCapacity),
    startScale: new Float32Array(maxCapacity),
    peakScale: new Float32Array(maxCapacity),
    endScale: new Float32Array(maxCapacity),
    colorR: new Float32Array(maxCapacity),
    colorG: new Float32Array(maxCapacity),
    colorB: new Float32Array(maxCapacity),
    opacity: new Float32Array(maxCapacity),
    rotation: new Float32Array(maxCapacity),
    spin: new Float32Array(maxCapacity),
    param0: new Float32Array(maxCapacity),
    param1: new Float32Array(maxCapacity),
    param2: new Float32Array(maxCapacity),
    attrColorArray,
    attrParamArray,
    attrColor,
    attrParam,
    geometry,
    material,
    mesh
  }
}

export const createVfxSystem = (options: VfxCreateOptionsT): VfxSystemT => {
  const scene = options.scene
  const camera = options.camera

  let qualityTier: GraphicsQualityT = options.qualityTier ?? 'low'
  let isReduceMotion = options.isReduceMotion === true
  let currentMode: AppModeT = options.mode ?? 'play'
  let isPaused = currentMode === 'wardrobe'
  let isDisposed = false
  let prngState = 2463534242

  const nextRandom = (): number => {
    prngState = (prngState * 1664525 + 1013904223) >>> 0
    return prngState / 4294967296
  }

  // Shared atmosphere uniform block bound to all 3 pools (zero shader recompiles)
  const atmosphereUniforms = {
    nonEmissiveLight: uniform(new T.Color(1, 1, 1)),
    emissiveMoodTint: uniform(new T.Color(1, 0.96, 0.88)),
    emissiveGain: uniform(1),
    dayFactor: uniform(1),
    fogNear: uniform(55),
    fogFar: uniform(125),
    fogMistAmount: uniform(0.5),
    fogFarClear: uniform(0)
  }

  // ---- Pool A: Soft Billboards (Alpha-Blended) ------------------------------
  const createPuffMaterial = (): T.MeshBasicNodeMaterial => {
    const material = new T.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.NormalBlending,
      fog: true,
      side: T.DoubleSide
    })
    const vColor = varying(attribute('aVfxColor', 'vec4'), 'vPuffColor')
    const vParam = varying(attribute('aVfxParam', 'vec4'), 'vPuffParam')
    const centered = uv().sub(0.5).mul(2)
    const dist = length(centered)
    const softness = clamp(vParam.x, float(0.2), float(0.95))
    const innerEdge = float(1).sub(softness).mul(0.35)
    const radial = float(1).sub(smoothstep(innerEdge, float(1), dist))
    // Petals and leaves: two overlapping arcs make a pointed, crisp-edged blade.
    const bladeDist = length(vec2(abs(centered.x).add(0.75), centered.y)).div(1.25)
    const blade = float(1).sub(smoothstep(float(0.84), float(1), bladeDist))
    const litColor = vColor.rgb.mul(atmosphereUniforms.nonEmissiveLight)
    material.colorNode = litColor
    material.opacityNode = vColor.a.mul(mix(radial, blade, clamp(vParam.y, float(0), float(1))))
    return material
  }

  // ---- Pool B: Emissive Motes (Additive-Blended) ----------------------------
  const createMoteMaterial = (): T.MeshBasicNodeMaterial => {
    const material = new T.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
      side: T.DoubleSide
    })
    const vColor = varying(attribute('aVfxColor', 'vec4'), 'vMoteColor')
    const vParam = varying(attribute('aVfxParam', 'vec4'), 'vMoteParam')
    const dist = length(uv().sub(0.5).mul(2))
    const halo = float(1).sub(smoothstep(float(0.04), float(1), dist))
    const haloSoft = halo.mul(halo)
    const coreSoftness = clamp(vParam.z, float(0.18), float(0.65))
    const core = float(1).sub(smoothstep(float(0), coreSoftness, dist))
    const coreGlow = core.mul(core)
    const moodMix = clamp(vParam.y, float(0), float(0.45))
    const harmonized = mix(vColor.rgb, atmosphereUniforms.emissiveMoodTint, moodMix)
    const warmCore = mix(harmonized, vec3(1, 0.96, 0.88), float(0.42))
    const shapeColor = mix(harmonized, warmCore, coreGlow)

    // Exact scene.fogNode distance + height mist + edge haze parity for additive attenuation
    const fogDist = rangeFogFactor(atmosphereUniforms.fogNear, atmosphereUniforms.fogFar)
    const fogMistRaw = exponentialHeightFogFactor(float(0.004), float(3)) as unknown as ReturnType<typeof float>
    const fogMist = mul(fogMistRaw, atmosphereUniforms.fogMistAmount)
    const nearFog = max(fogDist, fogMist).mul(atmosphereUniforms.fogFarClear.oneMinus())
    const edgeFog = smoothstep(float(200), float(620), length(positionWorld.xz))
    const fogVisibility = max(nearFog, edgeFog).oneMinus()

    const energy = vParam.x.mul(atmosphereUniforms.emissiveGain).mul(fogVisibility)
    const mask = clamp(haloSoft.mul(0.72).add(coreGlow.mul(0.55)), float(0), float(1))
    material.colorNode = shapeColor.mul(energy)
    material.opacityNode = vColor.a.mul(mask)
    return material
  }

  // ---- Pool C: Surface Rings (Alpha-Blended, Flat XZ) -----------------------
  const createRingMaterial = (): T.MeshBasicNodeMaterial => {
    const material = new T.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.NormalBlending,
      fog: true,
      side: T.DoubleSide
    })
    const vColor = varying(attribute('aVfxColor', 'vec4'), 'vRingColor')
    const vParam = varying(attribute('aVfxParam', 'vec4'), 'vRingParam')
    const dist = length(uv().sub(0.5).mul(2))
    const life = clamp(vParam.x, float(0), float(1))
    const radius = mix(float(0.66), float(0.86), life)
    const taper = float(1).sub(life)
    const halfWidth = max(vParam.y.mul(taper), float(0.002))
    const feather = halfWidth.mul(0.65).add(0.024)
    const ringDist = abs(dist.sub(radius))
    const ringMask = float(1).sub(smoothstep(halfWidth, halfWidth.add(feather), ringDist))
    const outerClip = float(1).sub(smoothstep(float(0.94), float(1), dist))
    const finalMask = ringMask.mul(outerClip).mul(taper)

    const litColor = vColor.rgb.mul(atmosphereUniforms.nonEmissiveLight)
    const emissiveColor = mix(vColor.rgb, atmosphereUniforms.emissiveMoodTint, float(0.28)).mul(
      atmosphereUniforms.emissiveGain
    )
    const ringColor = mix(litColor, emissiveColor, clamp(vParam.z, float(0), float(1)))
    material.colorNode = ringColor
    material.opacityNode = vColor.a.mul(finalMask)
    return material
  }

  const initialBudget = TIER_BUDGETS[qualityTier]
  const puffGeometry = new T.PlaneGeometry(1, 1)
  const moteGeometry = new T.PlaneGeometry(1, 1)
  const ringGeometry = new T.PlaneGeometry(1, 1)
  ringGeometry.rotateX(-Math.PI / 2)

  const poolA = createPoolBuffers(MAX_POOL_A, initialBudget.poolA, puffGeometry, createPuffMaterial(), 4, AMBIENT_CAPACITY.drifters)
  const poolB = createPoolBuffers(MAX_POOL_B, initialBudget.poolB, moteGeometry, createMoteMaterial(), 5, AMBIENT_CAPACITY.motes)
  const poolC = createPoolBuffers(MAX_POOL_C, initialBudget.poolC, ringGeometry, createRingMaterial(), 2, AMBIENT_CAPACITY.rings)

  scene.add(poolC.mesh)
  scene.add(poolA.mesh)
  scene.add(poolB.mesh)

  const squashSlots: SquashSlotT[] = Array.from({ length: MAX_SQUASH_SLOTS }, () => ({
    isActive: false,
    object: null,
    baseScale: 1,
    age: 0,
    duration: SQUASH_DURATION
  }))

  const isEmitterAllowed = (kind: VfxEmitterKindT | undefined): boolean => {
    if (isDisposed || isPaused) return false
    const resolvedKind = kind ?? 'ambient'
    if (currentMode === 'wardrobe') return false
    if (currentMode === 'photo') return resolvedKind === 'ambient'
    if (resolvedKind === 'locomotion') return currentMode === 'play'
    return true
  }

  const allocateSlot = (pool: PoolBuffersT): number => {
    const slot = pool.head
    pool.head = (pool.head + 1) % pool.activeCapacity
    if (pool.isActive[slot] === 0) {
      pool.isActive[slot] = 1
      pool.activeCount += 1
    }
    pool.isDirty = true
    return slot
  }

  const clearSlot = (pool: PoolBuffersT, slot: number) => {
    pool.isActive[slot] = 0
    pool.mesh.setMatrixAt(slot, zeroMatrix)
    pool.attrColorArray[slot * 4 + 3] = 0
    pool.isDirty = true
  }

  const trimPoolToCapacity = (pool: PoolBuffersT, nextCapacity: number) => {
    const prevCapacity = pool.activeCapacity
    pool.activeCapacity = nextCapacity
    pool.head = pool.head % nextCapacity
    if (nextCapacity >= prevCapacity) return
    for (let index = nextCapacity; index < prevCapacity; index += 1) {
      if (pool.isActive[index] === 0) continue
      clearSlot(pool, index)
      pool.activeCount = Math.max(0, pool.activeCount - 1)
    }
    if (pool.activeCount === 0) {
      pool.mesh.count = 0
      pool.mesh.visible = false
    }
  }

  const getShade = (x: number, y: number, z: number): number =>
    options.isIndoors?.(x, y, z) ? INDOOR_SHADE : 1

  const emitSoftPuff = (params: SoftPuffParamsT): boolean => {
    if (!isEmitterAllowed(params.emitterKind)) return false
    const slot = allocateSlot(poolA)
    const color = resolveColorIntoScratch(params.color, DEFAULT_DUST_HEX)
    color.multiplyScalar(getShade(params.x, params.y, params.z))
    poolA.posX[slot] = params.x
    poolA.posY[slot] = params.y
    poolA.posZ[slot] = params.z
    poolA.velX[slot] = params.vx ?? 0
    poolA.velY[slot] = params.vy ?? 0.25
    poolA.velZ[slot] = params.vz ?? 0
    poolA.drag[slot] = params.drag ?? 7.5
    poolA.gravity[slot] = params.gravity ?? -0.45
    poolA.age[slot] = 0
    poolA.lifetime[slot] = Math.max(0.04, params.lifetime ?? 0.22)
    poolA.startScale[slot] = params.startScale ?? 0.12
    poolA.peakScale[slot] = params.peakScale ?? -1
    poolA.endScale[slot] = params.endScale ?? 0.34
    poolA.colorR[slot] = color.r
    poolA.colorG[slot] = color.g
    poolA.colorB[slot] = color.b
    poolA.opacity[slot] = params.opacity ?? 0.42
    poolA.rotation[slot] = params.rotation ?? nextRandom() * TWO_PI
    poolA.spin[slot] = params.spin ?? (nextRandom() - 0.5) * 1.4
    poolA.param0[slot] = params.softness ?? 0.8
    poolA.param1[slot] = 0
    poolA.param2[slot] = 0
    return true
  }

  const emitEmissiveMote = (params: EmissiveMoteParamsT): boolean => {
    if (!isEmitterAllowed(params.emitterKind)) return false
    const slot = allocateSlot(poolB)
    const color = resolveColorIntoScratch(params.color, DEFAULT_SPARK_HEX)
    poolB.posX[slot] = params.x
    poolB.posY[slot] = params.y
    poolB.posZ[slot] = params.z
    poolB.velX[slot] = params.vx ?? 0
    poolB.velY[slot] = params.vy ?? 0.35
    poolB.velZ[slot] = params.vz ?? 0
    poolB.drag[slot] = params.drag ?? 4.5
    poolB.gravity[slot] = params.gravity ?? -0.25
    poolB.age[slot] = 0
    poolB.lifetime[slot] = Math.max(0.04, params.lifetime ?? 0.19)
    poolB.startScale[slot] = params.startScale ?? 0.08
    poolB.peakScale[slot] = params.peakScale ?? -1
    poolB.endScale[slot] = params.endScale ?? 0.02
    poolB.colorR[slot] = color.r
    poolB.colorG[slot] = color.g
    poolB.colorB[slot] = color.b
    poolB.opacity[slot] = params.opacity ?? 0.72
    poolB.rotation[slot] = params.rotation ?? 0
    poolB.spin[slot] = params.spin ?? 0
    poolB.param0[slot] = params.intensity ?? 0.95
    poolB.param1[slot] = params.moodBlend ?? 0.28
    poolB.param2[slot] = params.coreSoftness ?? 0.36
    return true
  }

  const emitSurfaceRing = (params: SurfaceRingParamsT): boolean => {
    if (!isEmitterAllowed(params.emitterKind)) return false
    const slot = allocateSlot(poolC)
    const color = resolveColorIntoScratch(params.color, DEFAULT_RING_HEX)
    if (!params.isEmissive) color.multiplyScalar(getShade(params.x, params.y, params.z))
    poolC.posX[slot] = params.x
    poolC.posY[slot] = params.y
    poolC.posZ[slot] = params.z
    poolC.velX[slot] = 0
    poolC.velY[slot] = params.vy ?? 0
    poolC.velZ[slot] = 0
    poolC.drag[slot] = 0
    poolC.gravity[slot] = 0
    poolC.age[slot] = 0
    poolC.lifetime[slot] = Math.max(0.05, params.lifetime ?? REDUCED_RING_LIFETIME)
    poolC.startScale[slot] = params.startScale ?? 0.5
    poolC.peakScale[slot] = -1
    poolC.endScale[slot] = params.endScale ?? 1.45
    poolC.colorR[slot] = color.r
    poolC.colorG[slot] = color.g
    poolC.colorB[slot] = color.b
    poolC.opacity[slot] = params.opacity ?? 0.34
    poolC.rotation[slot] = 0
    poolC.spin[slot] = 0
    poolC.param0[slot] = 0
    poolC.param1[slot] = params.thickness ?? 0.085
    poolC.param2[slot] = params.isEmissive ? 1 : 0
    return true
  }

  const emitCalmRing = (
    x: number,
    y: number,
    z: number,
    startScale: number,
    endScale: number,
    color: string | number | ColorLikeT,
    isEmissive: boolean,
    emitterKind: VfxEmitterKindT
  ) => {
    scratchRingParams.x = x
    scratchRingParams.y = y
    scratchRingParams.z = z
    scratchRingParams.vy = 0
    scratchRingParams.lifetime = REDUCED_RING_LIFETIME
    scratchRingParams.startScale = startScale
    scratchRingParams.endScale = endScale
    scratchRingParams.color = color
    scratchRingParams.opacity = isEmissive ? 0.36 : 0.28
    scratchRingParams.thickness = 0.075
    scratchRingParams.isEmissive = isEmissive
    scratchRingParams.emitterKind = emitterKind
    emitSurfaceRing(scratchRingParams)
  }

  const restoreAllSquashes = () => {
    for (let index = 0; index < MAX_SQUASH_SLOTS; index += 1) {
      const slot = squashSlots[index]
      if (!slot.isActive) continue
      if (slot.object) {
        slot.object.scale.set(slot.baseScale, slot.baseScale, slot.baseScale)
      }
      slot.isActive = false
      slot.object = null
    }
  }

  const cancelMicroSquash = (object: T.Object3D) => {
    for (let index = 0; index < MAX_SQUASH_SLOTS; index += 1) {
      const slot = squashSlots[index]
      if (!slot.isActive || slot.object !== object) continue
      object.scale.set(slot.baseScale, slot.baseScale, slot.baseScale)
      slot.isActive = false
      slot.object = null
      return
    }
  }

  const triggerMicroSquash = (object: T.Object3D, baseScale: number) => {
    if (isReduceMotion || isPaused || isDisposed) return
    const safeScale = baseScale > 0 ? baseScale : 1
    let reuseIndex = -1
    let freeIndex = -1
    let oldestIndex = 0
    let oldestAge = -1

    for (let index = 0; index < MAX_SQUASH_SLOTS; index += 1) {
      const slot = squashSlots[index]
      if (slot.isActive && slot.object === object) {
        reuseIndex = index
        break
      }
      if (!slot.isActive && freeIndex < 0) freeIndex = index
      if (slot.isActive && slot.age > oldestAge) {
        oldestAge = slot.age
        oldestIndex = index
      }
    }

    const targetIndex = reuseIndex >= 0 ? reuseIndex : freeIndex >= 0 ? freeIndex : oldestIndex
    const slot = squashSlots[targetIndex]
    if (slot.isActive && slot.object && slot.object !== object) {
      slot.object.scale.set(slot.baseScale, slot.baseScale, slot.baseScale)
    }
    slot.isActive = true
    slot.object = object
    slot.baseScale = safeScale
    slot.age = 0
    slot.duration = SQUASH_DURATION
  }

  const scaledBurstCount = (highCount: number, minCount: number): number => {
    const budget = TIER_BUDGETS[qualityTier]
    return Math.max(minCount, Math.round(highCount * budget.burstScale))
  }

  const emitFurniturePlace = (object: T.Object3D, baseScale: number) => {
    if (!isEmitterAllowed('furnish')) return
    object.updateWorldMatrix(true, true)
    scratchBox.setFromObject(object)
    if (scratchBox.isEmpty()) {
      scratchCenter.copy(object.position)
      scratchSize.set(0.8, 0.8, 0.8)
    }
    if (!scratchBox.isEmpty()) {
      scratchBox.getCenter(scratchCenter)
      scratchBox.getSize(scratchSize)
    }
    const halfX = clampNumber(scratchSize.x * 0.5, 0.26, 2.2)
    const halfZ = clampNumber(scratchSize.z * 0.5, 0.26, 2.2)
    const footRadius = Math.max(halfX, halfZ)
    const baseY = scratchBox.isEmpty() ? object.position.y + 0.04 : scratchBox.min.y + 0.04

    if (isReduceMotion) {
      emitCalmRing(
        scratchCenter.x,
        baseY + 0.01,
        scratchCenter.z,
        footRadius * 1.15,
        footRadius * 2.15,
        DEFAULT_DUST_HEX,
        false,
        'furnish'
      )
      return
    }

    triggerMicroSquash(object, baseScale)

    const count = scaledBurstCount(10, 4)
    const puffScale = clampNumber(0.24 + footRadius * 0.14, 0.24, 0.48)
    const baseAngle = nextRandom() * TWO_PI

    for (let index = 0; index < count; index += 1) {
      const angle = baseAngle + (index / count) * TWO_PI + (nextRandom() - 0.5) * 0.28
      const dirX = Math.cos(angle)
      const dirZ = Math.sin(angle)
      const speed = 1.55 + nextRandom() * 0.85
      const size = puffScale * (0.85 + nextRandom() * 0.3)

      scratchPuffParams.x = scratchCenter.x + dirX * (halfX + 0.08)
      scratchPuffParams.y = baseY + 0.04 + nextRandom() * 0.05
      scratchPuffParams.z = scratchCenter.z + dirZ * (halfZ + 0.08)
      scratchPuffParams.vx = dirX * speed
      scratchPuffParams.vy = 0.34 + nextRandom() * 0.22
      scratchPuffParams.vz = dirZ * speed
      scratchPuffParams.drag = 9.2
      scratchPuffParams.gravity = -0.35
      scratchPuffParams.lifetime = 0.2 + nextRandom() * 0.04
      scratchPuffParams.startScale = size * 0.35
      scratchPuffParams.peakScale = size
      scratchPuffParams.endScale = 0
      scratchPuffParams.color = DEFAULT_DUST_HEX
      scratchPuffParams.opacity = 0.38
      scratchPuffParams.rotation = nextRandom() * TWO_PI
      scratchPuffParams.spin = (nextRandom() - 0.5) * 1.6
      scratchPuffParams.softness = 0.84
      scratchPuffParams.emitterKind = 'furnish'
      emitSoftPuff(scratchPuffParams)
    }

    // Subtle ground settle ring
    scratchRingParams.x = scratchCenter.x
    scratchRingParams.y = baseY + 0.005
    scratchRingParams.z = scratchCenter.z
    scratchRingParams.vy = 0
    scratchRingParams.lifetime = 0.19
    scratchRingParams.startScale = footRadius * 1.2
    scratchRingParams.endScale = footRadius * 2.15
    scratchRingParams.color = DEFAULT_DUST_HEX
    scratchRingParams.opacity = 0.16
    scratchRingParams.thickness = 0.06
    scratchRingParams.isEmissive = false
    scratchRingParams.emitterKind = 'furnish'
    emitSurfaceRing(scratchRingParams)
  }

  const emitWallPlace = (segments: WallSegmentVfxT[], corners: Vec3LikeT[]) => {
    if (!isEmitterAllowed('build') || segments.length === 0) return

    if (isReduceMotion) {
      let sumX = 0
      let sumY = 0
      let sumZ = 0
      for (let index = 0; index < segments.length; index += 1) {
        const seg = segments[index]
        sumX += (seg.startX + seg.endX) * 0.5
        sumY += seg.y
        sumZ += (seg.startZ + seg.endZ) * 0.5
      }
      const inv = 1 / segments.length
      const span = clampNumber(1.4 + segments.length * 0.65, 1.8, 5.2)
      emitCalmRing(sumX * inv, sumY * inv + 0.05, sumZ * inv, span * 0.55, span, DEFAULT_PLASTER_HEX, false, 'build')
      return
    }

    const puffsPerSegment = qualityTier === 'high' ? 3 : qualityTier === 'medium' ? 2 : 2
    const maxSegments = qualityTier === 'low' ? 6 : qualityTier === 'medium' ? 10 : 16
    const step = segments.length > maxSegments ? segments.length / maxSegments : 1

    for (let cursor = 0; cursor < segments.length; cursor += step) {
      const seg = segments[Math.floor(cursor)]
      const dx = seg.endX - seg.startX
      const dz = seg.endZ - seg.startZ
      const len = Math.max(0.001, Math.hypot(dx, dz))
      const perpX = -dz / len
      const perpZ = dx / len

      for (let sample = 0; sample < puffsPerSegment; sample += 1) {
        const share = (sample + 0.5) / puffsPerSegment
        const side = sample % 2 === 0 ? 1 : -1
        const size = 0.28 + nextRandom() * 0.1
        const outSpeed = 0.65 + nextRandom() * 0.45

        scratchPuffParams.x = seg.startX + dx * share + perpX * side * 0.12
        scratchPuffParams.y = seg.y + 0.06
        scratchPuffParams.z = seg.startZ + dz * share + perpZ * side * 0.12
        scratchPuffParams.vx = perpX * side * outSpeed
        scratchPuffParams.vy = 0.42 + nextRandom() * 0.24
        scratchPuffParams.vz = perpZ * side * outSpeed
        scratchPuffParams.drag = 8.4
        scratchPuffParams.gravity = -0.3
        scratchPuffParams.lifetime = 0.17 + nextRandom() * 0.03
        scratchPuffParams.startScale = size * 0.35
        scratchPuffParams.peakScale = size
        scratchPuffParams.endScale = 0
        scratchPuffParams.color = DEFAULT_PLASTER_HEX
        scratchPuffParams.opacity = 0.34
        scratchPuffParams.rotation = nextRandom() * TWO_PI
        scratchPuffParams.spin = (nextRandom() - 0.5) * 1.4
        scratchPuffParams.softness = 0.82
        scratchPuffParams.emitterKind = 'build'
        emitSoftPuff(scratchPuffParams)
      }
    }

    const cornerPuffs = qualityTier === 'high' ? 3 : qualityTier === 'medium' ? 2 : 1
    const maxCorners = Math.min(corners.length, 8)
    for (let cIndex = 0; cIndex < maxCorners; cIndex += 1) {
      const corner = corners[cIndex]
      for (let pIndex = 0; pIndex < cornerPuffs; pIndex += 1) {
        const angle = (pIndex / cornerPuffs) * TWO_PI + nextRandom() * 0.6
        const speed = 0.9 + nextRandom() * 0.55
        const size = 0.42 + nextRandom() * 0.12

        scratchPuffParams.x = corner.x + Math.cos(angle) * 0.1
        scratchPuffParams.y = corner.y + 0.08
        scratchPuffParams.z = corner.z + Math.sin(angle) * 0.1
        scratchPuffParams.vx = Math.cos(angle) * speed
        scratchPuffParams.vy = 0.65 + nextRandom() * 0.28
        scratchPuffParams.vz = Math.sin(angle) * speed
        scratchPuffParams.drag = 7.8
        scratchPuffParams.gravity = -0.4
        scratchPuffParams.lifetime = 0.19 + nextRandom() * 0.03
        scratchPuffParams.startScale = size * 0.35
        scratchPuffParams.peakScale = size
        scratchPuffParams.endScale = 0
        scratchPuffParams.color = DEFAULT_PLASTER_HEX
        scratchPuffParams.opacity = 0.42
        scratchPuffParams.rotation = nextRandom() * TWO_PI
        scratchPuffParams.spin = (nextRandom() - 0.5) * 1.8
        scratchPuffParams.softness = 0.85
        scratchPuffParams.emitterKind = 'build'
        emitSoftPuff(scratchPuffParams)
      }
    }
  }

  const emitDeleteBurst = (
    centerX: number,
    centerY: number,
    centerZ: number,
    baseY: number,
    radius = 0.65
  ) => {
    if (!isEmitterAllowed('build')) return
    const clampedRadius = clampNumber(radius, 0.35, 1.8)

    if (isReduceMotion) {
      emitCalmRing(
        centerX,
        baseY + 0.04,
        centerZ,
        clampedRadius * 0.9,
        clampedRadius * 1.9,
        DEFAULT_DUST_HEX,
        false,
        'build'
      )
      return
    }

    const count = scaledBurstCount(10, 5)
    const baseAngle = nextRandom() * TWO_PI

    for (let index = 0; index < count; index += 1) {
      const angle = baseAngle + (index / count) * TWO_PI + (nextRandom() - 0.5) * 0.35
      const radialOffset = clampedRadius * (0.18 + nextRandom() * 0.38)
      const speed = 0.55 + nextRandom() * 0.5
      const swirl = 0.38
      const dirX = Math.cos(angle)
      const dirZ = Math.sin(angle)
      const size = clampNumber(0.32 + clampedRadius * 0.18, 0.32, 0.58) * (0.85 + nextRandom() * 0.3)

      scratchPuffParams.x = centerX + dirX * radialOffset
      scratchPuffParams.y = centerY + (nextRandom() - 0.5) * clampedRadius * 0.45
      scratchPuffParams.z = centerZ + dirZ * radialOffset
      scratchPuffParams.vx = dirX * speed - dirZ * swirl
      scratchPuffParams.vy = 1.05 + nextRandom() * 0.65
      scratchPuffParams.vz = dirZ * speed + dirX * swirl
      scratchPuffParams.drag = 5.4
      scratchPuffParams.gravity = -0.8
      scratchPuffParams.lifetime = 0.22 + nextRandom() * 0.04
      scratchPuffParams.startScale = size * 0.35
      scratchPuffParams.peakScale = size
      scratchPuffParams.endScale = 0
      scratchPuffParams.color = DEFAULT_DUST_HEX
      scratchPuffParams.opacity = 0.42
      scratchPuffParams.rotation = nextRandom() * TWO_PI
      scratchPuffParams.spin = (nextRandom() - 0.5) * 2.2
      scratchPuffParams.softness = 0.86
      scratchPuffParams.emitterKind = 'build'
      emitSoftPuff(scratchPuffParams)
    }
  }

  const emitLightToggleOn = (
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    color: string | number | ColorLikeT,
    floorY?: number
  ) => {
    if (!isEmitterAllowed('light')) return

    if (isReduceMotion) {
      const ringY = floorY !== undefined ? floorY + 0.05 : anchorY
      emitCalmRing(anchorX, ringY, anchorZ, 0.35, 1.15, color, true, 'light')
      return
    }

    // Quiet emissive halo at light anchor
    scratchMoteParams.x = anchorX
    scratchMoteParams.y = anchorY
    scratchMoteParams.z = anchorZ
    scratchMoteParams.vx = 0
    scratchMoteParams.vy = 0.08
    scratchMoteParams.vz = 0
    scratchMoteParams.drag = 5
    scratchMoteParams.gravity = 0
    scratchMoteParams.lifetime = 0.18
    scratchMoteParams.startScale = 0.2
    scratchMoteParams.peakScale = 0.68
    scratchMoteParams.endScale = 0.82
    scratchMoteParams.color = color
    scratchMoteParams.opacity = 0.38
    scratchMoteParams.intensity = 0.88
    scratchMoteParams.moodBlend = 0.26
    scratchMoteParams.coreSoftness = 0.48
    scratchMoteParams.rotation = 0
    scratchMoteParams.spin = 0
    scratchMoteParams.emitterKind = 'light'
    emitEmissiveMote(scratchMoteParams)

    // 3-5 tiny drifting sparks tinted to the lamp's light color
    const sparkCount = qualityTier === 'high' ? 5 : qualityTier === 'medium' ? 4 : 3
    const baseAngle = nextRandom() * TWO_PI

    for (let index = 0; index < sparkCount; index += 1) {
      const angle = baseAngle + (index / sparkCount) * TWO_PI + (nextRandom() - 0.5) * 0.45
      const radialSpeed = 0.55 + nextRandom() * 0.55
      const size = 0.085 + nextRandom() * 0.045

      scratchMoteParams.x = anchorX + Math.cos(angle) * 0.05
      scratchMoteParams.y = anchorY + (nextRandom() - 0.5) * 0.05
      scratchMoteParams.z = anchorZ + Math.sin(angle) * 0.05
      scratchMoteParams.vx = Math.cos(angle) * radialSpeed
      scratchMoteParams.vy = 0.48 + nextRandom() * 0.45
      scratchMoteParams.vz = Math.sin(angle) * radialSpeed
      scratchMoteParams.drag = 5.2
      scratchMoteParams.gravity = -0.35
      scratchMoteParams.lifetime = 0.18 + nextRandom() * 0.05
      scratchMoteParams.startScale = size * 0.5
      scratchMoteParams.peakScale = size
      scratchMoteParams.endScale = 0
      scratchMoteParams.color = color
      scratchMoteParams.opacity = 0.72
      scratchMoteParams.intensity = 1.05
      scratchMoteParams.moodBlend = 0.25
      scratchMoteParams.coreSoftness = 0.32
      scratchMoteParams.rotation = 0
      scratchMoteParams.spin = 0
      scratchMoteParams.emitterKind = 'light'
      emitEmissiveMote(scratchMoteParams)
    }

    if (floorY !== undefined && anchorY - floorY <= 3.2) {
      scratchRingParams.x = anchorX
      scratchRingParams.y = floorY + 0.03
      scratchRingParams.z = anchorZ
      scratchRingParams.vy = 0
      scratchRingParams.lifetime = 0.2
      scratchRingParams.startScale = 0.35
      scratchRingParams.endScale = 1.1
      scratchRingParams.color = color
      scratchRingParams.opacity = 0.18
      scratchRingParams.thickness = 0.065
      scratchRingParams.isEmissive = true
      scratchRingParams.emitterKind = 'light'
      emitSurfaceRing(scratchRingParams)
    }
  }

  const emitJumpTakeoff = (x: number, y: number, z: number) => {
    if (!isEmitterAllowed('locomotion')) return
    if (isReduceMotion) {
      emitCalmRing(x, y + 0.04, z, 0.3, 0.78, DEFAULT_DUST_HEX, false, 'locomotion')
      return
    }

    const baseAngle = nextRandom() * TWO_PI
    for (let index = 0; index < 3; index += 1) {
      const angle = baseAngle + (index / 3) * TWO_PI + (nextRandom() - 0.5) * 0.3
      const speed = 0.75 + nextRandom() * 0.35
      const size = 1.9 + nextRandom() * 0.3

      scratchPuffParams.x = x + Math.cos(angle) * 0.55
      scratchPuffParams.y = y + size * 0.3
      scratchPuffParams.z = z + Math.sin(angle) * 0.55
      scratchPuffParams.vx = Math.cos(angle) * speed
      scratchPuffParams.vy = 0.22 + nextRandom() * 0.14
      scratchPuffParams.vz = Math.sin(angle) * speed
      scratchPuffParams.drag = 8.6
      scratchPuffParams.gravity = -0.2
      scratchPuffParams.lifetime = 0.32 + nextRandom() * 0.05
      scratchPuffParams.startScale = size * 0.35
      scratchPuffParams.peakScale = size
      scratchPuffParams.endScale = 0
      scratchPuffParams.color = GROUND_DUST_HEX
      scratchPuffParams.opacity = 0.7
      scratchPuffParams.rotation = nextRandom() * TWO_PI
      scratchPuffParams.spin = (nextRandom() - 0.5) * 1.4
      scratchPuffParams.softness = 0.6
      scratchPuffParams.emitterKind = 'locomotion'
      emitSoftPuff(scratchPuffParams)
    }
  }

  const emitJumpLanding = (x: number, y: number, z: number, impactSpeed: number) => {
    if (!isEmitterAllowed('locomotion')) return
    const impactShare = clampNumber((impactSpeed - 2) / 14, 0, 1)

    if (isReduceMotion) {
      emitCalmRing(x, y + 0.04, z, 0.36, 0.92 + impactShare * 0.35, DEFAULT_DUST_HEX, false, 'locomotion')
      return
    }

    const count = impactShare > 0.45 ? 6 : 5
    const baseAngle = nextRandom() * TWO_PI
    const scaleBoost = 1 + impactShare * 0.38
    const speedBoost = 1 + impactShare * 0.45

    for (let index = 0; index < count; index += 1) {
      const angle = baseAngle + (index / count) * TWO_PI + (nextRandom() - 0.5) * 0.28
      const speed = (1.1 + nextRandom() * 0.45) * speedBoost
      const size = (2.2 + nextRandom() * 0.4) * scaleBoost

      scratchPuffParams.x = x + Math.cos(angle) * 0.65
      scratchPuffParams.y = y + size * 0.3
      scratchPuffParams.z = z + Math.sin(angle) * 0.65
      scratchPuffParams.vx = Math.cos(angle) * speed
      scratchPuffParams.vy = 0.26 + nextRandom() * 0.18 + impactShare * 0.14
      scratchPuffParams.vz = Math.sin(angle) * speed
      scratchPuffParams.drag = 9.0
      scratchPuffParams.gravity = -0.25
      scratchPuffParams.lifetime = 0.36 + nextRandom() * 0.06
      scratchPuffParams.startScale = size * 0.35
      scratchPuffParams.peakScale = size
      scratchPuffParams.endScale = 0
      scratchPuffParams.color = GROUND_DUST_HEX
      scratchPuffParams.opacity = 0.72 + impactShare * 0.12
      scratchPuffParams.rotation = nextRandom() * TWO_PI
      scratchPuffParams.spin = (nextRandom() - 0.5) * 1.6
      scratchPuffParams.softness = 0.6
      scratchPuffParams.emitterKind = 'locomotion'
      emitSoftPuff(scratchPuffParams)
    }
  }

  const emitFootstep = (x: number, y: number, z: number, yaw: number, isRightFoot: boolean) => {
    if (isReduceMotion || !isEmitterAllowed('locomotion')) return
    const side = isRightFoot ? 1 : -1
    const forwardX = Math.sin(yaw)
    const forwardZ = Math.cos(yaw)
    const rightX = Math.cos(yaw)
    const rightZ = -Math.sin(yaw)
    const size = 1.5 + nextRandom() * 0.25

    scratchPuffParams.x = x + rightX * side * 0.22 - forwardX * 0.5
    scratchPuffParams.y = y + size * 0.3
    scratchPuffParams.z = z + rightZ * side * 0.22 - forwardZ * 0.5
    scratchPuffParams.vx = -forwardX * 0.32 + rightX * side * 0.14
    scratchPuffParams.vy = 0.18 + nextRandom() * 0.08
    scratchPuffParams.vz = -forwardZ * 0.32 + rightZ * side * 0.14
    scratchPuffParams.drag = 8.2
    scratchPuffParams.gravity = -0.16
    scratchPuffParams.lifetime = 0.34 + nextRandom() * 0.05
    scratchPuffParams.startScale = size * 0.38
    scratchPuffParams.peakScale = size
    scratchPuffParams.endScale = 0
    scratchPuffParams.color = GROUND_DUST_HEX
    scratchPuffParams.opacity = 0.6 + nextRandom() * 0.08
    scratchPuffParams.rotation = nextRandom() * TWO_PI
    scratchPuffParams.spin = (nextRandom() - 0.5) * 1.1
    scratchPuffParams.softness = 0.6
    scratchPuffParams.emitterKind = 'locomotion'
    emitSoftPuff(scratchPuffParams)
  }

  const syncAtmosphere = (state: VfxAtmosphereStateT) => {
    if (isDisposed) return
    const dayShare = clampNumber(state.dayFactor, 0, 1)
    const daySmooth = smooth01(dayShare)
    const nightFloor = 0.14
    const dayCurve = nightFloor + (1 - nightFloor) * daySmooth

    // Non-emissive lighting parity (Pool A & Pool C):
    // Combine resolved ambient + lightTint + skyTint attenuated smoothly by dayFactor & exposure
    scratchLight.setRGB(
      state.ambientColor.r * 0.68 + state.lightTint.r * 0.24 * dayCurve + state.skyTint.r * 0.08 * dayCurve,
      state.ambientColor.g * 0.68 + state.lightTint.g * 0.24 * dayCurve + state.skyTint.g * 0.08 * dayCurve,
      state.ambientColor.b * 0.68 + state.lightTint.b * 0.24 * dayCurve + state.skyTint.b * 0.08 * dayCurve
    )
    const exposureScale = clampNumber(state.exposure, 0.45, 1.45)
    const dayAttenuation = (0.62 + 0.38 * dayShare) * exposureScale
    scratchLight.multiplyScalar(dayAttenuation)
    atmosphereUniforms.nonEmissiveLight.value.copy(scratchLight)

    // Mood-harmonized emissive tint (Pool B): blend active lightTint with optional moodTint
    atmosphereUniforms.emissiveMoodTint.value.setRGB(
      state.lightTint.r,
      state.lightTint.g,
      state.lightTint.b
    )
    if (state.moodTint && (state.moodStrength ?? 0) > 0.001) {
      scratchColor.setRGB(state.moodTint.r, state.moodTint.g, state.moodTint.b)
      atmosphereUniforms.emissiveMoodTint.value.lerp(
        scratchColor,
        clampNumber((state.moodStrength ?? 0) * 0.45, 0, 0.45)
      )
    }

    // Restrain emissives so they stay legible in daylight and never blow out under night exposure/bloom
    const inverseExposure = 1 / clampNumber(state.exposure, 0.75, 1.35)
    atmosphereUniforms.emissiveGain.value = clampNumber((0.92 + 0.14 * (1 - dayShare)) * inverseExposure, 0.72, 1.08)
    atmosphereUniforms.dayFactor.value = dayShare
    atmosphereUniforms.fogNear.value = state.fogNear
    atmosphereUniforms.fogFar.value = state.fogFar
    atmosphereUniforms.fogMistAmount.value = state.fogMistAmount ?? 0.5
    atmosphereUniforms.fogFarClear.value = state.fogFarClear ?? 0
  }

  const setQualityTier = (tier: GraphicsQualityT) => {
    if (isDisposed || qualityTier === tier) return
    qualityTier = tier
    const budget = TIER_BUDGETS[tier]
    trimPoolToCapacity(poolA, budget.poolA)
    trimPoolToCapacity(poolB, budget.poolB)
    trimPoolToCapacity(poolC, budget.poolC)
  }

  const setReduceMotion = (isEnabled: boolean) => {
    isReduceMotion = isEnabled
    if (isEnabled) restoreAllSquashes()
  }

  const setMode = (mode: AppModeT) => {
    if (currentMode === mode) return
    currentMode = mode
    isPaused = mode === 'wardrobe'
    if (isPaused) {
      restoreAllSquashes()
      poolA.mesh.visible = false
      poolB.mesh.visible = false
      poolC.mesh.visible = false
      return
    }
    poolA.mesh.visible = poolA.activeCount > 0 || poolA.ambientCount > 0
    poolB.mesh.visible = poolB.activeCount > 0 || poolB.ambientCount > 0
    poolC.mesh.visible = poolC.activeCount > 0 || poolC.ambientCount > 0
  }

  const commitPool = (pool: PoolBuffersT, highestActive: number) => {
    const count = pool.ambientCount > 0 ? pool.maxCapacity + pool.ambientCount : highestActive + 1
    pool.mesh.count = count
    pool.mesh.visible = count > 0
    pool.isDirty = false
    if (count === 0) return
    pool.mesh.instanceMatrix.needsUpdate = true
    pool.attrColor.needsUpdate = true
    pool.attrParam.needsUpdate = true
  }

  // ---- Ambient range writes (no allocation) ---------------------------------
  const writeAmbient = (
    pool: PoolBuffersT, slot: number, color: T.Color, alpha: number,
    param0: number, param1: number, param2: number, param3: number
  ) => {
    const index = pool.maxCapacity + slot
    const offset = index * 4
    pool.attrColorArray[offset] = color.r
    pool.attrColorArray[offset + 1] = color.g
    pool.attrColorArray[offset + 2] = color.b
    pool.attrColorArray[offset + 3] = alpha
    pool.attrParamArray[offset] = param0
    pool.attrParamArray[offset + 1] = param1
    pool.attrParamArray[offset + 2] = param2
    pool.attrParamArray[offset + 3] = param3
    pool.mesh.setMatrixAt(index, alpha > 0.003 ? scratchMatrix : zeroMatrix)
  }

  const composeBillboard = (x: number, y: number, z: number, width: number, height: number, rotation: number) => {
    camera.getWorldQuaternion(scratchCamQuat)
    scratchSpinQuat.setFromAxisAngle(scratchZAxis, rotation)
    scratchQuat.multiplyQuaternions(scratchCamQuat, scratchSpinQuat)
    scratchPos.set(x, y, z)
    scratchScale.set(width, height, 1)
    scratchMatrix.compose(scratchPos, scratchQuat, scratchScale)
  }

  const ambient: AmbientWriterT = {
    writeDrifter: (slot, x, y, z, width, height, rotation, color, alpha, shape) => {
      composeBillboard(x, y, z, width, height, rotation)
      writeAmbient(poolA, slot, color, alpha, 0.65, shape, 0, 0)
    },
    writeMote: (slot, x, y, z, size, color, alpha, intensity) => {
      composeBillboard(x, y, z, size, size, 0)
      writeAmbient(poolB, slot, color, alpha, intensity, 0.28, 0.4, 0)
    },
    writeRing: (slot, x, y, z, scale, color, alpha, lifeShare) => {
      scratchMatrix.makeScale(scale, 1, scale)
      scratchMatrix.setPosition(x, y, z)
      writeAmbient(poolC, slot, color, alpha, lifeShare, 0.07, 0, 0)
    },
    setCounts: (drifters, motes, rings) => {
      poolA.ambientCount = drifters
      poolB.ambientCount = motes
      poolC.ambientCount = rings
    }
  }

  const updateBillboardPool = (pool: PoolBuffersT, dt: number, fadeInEnd: number) => {
    if (pool.activeCount === 0 && pool.ambientCount === 0 && !pool.isDirty) {
      pool.mesh.visible = false
      pool.mesh.count = 0
      return
    }

    let highestActive = -1
    const cap = pool.activeCapacity

    for (let index = 0; index < cap; index += 1) {
      if (pool.isActive[index] === 0) continue

      const nextAge = pool.age[index] + dt
      const life = pool.lifetime[index]
      if (nextAge >= life) {
        clearSlot(pool, index)
        pool.activeCount = Math.max(0, pool.activeCount - 1)
        continue
      }

      pool.age[index] = nextAge
      const lifeShare = nextAge / life
      const damp = Math.exp(-pool.drag[index] * dt)
      pool.velX[index] *= damp
      pool.velY[index] = pool.velY[index] * damp - pool.gravity[index] * dt
      pool.velZ[index] *= damp

      pool.posX[index] += pool.velX[index] * dt
      pool.posY[index] += pool.velY[index] * dt
      pool.posZ[index] += pool.velZ[index] * dt
      pool.rotation[index] += pool.spin[index] * dt

      const scale = evaluateScale(
        pool.startScale[index],
        pool.peakScale[index],
        pool.endScale[index],
        lifeShare
      )
      const alpha = evaluateAlpha(pool.opacity[index], lifeShare, fadeInEnd)

      scratchPos.set(pool.posX[index], pool.posY[index], pool.posZ[index])
      const rot = pool.rotation[index]
      if (rot !== 0) {
        scratchSpinQuat.setFromAxisAngle(scratchZAxis, rot)
        scratchQuat.multiplyQuaternions(scratchCamQuat, scratchSpinQuat)
      }
      if (rot === 0) {
        scratchQuat.copy(scratchCamQuat)
      }
      scratchScale.set(scale, scale, 1)
      scratchMatrix.compose(scratchPos, scratchQuat, scratchScale)
      pool.mesh.setMatrixAt(index, scratchMatrix)

      const offset = index * 4
      pool.attrColorArray[offset] = pool.colorR[index]
      pool.attrColorArray[offset + 1] = pool.colorG[index]
      pool.attrColorArray[offset + 2] = pool.colorB[index]
      pool.attrColorArray[offset + 3] = alpha

      pool.attrParamArray[offset] = pool.param0[index]
      pool.attrParamArray[offset + 1] = pool.param1[index]
      pool.attrParamArray[offset + 2] = pool.param2[index]
      pool.attrParamArray[offset + 3] = lifeShare

      highestActive = index
    }

    commitPool(pool, highestActive)
  }

  const updateRingPool = (pool: PoolBuffersT, dt: number) => {
    if (pool.activeCount === 0 && pool.ambientCount === 0 && !pool.isDirty) {
      pool.mesh.visible = false
      pool.mesh.count = 0
      return
    }

    let highestActive = -1
    const cap = pool.activeCapacity

    for (let index = 0; index < cap; index += 1) {
      if (pool.isActive[index] === 0) continue

      const nextAge = pool.age[index] + dt
      const life = pool.lifetime[index]
      if (nextAge >= life) {
        clearSlot(pool, index)
        pool.activeCount = Math.max(0, pool.activeCount - 1)
        continue
      }

      pool.age[index] = nextAge
      const lifeShare = nextAge / life
      pool.posY[index] += pool.velY[index] * dt

      const scale = evaluateScale(pool.startScale[index], -1, pool.endScale[index], lifeShare)
      const alpha = evaluateAlpha(pool.opacity[index], lifeShare, 0.12)

      scratchMatrix.makeScale(scale, 1, scale)
      scratchMatrix.setPosition(pool.posX[index], pool.posY[index], pool.posZ[index])
      pool.mesh.setMatrixAt(index, scratchMatrix)

      const offset = index * 4
      pool.attrColorArray[offset] = pool.colorR[index]
      pool.attrColorArray[offset + 1] = pool.colorG[index]
      pool.attrColorArray[offset + 2] = pool.colorB[index]
      pool.attrColorArray[offset + 3] = alpha

      pool.attrParamArray[offset] = lifeShare
      pool.attrParamArray[offset + 1] = pool.param1[index]
      pool.attrParamArray[offset + 2] = pool.param2[index]
      pool.attrParamArray[offset + 3] = 0

      highestActive = index
    }

    commitPool(pool, highestActive)
  }

  const updateSquashes = (dt: number) => {
    for (let index = 0; index < MAX_SQUASH_SLOTS; index += 1) {
      const slot = squashSlots[index]
      if (!slot.isActive) continue
      const obj = slot.object
      if (!obj || !obj.parent) {
        slot.isActive = false
        slot.object = null
        continue
      }
      slot.age += dt
      if (slot.age >= slot.duration) {
        obj.scale.set(slot.baseScale, slot.baseScale, slot.baseScale)
        slot.isActive = false
        slot.object = null
        continue
      }
      const share = slot.age / slot.duration
      const scaleY = slot.baseScale * evaluateSquashY(share)
      obj.scale.set(slot.baseScale, scaleY, slot.baseScale)
    }
  }

  const update = (deltaSeconds: number) => {
    if (isDisposed || isPaused) return
    const dt = clampNumber(deltaSeconds, 0, 0.05)
    if (dt <= 0) return

    updateSquashes(dt)

    if (poolA.activeCount > 0 || poolB.activeCount > 0) {
      camera.getWorldQuaternion(scratchCamQuat)
    }
    updateBillboardPool(poolA, dt, 0.16)
    updateBillboardPool(poolB, dt, 0.14)
    updateRingPool(poolC, dt)
  }

  const dispose = () => {
    if (isDisposed) return
    isDisposed = true
    restoreAllSquashes()
    scene.remove(poolA.mesh)
    scene.remove(poolB.mesh)
    scene.remove(poolC.mesh)
    poolA.geometry.dispose()
    poolA.material.dispose()
    poolB.geometry.dispose()
    poolB.material.dispose()
    poolC.geometry.dispose()
    poolC.material.dispose()
  }

  const getStats = (): VfxStatsT => ({
    qualityTier,
    isReduceMotion,
    mode: currentMode,
    isPaused,
    activePuffs: poolA.activeCount,
    activeMotes: poolB.activeCount,
    activeRings: poolC.activeCount,
    capacityA: poolA.activeCapacity,
    capacityB: poolB.activeCapacity,
    capacityC: poolC.activeCapacity
  })

  return {
    ambient,
    getQualityTier: () => qualityTier,
    getIsReduceMotion: () => isReduceMotion,
    emitSoftPuff,
    emitEmissiveMote,
    emitSurfaceRing,
    syncAtmosphere,
    setQualityTier,
    setReduceMotion,
    setMode,
    update,
    dispose,
    emitFurniturePlace,
    emitWallPlace,
    emitDeleteBurst,
    emitLightToggleOn,
    emitJumpTakeoff,
    emitJumpLanding,
    emitFootstep,
    cancelMicroSquash,
    getStats
  }
}
