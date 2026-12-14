import * as T from 'three/webgpu'

// Pulls model colors toward one calm palette, so models from
// many sources sit together. Works in sRGB, where lightness
// matches what the eye sees.
export const paletteSettings = {
  maxSaturation:.6,
  saturationScale:.9,
  minLightness:.07,
  maxLightness:.86,
  warmth:.05
}

const warmWhite = new T.Color('#ffe3c4')
const hsl = {h:0,s:0,l:0}

export const harmonizeColor = (source,target) => {
  source.getHSL(hsl,T.SRGBColorSpace)
  const scaledSaturation = hsl.s*paletteSettings.saturationScale
  const saturation = Math.min(scaledSaturation,paletteSettings.maxSaturation)

  const lightness = T.MathUtils.lerp(
    paletteSettings.minLightness,
    paletteSettings.maxLightness,
    hsl.l
  )

  target.setHSL(hsl.h,saturation,lightness,T.SRGBColorSpace)
  target.lerp(warmWhite,paletteSettings.warmth)
  return target
}
