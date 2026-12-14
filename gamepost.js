import {createPost} from './lighting/post.js'
import {moods} from './lighting/moods.js'

// Screen effects for the game, on the High tier only: soft screen
// occlusion, glow from very bright surfaces, and a grade with a
// vignette. Lower tiers skip this and draw the scene directly.
// The sky color is laid behind the scene after tone mapping, so
// scene.background must be null while this runs.

const dayGrade = moods.daylight.grade

const buildLook = (night,sky) => ({
  toneMapping:'aces',
  exposure:1,
  background:'#'+sky.getHexString(),
  screenOcclusion:.55,
  bloom:{strength:.1+night*.22,radius:.5,threshold:1},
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
  grade:true
}

export const createGamePost = (renderer,scene,camera,settings,daylight) => {
  const post = createPost(renderer,scene,camera,settings)
  let lastNight = -1

  const refresh = () => {
    const night = daylight.getNight()
    if (night === lastNight) return
    lastNight = night
    post.apply(buildLook(night,daylight.getSky()),gameLayers)
  }

  const render = () => {
    refresh()
    post.render()
  }

  scene.background = null
  refresh()
  return {render,resize:post.resize}
}
