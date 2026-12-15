import * as T from 'three/webgpu'
import {mat3,vec3,float,sqrt,max,clamp,uniform,sRGBTransferEOTF} from 'three/tsl'

// WebGPURenderer tone maps the whole frame at the end. Per-material
// toneMapped:false is ignored. Some game surfaces (water, ponds)
// were authored as exact screen colors. This turns a screen color
// into the scene value that comes out as that same screen color
// after ACES filmic tone mapping at exposure 1, so those surfaces
// look the way they were drawn.

const inputRows = [
  .59719,.35458,.04823,
  .07600,.90834,.01566,
  .02840,.13383,.83777
]

const outputRows = [
  1.60475,-.53108,-.07367,
  -.10208,1.10813,-.00605,
  -.00327,-.07276,1.07602
]

// Matrix3.set takes rows; elements come back by columns.
// The shader matrices here are listed by rows, like the
// tone mapping chunk they undo.
const invertRows = rows => {
  const matrix = new T.Matrix3().set(...rows)
  matrix.invert()
  const e = matrix.elements
  const asRows = [e[0],e[3],e[6],e[1],e[4],e[7],e[2],e[5],e[8]]
  return mat3(...asRows)
}

const inverseInput = invertRows(inputRows)
const inverseOutput = invertRows(outputRows)

// Undo (v(v+.0245786)-9.0537e-5)/(v(.983729v+.432951)+.238081).
const invertFit = target => {
  const y = clamp(target,0,.9999)
  const a = float(1).sub(y.mul(.983729))
  const b = y.mul(-.432951).add(.0245786)
  const c = y.mul(-.238081).sub(9.0537e-5)
  const discriminant = max(b.mul(b).sub(a.mul(c).mul(4)),0)
  const root = sqrt(discriminant)
  return root.sub(b).div(a.mul(2))
}

export const toSceneColor = displayColor => {
  const linearTarget = sRGBTransferEOTF(displayColor)
  const beforeOutput = inverseOutput.mul(linearTarget)
  const beforeFit = invertFit(beforeOutput)
  const beforeInput = inverseInput.mul(beforeFit)
  const unscaled = beforeInput.mul(.6)
  return max(unscaled,vec3(0))
}

// Low sun and moon make the water sparkle stronger.
export const glintBoost = uniform(0)

// How bright the scene's light is, per color channel, compared
// with noon (1,1,1). Unlit surfaces (distant tree cards, grass
// blades) multiply by this so they darken with the time of day.
export const skyLight = uniform(new T.Color(1,1,1))

// 0..1. Window glass glows when it is dark and a lamp is on in
// a house. Set by lights.js.
export const windowGlow = uniform(0)

// Outdoor lamps that pool their light on nearby water. The count
// is fixed so shaders never recompile. Set by lights.js.
// place: xyz is the lamp, w is how far it reaches.
// color: screen color, already scaled by strength (black when free).
export const waterLamps = Array.from({length:6},() => ({
  place:uniform(new T.Vector4(0,0,0,1)),
  color:uniform(new T.Color(0,0,0))
}))

// Where the sun (or moon) glitters on water. Set by atmosphere.js.
export const glitterDirection = uniform(new T.Vector3(0,1,0))
export const glitterStrength = uniform(0)
