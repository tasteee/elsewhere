import * as T from 'three/webgpu'
import { uniform } from 'three/tsl'

// One set of water colors for the ocean, ponds and stream,
// derived from the atmosphere whenever it changes. Water is
// drawn as exact screen colors (see lighting/display.js), so
// every color here is a screen color: its numbers are sRGB.

type TintT = { color: T.Color; amount: number }

export type WaterPaletteT = {
  oceanShallow: T.Color
  oceanDeep: T.Color
  pondShallow: T.Color
  pondDeep: T.Color
  /** What a grazing view mirrors, matching the sky dome. */
  reflectionLow: T.Color
  reflectionHigh: T.Color
  /** Multiplies foam and ripple lines. */
  foam: T.Color
  /** Multiplies sun and moon sparkle. */
  glint: T.Color
}

export type WaterInputT = {
  /** Sun height as a share of its noon height, -1 to 1. */
  sunShare: number
  /** The atmosphere's finished colors. */
  sky: T.Color
  horizon: T.Color
  light: T.Color
  mood: { sky: TintT; light: TintT }
  moodStrength: number
  cloud: number
  exposure: number
  /** Scene light per channel compared with noon. */
  ambient: T.Color
}

// The sunny Natural look. Everything else is derived from it.
const base = {
  oceanShallow: new T.Color().setRGB(0.42, 0.84, 0.79),
  oceanDeep: new T.Color().setRGB(0.11, 0.48, 0.69),
  pondShallow: new T.Color().setRGB(0.31, 0.78, 0.7),
  pondDeep: new T.Color().setRGB(0.1, 0.47, 0.57)
}
const bodyKeys = ['oceanShallow', 'oceanDeep', 'pondShallow', 'pondDeep'] as const

export const waterUniforms = {
  oceanShallow: uniform(base.oceanShallow.clone()),
  oceanDeep: uniform(base.oceanDeep.clone()),
  pondShallow: uniform(base.pondShallow.clone()),
  pondDeep: uniform(base.pondDeep.clone()),
  reflectionLow: uniform(new T.Color()),
  reflectionHigh: uniform(new T.Color()),
  foam: uniform(new T.Color(1, 1, 1)),
  glint: uniform(new T.Color(1, 1, 1)),
  /** Sky share looking straight down, and at a grazing view. */
  reflectFloor: uniform(0.04),
  reflectPeak: uniform(0.55)
}

const noonLight = new T.Color('#fff4db').convertLinearToSRGB()
const lightTint = new T.Color()
const skyTint = new T.Color()
const hueTarget = new T.Color()
const slate = new T.Color().setRGB(0.44, 0.52, 0.58)

const getLuma = (color: T.Color) => color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722

const clampColor = (color: T.Color) => {
  color.r = Math.min(color.r, 1)
  color.g = Math.min(color.g, 1)
  color.b = Math.min(color.b, 1)
  return color
}

// Moves a color toward another hue but keeps its brightness, so
// deep water stays darker than the shallows in every mood.
const shiftHue = (color: T.Color, toward: T.Color, share: number) => {
  if (share <= 0) return color
  const scale = getLuma(color) / Math.max(getLuma(toward), 0.001)
  hueTarget.copy(toward).multiplyScalar(scale)
  return clampColor(color.lerp(hueTarget, Math.min(share, 1)))
}

// Teal mixed with orange turns to mud, so deep water takes less
// of a warm tint and keeps some of its own color under it.
const getDepthShare = (toward: T.Color) => 1 - T.MathUtils.clamp(toward.r - toward.b, 0, 1) * 0.8

const desaturate = (color: T.Color, share: number) => {
  const luma = getLuma(color)
  return color.lerp(hueTarget.setRGB(luma, luma, luma), share)
}

export const updateWaterPalette = (input: WaterInputT) => {
  const { sunShare, mood, moodStrength, cloud, exposure } = input
  const dayFactor = T.MathUtils.smoothstep(sunShare, -0.15, 0.6)
  const twilight = 1 - T.MathUtils.smoothstep(Math.abs(sunShare), 0.05, 0.5)
  const skyPull = mood.sky.amount * moodStrength
  const lightPull = mood.light.amount * moodStrength
  const overcast = Math.min(1, cloud / 0.6)
  const dullShare = overcast * (0.25 + cloud * 0.25)
  const exposureGain = 1 + (exposure - 1) * 0.5
  const bodyLevel = T.MathUtils.lerp(0.2, 1, dayFactor) * (1 - cloud * 0.18) * exposureGain

  skyTint.copy(mood.sky.color).convertLinearToSRGB()
  lightTint.copy(input.light).convertLinearToSRGB()

  for (const key of bodyKeys) {
    const color = waterUniforms[key].value.copy(base[key])
    const isShallow = key === 'oceanShallow' || key === 'pondShallow'
    const skyShare = isShallow ? 1.1 : 0.7 * getDepthShare(skyTint)
    const lightShare = isShallow ? 0.5 : 0.2 * getDepthShare(lightTint)
    const duskShare = isShallow ? 0.3 : 0.05 * getDepthShare(lightTint)
    shiftHue(color, skyTint, skyPull * skyShare)
    shiftHue(color, lightTint, lightPull * lightShare + twilight * duskShare)
    shiftHue(color, slate, overcast * cloud * 0.3)
    desaturate(color, Math.max(dullShare, (1 - dayFactor) * 0.55))
    clampColor(color.multiplyScalar(bodyLevel))
  }

  // The dome shows these numbers as screen colors, so copy them as is.
  waterUniforms.reflectionLow.value.copy(input.horizon)
  waterUniforms.reflectionHigh.value.copy(input.sky)
  shiftHue(waterUniforms.reflectionLow.value, lightTint, lightPull * 0.25)
  waterUniforms.reflectFloor.value = T.MathUtils.lerp(0.22, 0.04, dayFactor)
  waterUniforms.reflectPeak.value = T.MathUtils.lerp(0.72, 0.55, dayFactor)

  // White at a clear noon, warm at sunset, dim at night.
  const brightness = T.MathUtils.clamp(getLuma(input.ambient), 0, 1) * exposureGain
  lightTint.r /= noonLight.r
  lightTint.g /= noonLight.g
  lightTint.b /= noonLight.b
  waterUniforms.foam.value.copy(lightTint).multiplyScalar(Math.max(brightness, 0.16))
  waterUniforms.glint.value.copy(lightTint).multiplyScalar(Math.max(brightness, 0.4))
}
