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

// Shafts show with a lowish sun: strongest near golden hour.
const getShaftStrength = sunShare => {
  const isUp = sunShare > .02
  if (!isUp) return 0
  const lowness = 1-Math.min(1,Math.max(0,(sunShare-.05)/.6))
  return .05+lowness*.2
}

const buildLook = (night,sky,sunShare,sunDirection,sunColor) => ({
  toneMapping:'aces',
  exposure:1,
  background:'#'+sky.getHexString(),
  screenOcclusion:.55,
  bloom:{strength:.1+night*.22,radius:.5,threshold:1},
  tiltShift:.55,
  shafts:{direction:sunDirection,color:shaftColor.copy(sunColor),strength:getShaftStrength(sunShare)},
  grade:{
    shadowTint:dayGrade.shadowTint,
    highlightTint:dayGrade.highlightTint,
    saturation:1+.04*(1-night),
    contrast:1,
    vignette:.14+night*.22
  }
})

const gameLayers = {
  screenOcclusion:true,
  edges:false,
  glow:true,
  grade:true,
  shafts:true,
  tiltShift:true
}

export const createGamePost = (renderer,scene,camera,settings,daylight) => {
  const post = createPost(renderer,scene,camera,settings)
  let lastKey = ''

  const refresh = () => {
    const night = daylight.getNight()
    const sunShare = daylight.getSunHeightShare()
    const key = night+'/'+sunShare+'/'+daylight.getTime()
    if (key === lastKey) return
    lastKey = key
    post.apply(buildLook(night,daylight.getSky(),sunShare,daylight.getCurrentSunDirection(),daylight.getSunColor()),gameLayers)
  }

  const render = () => {
    refresh()
    post.render()
  }

  scene.background = null
  refresh()
  return {render,resize:post.resize}
}
