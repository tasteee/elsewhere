import * as T from 'three/webgpu'
import {createPost} from './lighting/post.js'
import {moods} from './lighting/moods.js'

// Screen effects for the game, on the High tier only: soft screen
// occlusion, glow from very bright surfaces, and a grade with a
// vignette. Lower tiers skip this and draw the scene directly.
// The sky color is laid behind the scene after tone mapping, so
// scene.background must be null while this runs.

const dayGrade = moods.daylight.grade

const shaftColor = new T.Color()
const moodShadowTint = new T.Color()
const moodHighlightTint = new T.Color()

// Shafts show with a lowish sun: strongest near golden hour.
const getShaftStrength = sunShare => {
  const isUp = sunShare > .02
  if (!isUp) return 0
  const lowness = 1-Math.min(1,Math.max(0,(sunShare-.05)/.6))
  return .05+lowness*.2
}

const buildLook = (night,sky,sunShare,sunDirection,sunColor,photo,moodAura) => {
  const auraStrength = moodAura?.strength ?? 0
  moodShadowTint.set(dayGrade.shadowTint)
  moodHighlightTint.set(dayGrade.highlightTint)
  if (auraStrength > 0.001 && moodAura?.color) {
    moodShadowTint.lerp(moodAura.color,auraStrength*.38)
    moodHighlightTint.lerp(moodAura.color,auraStrength*.28)
  }
  return {
    toneMapping:'aces',
    exposure:photo?.exposure ?? 1,
    focus:photo?.focus ?? 0,
    background:'#'+sky.getHexString(),
    screenOcclusion:.42,
    bloom:{strength:.08+night*.16,radius:.38,threshold:.9},
    tiltShift:.32,
    shafts:{direction:sunDirection,color:shaftColor.copy(sunColor),strength:getShaftStrength(sunShare)},
    grade:{
      shadowTint:'#'+moodShadowTint.getHexString(),
      highlightTint:'#'+moodHighlightTint.getHexString(),
      saturation:1+.04*(1-night),
      contrast:1,
      vignette:.14+night*.22
    }
  }
}

const gameLayers = {
  screenOcclusion:true,
  edges:true,
  glow:true,
  grade:true,
  shafts:true,
  tiltShift:true
}

export const createGamePost = (renderer,scene,camera,settings,daylight) => {
  const post = createPost(renderer,scene,camera,settings)
  let lastKey = ''
  let photo = null

  const refresh = () => {
    const night = daylight.getNight()
    const sunShare = daylight.getSunHeightShare()
    const moodAura = daylight.getMoodAura?.() ?? null
    const auraKey = moodAura ? moodAura.color.getHexString()+':'+moodAura.strength.toFixed(2) : ''
    const key = [night,sunShare,daylight.getTime(),daylight.getSky().getHexString(),auraKey,photo?.exposure,photo?.focus].join('/')
    if (key === lastKey) return
    lastKey = key
    post.apply(buildLook(night,daylight.getSky(),sunShare,daylight.getCurrentSunDirection(),daylight.getSunColor(),photo,moodAura),gameLayers)
  }

  const render = () => {
    refresh()
    post.render()
  }

  scene.background = null
  refresh()
  return {render,resize:post.resize,setPhoto:value => { photo = value }}
}
