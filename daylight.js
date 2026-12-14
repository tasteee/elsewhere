import * as T from 'three/webgpu'
import {nightLevel} from './lighting/display.js'

// A simple day-to-night dial. Phase 5 replaces this with a real
// sky and time of day. It exists now so lamps have a dark room
// to light up.

const storageKey = 'elsewhere-night'
const nightSky = new T.Color('#0f1b33')
const nightFog = new T.Color('#101c35')
const nightGround = new T.Color('#4a5f8f')
const scratchColor = new T.Color()

const readNight = () => {
  try {
    const saved = Number(localStorage.getItem(storageKey))
    const isValid = saved >= 0 && saved <= 1
    return isValid ? saved : 0
  } catch {
    return 0
  }
}

export const createDaylight = world => {
  const daySky = world.scene.background.clone()
  const skyNow = new T.Color()
  const dayFog = world.scene.fog.color.clone()
  const daySunIntensity = world.sun.intensity
  const dayHemiIntensity = world.hemi.intensity
  const dayHemiGround = world.hemi.groundColor.clone()
  let night = readNight()

  const apply = () => {
    const sunShare = 1-night*.92
    const hemiShare = 1-night*.78
    world.sun.intensity = daySunIntensity*sunShare
    world.hemi.intensity = dayHemiIntensity*hemiShare
    world.hemi.groundColor.copy(dayHemiGround).lerp(nightGround,night)
    skyNow.copy(daySky).lerp(nightSky,night)
    const hasBackground = world.scene.background !== null
    if (hasBackground) world.scene.background.copy(skyNow)
    world.scene.fog.color.copy(dayFog).lerp(nightFog,night)
    nightLevel.value = night
  }

  const setNight = value => {
    night = T.MathUtils.clamp(value,0,1)
    apply()
    try {
      localStorage.setItem(storageKey,String(night))
    } catch {
      // Storage is optional for this dial.
    }
  }

  const getNight = () => night
  const getSky = () => skyNow
  apply()
  scratchColor.set(0)
  return {setNight,getNight,getSky}
}
