import * as T from 'three/webgpu'
import type { GraphicsQualityT, VfxSystemT } from './vfxSystem'
import { waterUniforms } from './waterPalette'

// Ambient world life: seasonal drifters, fireflies, lantern moths and
// rain ripples. Everything draws into the vfxSystem pools, so it adds
// no draw calls. All state is preallocated.

export type AmbientSeasonT = 'Spring' | 'Summer' | 'Autumn' | 'Winter'

export type LanternT = {
  uid: string | number
  anchor: T.Vector3
  light: { color?: string }
}

export type AmbientFrameT = {
  /** The camera target. The ambient volume follows it. */
  focusX: number
  focusZ: number
  dayFactor: number
  season: AmbientSeasonT
  weather: string
  rain: number
  /** Weather wind strength, 0 to 1, and heading in degrees. */
  wind: number
  windDegrees: number
}

export type AmbientLifeOptionsT = {
  vfx: VfxSystemT
  getGroundHeight: (x: number, z: number) => number
  getWaterLevel: (x: number, z: number) => number | null
  isDryLand: (x: number, z: number) => boolean
  getShoreDistance: (x: number, z: number) => number
  isIndoors: (x: number, y: number, z: number) => boolean
  forEachLantern: (visit: (lantern: LanternT) => void) => void
}

type SeasonProfileT = {
  colors: T.Color[]
  width: number
  height: number
  shape: number
  fallLow: number
  fallSpan: number
  flutter: number
  tumble: number
  share: number
  opacity: number
  isRising: boolean
}

type DrifterT = {
  x: number
  y: number
  z: number
  level: number
  season: AmbientSeasonT
  colorIndex: number
  size: number
  fall: number
  phase: number
  spin: number
  rotation: number
  indoorTimer: number
  isInside: boolean
  isPlaced: boolean
}

type FireflyT = {
  x: number
  y: number
  z: number
  level: number
  phase: number
  rate: number
  colorIndex: number
  isPlaced: boolean
}

type LanternSlotT = {
  uid: string | number | null
  x: number
  y: number
  z: number
  colorKey: string
  color: T.Color
  level: number
  motes: number
  isSeen: boolean
}

type RippleT = {
  x: number
  y: number
  z: number
  age: number
  lifetime: number
  peak: number
  isAlive: boolean
}

type BudgetT = { drifters: number; motes: number; ripples: number }

const BUDGETS: Record<GraphicsQualityT, BudgetT> = {
  low: { drifters: 24, motes: 16, ripples: 12 },
  medium: { drifters: 56, motes: 36, ripples: 28 },
  high: { drifters: 100, motes: 64, ripples: 48 }
}

const HALF_SPAN = 12
const VOLUME_HEIGHT = 10
const LANTERN_REACH = 18
const MAX_LANTERNS = 12
const MOTES_PER_LANTERN = 3
const RESCAN_SECONDS = 0.25
const RIPPLE_REACH = 22
const TWO_PI = Math.PI * 2

const toColors = (...hexes: string[]) => hexes.map(hex => new T.Color(hex))

const SEASONS: Record<AmbientSeasonT, SeasonProfileT> = {
  Spring: {
    colors: toColors('#ee8fab', '#f6b6c6', '#fde3d8'),
    width: 0.42, height: 0.68, shape: 1, fallLow: 0.35, fallSpan: 0.3,
    flutter: 0.45, tumble: 1.6, share: 1, opacity: 0.92, isRising: false
  },
  Summer: {
    colors: toColors('#ffe7a3', '#fff3cc', '#f8d98a'),
    width: 0.27, height: 0.27, shape: 0, fallLow: 0.06, fallSpan: 0.14,
    flutter: 0.3, tumble: 0.4, share: 0.85, opacity: 0.75, isRising: true
  },
  Autumn: {
    colors: toColors('#d98a2b', '#a8511f', '#c79a35'),
    width: 0.5, height: 0.8, shape: 1, fallLow: 0.55, fallSpan: 0.4,
    flutter: 0.55, tumble: 2.8, share: 1, opacity: 0.96, isRising: false
  },
  Winter: {
    colors: toColors('#eef6ff', '#d8e8fb', '#ffffff'),
    width: 0.24, height: 0.24, shape: 0, fallLow: 0.12, fallSpan: 0.14,
    flutter: 0.22, tumble: 0.3, share: 0.45, opacity: 0.7, isRising: false
  }
}

const FIREFLY_COLORS = toColors('#ffd86b', '#e8f08a', '#ffc75e')
const RIPPLE_WHITE = new T.Color(1, 1, 1)
const warmWhite = '#ffd9a0'

const rippleColor = new T.Color()

const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value)

const smoothstep = (low: number, high: number, value: number) => {
  const share = clamp01((value - low) / (high - low))
  return share * share * (3 - 2 * share)
}

const approach = (value: number, target: number, step: number) => {
  if (value < target) return Math.min(target, value + step)
  return Math.max(target, value - step)
}

const wrapAround = (value: number, center: number) => {
  const span = HALF_SPAN * 2
  const offset = value - center + HALF_SPAN
  return center - HALF_SPAN + (((offset % span) + span) % span)
}

export const createAmbientLife = (options: AmbientLifeOptionsT) => {
  const writer = options.vfx.ambient
  let randomState = 90210
  let clock = 0
  let rescanTimer = 0
  let rippleDebt = 0

  const random = () => {
    randomState = (randomState * 1664525 + 1013904223) >>> 0
    return randomState / 4294967296
  }

  const drifters: DrifterT[] = Array.from({ length: BUDGETS.high.drifters }, () => ({
    x: 0, y: 0, z: 0, level: 0, season: 'Summer', colorIndex: 0, size: 1, fall: 0,
    phase: 0, spin: 0, rotation: 0, indoorTimer: 0, isInside: false, isPlaced: false
  }))

  const fireflies: FireflyT[] = Array.from({ length: BUDGETS.high.motes }, () => ({
    x: 0, y: 0, z: 0, level: 0, phase: 0, rate: 0.45, colorIndex: 0, isPlaced: false
  }))

  const lanterns: LanternSlotT[] = Array.from({ length: MAX_LANTERNS }, () => ({
    uid: null, x: 0, y: 0, z: 0, colorKey: '', color: new T.Color(), level: 0,
    motes: MOTES_PER_LANTERN, isSeen: false
  }))

  const ripples: RippleT[] = Array.from({ length: BUDGETS.high.ripples }, () => ({
    x: 0, y: 0, z: 0, age: 0, lifetime: 0.55, peak: 0.43, isAlive: false
  }))

  const getFloor = (x: number, z: number) => {
    const ground = options.getGroundHeight(x, z)
    const water = options.getWaterLevel(x, z)
    return water === null ? ground : Math.max(ground, water)
  }

  // ---- Seasonal drifters ----------------------------------------------------

  const spawnDrifter = (drifter: DrifterT, frame: AmbientFrameT, base: number, isFirst: boolean) => {
    const profile = SEASONS[frame.season]
    drifter.season = frame.season
    drifter.x = frame.focusX + (random() * 2 - 1) * HALF_SPAN
    drifter.z = frame.focusZ + (random() * 2 - 1) * HALF_SPAN
    const floor = getFloor(drifter.x, drifter.z)
    const top = base + VOLUME_HEIGHT
    const scattered = floor + random() * Math.max(1, top - floor)
    const entry = profile.isRising ? floor + 0.3 + random() * 3 : top - random() * 2
    drifter.y = isFirst ? scattered : entry
    drifter.level = 0
    drifter.colorIndex = Math.floor(random() * profile.colors.length)
    drifter.size = 0.8 + random() * 0.4
    drifter.fall = profile.fallLow + random() * profile.fallSpan
    drifter.phase = random() * TWO_PI
    drifter.spin = (random() - 0.5) * profile.tumble * 2
    drifter.rotation = random() * TWO_PI
    drifter.indoorTimer = 0
    drifter.isPlaced = true
  }

  const updateDrifters = (dt: number, frame: AmbientFrameT, budget: number) => {
    if (budget === 0) return
    const base = options.getGroundHeight(frame.focusX, frame.focusZ)
    const radians = T.MathUtils.degToRad(frame.windDegrees)
    const isWet = frame.weather === 'rain' || frame.weather === 'storm'
    const speed = (0.35 + frame.wind * 1.5) * (isWet ? 1.3 : 1)
    const windX = Math.cos(radians) * speed
    const windZ = Math.sin(radians) * speed

    for (let index = 0; index < budget; index += 1) {
      const drifter = drifters[index]
      if (!drifter.isPlaced) spawnDrifter(drifter, frame, base, true)
      const profile = SEASONS[drifter.season]
      const sway = Math.sin(clock * 1.7 + drifter.phase) * profile.flutter
      const vertical = profile.isRising ? drifter.fall : -drifter.fall
      drifter.x = wrapAround(drifter.x + (windX + Math.cos(radians + Math.PI / 2) * sway) * dt, frame.focusX)
      drifter.z = wrapAround(drifter.z + (windZ + Math.sin(radians + Math.PI / 2) * sway) * dt, frame.focusZ)
      drifter.y += (vertical + Math.sin(clock * 2.3 + drifter.phase) * 0.08) * dt
      drifter.rotation += drifter.spin * dt

      const floor = getFloor(drifter.x, drifter.z)
      const top = base + VOLUME_HEIGHT
      const height = drifter.y - floor
      const hasLanded = height < 0.03 || drifter.y > top + 0.5 || (profile.isRising && height > 7)

      drifter.indoorTimer -= dt
      if (drifter.indoorTimer <= 0) {
        drifter.indoorTimer = 0.25
        drifter.isInside = options.isIndoors(drifter.x, drifter.y, drifter.z)
      }

      const isStormThinned = frame.weather === 'storm' && profile.share > 0.5 && index >= budget * 0.4
      const isWanted = drifter.season === frame.season && index < budget * profile.share && !isStormThinned
      drifter.level = approach(drifter.level, isWanted ? 1 : 0, dt * 1.6)

      const edgeX = HALF_SPAN - Math.abs(drifter.x - frame.focusX)
      const edgeZ = HALF_SPAN - Math.abs(drifter.z - frame.focusZ)
      const edgeFade = clamp01(Math.min(edgeX, edgeZ) / 3)
      const floorFade = clamp01(height / 0.8)
      const topFade = clamp01((top - drifter.y) / 1.2)
      const dayGate = drifter.season === 'Summer' ? smoothstep(0.3, 0.45, frame.dayFactor) : 1
      const alpha = drifter.isInside
        ? 0
        : profile.opacity * drifter.level * edgeFade * floorFade * topFade * dayGate

      // A tumbling leaf turns edge-on, so its width breathes.
      const turn = profile.shape > 0 ? 0.45 + 0.55 * Math.abs(Math.sin(clock * 1.9 + drifter.phase)) : 1
      writer.writeDrifter(
        index, drifter.x, drifter.y, drifter.z,
        profile.width * drifter.size * turn, profile.height * drifter.size,
        drifter.rotation, profile.colors[drifter.colorIndex], alpha, profile.shape
      )

      const isGone = drifter.season !== frame.season && drifter.level <= 0
      if (hasLanded || isGone) spawnDrifter(drifter, frame, base, false)
    }
  }

  // ---- Lantern motes and wild fireflies -------------------------------------

  let scanX = 0
  let scanZ = 0
  let lanternLimit = 0

  // Distances to the lamps in reach, so the nearest ones get the motes.
  const lanternDistances = new Float32Array(64)
  let lanternCount = 0
  let lanternCutoff = Infinity

  const getLanternDistance = (lantern: LanternT) => Math.hypot(lantern.anchor.x - scanX, lantern.anchor.z - scanZ)

  const measureLantern = (lantern: LanternT) => {
    const distance = getLanternDistance(lantern)
    if (distance > LANTERN_REACH || lanternCount >= lanternDistances.length) return
    lanternDistances[lanternCount] = distance
    lanternCount += 1
  }

  const findSlot = (uid: string | number) => {
    for (let index = 0; index < lanternLimit; index += 1) {
      if (lanterns[index].uid === uid) return lanterns[index]
    }
    for (let index = 0; index < lanternLimit; index += 1) {
      if (lanterns[index].uid === null) return lanterns[index]
    }
    return null
  }

  const visitLantern = (lantern: LanternT) => {
    if (getLanternDistance(lantern) > lanternCutoff) return
    const slot = findSlot(lantern.uid)
    if (!slot) return
    if (slot.uid === null) {
      slot.uid = lantern.uid
      slot.level = 0
      slot.motes = random() < 0.5 ? 2 : MOTES_PER_LANTERN
    }
    slot.x = lantern.anchor.x
    slot.y = lantern.anchor.y
    slot.z = lantern.anchor.z
    slot.isSeen = true
    const colorKey = lantern.light.color ?? warmWhite
    if (slot.colorKey === colorKey) return
    slot.colorKey = colorKey
    slot.color.set(colorKey)
  }

  const scanLanterns = (frame: AmbientFrameT) => {
    scanX = frame.focusX
    scanZ = frame.focusZ
    for (let index = 0; index < MAX_LANTERNS; index += 1) lanterns[index].isSeen = false
    lanternCount = 0
    lanternDistances.fill(Infinity)
    options.forEachLantern(measureLantern)
    lanternDistances.sort()
    const farthest = lanternDistances[Math.max(0, lanternLimit - 1)]
    lanternCutoff = Math.min(LANTERN_REACH, farthest)
    options.forEachLantern(visitLantern)
  }

  const updateLanternMotes = (dt: number, night: number, isCalm: boolean) => {
    const fadeSeconds = isCalm ? 1.2 : 0.4
    let isAnyLit = false

    for (let index = 0; index < MAX_LANTERNS; index += 1) {
      const slot = lanterns[index]
      const isHeld = slot.uid !== null && index < lanternLimit
      const target = isHeld && slot.isSeen ? 1 : 0
      slot.level = approach(slot.level, target, dt / fadeSeconds)
      if (slot.level <= 0 && target === 0) slot.uid = null
      if (slot.level > 0) isAnyLit = true

      for (let mote = 0; mote < MOTES_PER_LANTERN; mote += 1) {
        const phase = index * 2.1 + (mote * TWO_PI) / MOTES_PER_LANTERN
        const travel = isCalm ? phase : phase + clock * (0.9 + mote * 0.23)
        const radius = 0.62 + 0.12 * Math.sin((isCalm ? phase : clock * 0.6 + phase) * 1.3)
        const x = slot.x + Math.cos(travel) * radius
        const y = slot.y + Math.sin(travel * 2 + phase) * radius * 0.45
        const z = slot.z + Math.sin(travel) * radius
        const alpha = mote < slot.motes ? slot.level * night * 0.8 : 0
        writer.writeMote(index * MOTES_PER_LANTERN + mote, x, y, z, 0.3, slot.color, alpha, 1)
      }
    }
    return isAnyLit
  }

  const placeFirefly = (firefly: FireflyT, frame: AmbientFrameT) => {
    const x = frame.focusX + (random() * 2 - 1) * HALF_SPAN
    const z = frame.focusZ + (random() * 2 - 1) * HALF_SPAN
    const isPondBank = (options.getWaterLevel(x, z) ?? 0) > 0
    const isOutdoorSpot = options.getShoreDistance(x, z) > -2 && (options.isDryLand(x, z) || isPondBank)
    if (!isOutdoorSpot) return
    const y = getFloor(x, z) + 0.3 + random() * 1.2
    if (options.isIndoors(x, y, z)) return
    firefly.x = x
    firefly.y = y
    firefly.z = z
    firefly.phase = random() * TWO_PI
    firefly.rate = 0.35 + random() * 0.2
    firefly.colorIndex = Math.floor(random() * FIREFLY_COLORS.length)
    firefly.isPlaced = true
  }

  const updateFireflies = (
    dt: number, frame: AmbientFrameT, start: number, budget: number, night: number, isCalm: boolean
  ) => {
    let isAnyLit = false
    for (let index = start; index < budget; index += 1) {
      const firefly = fireflies[index]
      if (!firefly.isPlaced) placeFirefly(firefly, frame)

      const reach = Math.max(Math.abs(firefly.x - frame.focusX), Math.abs(firefly.z - frame.focusZ))
      const isNear = firefly.isPlaced && reach < HALF_SPAN + 2
      firefly.level = approach(firefly.level, isNear && night > 0 ? 1 : 0, dt * (isCalm ? 0.35 : 0.8))
      if (!isNear && firefly.level <= 0) firefly.isPlaced = false

      if (!isCalm) {
        firefly.x += Math.sin(clock * 0.43 + firefly.phase * 3) * 0.22 * dt
        firefly.z += Math.cos(clock * 0.37 + firefly.phase * 2) * 0.22 * dt
        firefly.y += Math.sin(clock * 0.61 + firefly.phase) * 0.09 * dt
      }

      const wave = 0.5 + 0.5 * Math.sin(clock * firefly.rate * TWO_PI * (isCalm ? 0.4 : 1) + firefly.phase)
      const pulse = isCalm ? 0.55 + 0.15 * wave : 0.15 + 0.85 * wave * wave
      const alpha = firefly.level * night * pulse
      if (alpha > 0) isAnyLit = true
      writer.writeMote(
        index, firefly.x, firefly.y, firefly.z, 0.55, FIREFLY_COLORS[firefly.colorIndex], alpha, 1.05
      )
    }
    return isAnyLit
  }

  // ---- Rain ripples ---------------------------------------------------------

  const spawnRipple = (ripple: RippleT, frame: AmbientFrameT, isStorm: boolean) => {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const angle = random() * TWO_PI
      const distance = Math.sqrt(random()) * RIPPLE_REACH
      const x = frame.focusX + Math.cos(angle) * distance
      const z = frame.focusZ + Math.sin(angle) * distance
      const level = options.getWaterLevel(x, z)
      if (level === null) continue
      ripple.x = x
      ripple.y = level + 0.015
      ripple.z = z
      ripple.age = 0
      ripple.lifetime = isStorm ? 0.35 + random() * 0.15 : 0.45 + random() * 0.2
      ripple.peak = 0.38 + random() * 0.1
      ripple.isAlive = true
      return
    }
  }

  const updateRipples = (dt: number, frame: AmbientFrameT, budget: number, isCalm: boolean) => {
    const isStorm = frame.weather === 'storm'
    const isRaining = isStorm || frame.weather === 'rain'
    const rate = budget * 1.1 * (isStorm ? 1.8 : 1) * (isCalm ? 0.5 : 1)
    rippleDebt = isRaining ? Math.min(rippleDebt + rate * dt, 4) : 0

    // Foam and sky are screen colors. The pool material wants linear ones.
    rippleColor.copy(waterUniforms.reflectionLow.value).lerp(RIPPLE_WHITE, 0.4).convertSRGBToLinear()

    let isAnyAlive = false
    for (let index = 0; index < ripples.length; index += 1) {
      const ripple = ripples[index]
      if (!ripple.isAlive && rippleDebt >= 1 && index < budget) {
        rippleDebt -= 1
        spawnRipple(ripple, frame, isStorm)
      }
      if (ripple.isAlive) ripple.age += dt
      if (ripple.age >= ripple.lifetime) ripple.isAlive = false

      const life = clamp01(ripple.age / ripple.lifetime)
      const eased = 1 - (1 - life) * (1 - life)
      const radius = 0.05 + (ripple.peak - 0.05) * eased
      // The ring shader draws at 0.66 to 0.86 of the half width.
      const scale = (radius * 2) / (0.66 + 0.2 * life)
      const fade = (1 - life) * (1 - life)
      const alpha = ripple.isAlive && index < budget ? fade * (isCalm ? 0.45 : 0.75) : 0
      if (alpha > 0) isAnyAlive = true
      writer.writeRing(index, ripple.x, ripple.y, ripple.z, scale, rippleColor, alpha, life)
    }
    return isAnyAlive
  }

  // ---- Frame ----------------------------------------------------------------

  const update = (deltaSeconds: number, frame: AmbientFrameT) => {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.05)
    if (dt <= 0) return
    clock += dt

    const budget = BUDGETS[options.vfx.getQualityTier()]
    const isCalm = options.vfx.getIsReduceMotion()
    const driftBudget = isCalm ? 0 : budget.drifters
    updateDrifters(dt, frame, driftBudget)

    const night = (1 - smoothstep(0.12, 0.35, frame.dayFactor)) * (1 - smoothstep(0.02, 0.3, frame.rain))
    // Lanterns take up to 60% of the motes, and fireflies the rest.
    lanternLimit = Math.min(MAX_LANTERNS, Math.floor((budget.motes * 0.6) / MOTES_PER_LANTERN))
    const firstFirefly = lanternLimit * MOTES_PER_LANTERN

    rescanTimer -= dt
    if (rescanTimer <= 0) {
      rescanTimer = RESCAN_SECONDS
      scanLanterns(frame)
    }
    const hasLanternMotes = updateLanternMotes(dt, night, isCalm)
    const hasFireflies = updateFireflies(dt, frame, firstFirefly, budget.motes, night, isCalm)
    const hasRipples = updateRipples(dt, frame, budget.ripples, isCalm)

    writer.setCounts(
      driftBudget,
      (hasLanternMotes && night > 0) || hasFireflies ? budget.motes : 0,
      hasRipples ? budget.ripples : 0
    )
  }

  return { update }
}
