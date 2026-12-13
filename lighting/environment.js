import * as T from 'three/webgpu'
import {uniform,color,positionLocal,normalize,mix,smoothstep,select,float} from 'three/tsl'

// A soft gradient world (ceiling, horizon, floor tones) turned
// into reflections and ambient light for PBR materials.
// Rebuilt only when the mood changes.

const buildGradientNode = colors => {
  const direction = normalize(positionLocal)
  const height = direction.y
  const upperShare = smoothstep(float(0),float(.8),height)
  const lowerShare = smoothstep(float(0),float(-.6),height)
  const upper = mix(colors.horizon,colors.top,upperShare)
  const lower = mix(colors.horizon,colors.bottom,lowerShare)
  const isAbove = height.greaterThan(0)
  return select(isAbove,upper,lower)
}

// Needs a renderer that has finished init().
export const createEnvironment = renderer => {
  const generator = new T.PMREMGenerator(renderer)
  const stage = new T.Scene()

  const colors = {
    top:uniform(color()),
    horizon:uniform(color()),
    bottom:uniform(color())
  }

  const material = new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false})
  material.colorNode = buildGradientNode(colors)
  const dome = new T.Mesh(new T.SphereGeometry(10,32,16),material)
  stage.add(dome)
  const targets = []

  const build = moodColors => {
    colors.top.value.set(moodColors.top)
    colors.horizon.value.set(moodColors.horizon)
    colors.bottom.value.set(moodColors.bottom)
    const target = generator.fromScene(stage,.04)
    targets.push(target)
    return target.texture
  }

  return {build}
}
