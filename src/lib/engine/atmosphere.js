import {weatherUniforms} from './weather.js'
import * as T from 'three/webgpu'
import {
  uniform,vec3,vec4,float,dot,normalize,positionLocal,smoothstep,mix,pow,max,
  floor,fract,sin,step,clamp,fog,length,rangeFogFactor,exponentialHeightFogFactor,
  positionWorld,cameraPosition
} from 'three/tsl'
import {toSceneColor} from './lighting/display.js'
import {glintBoost,skyLight,glitterDirection,glitterStrength} from './lighting/display.js'
import {updateWaterPalette} from './waterPalette'
import {defaultDayDurationSeconds,migrateDayDuration} from './timeFlow'
import {readMoods,moodExamples} from './mood-library.js'
import {skyMoods,createMoodState,blendMoods} from './atmosphere-moods.js'

// Time of day and the sky.
//
// The sun's height sets everything: sky, fog, light color. Key
// colors are listed by sun height, and the game blends between
// the two nearest. Noon matches the look the island always had.
//
// One directional light does both jobs. By day it is the sun;
// once the sun is below the horizon it becomes the moon, at the
// opposite side of the sky. Both are dark at the handoff, so
// the swap is invisible.

const storageKey = 'elsewhere-atmosphere-v1'
const legacyTimeKey = 'elsewhere-time'
const moodFadeSeconds = .35
const noonHeight = .78
const noonAzimuth = Math.atan2(32,-79)
const lightDistance = 120

const keyframes = [
  {height:-.5,sky:'#0a1230',horizon:'#18244d',fog:'#101c35',light:'#8aa3e0',hemiSky:'#2d3d6e',hemiGround:'#1b2644',hemi:.5},
  {height:-.08,sky:'#27346a',horizon:'#7a5a8a',fog:'#4a4a78',light:'#ff9a5c',hemiSky:'#7f87b8',hemiGround:'#3d3f63',hemi:.75},
  {height:.08,sky:'#5d8fd0',horizon:'#ffb27a',fog:'#d8b894',light:'#ffc88f',hemiSky:'#ffdcb8',hemiGround:'#8f7f72',hemi:1.2},
  {height:.3,sky:'#7ec6e6',horizon:'#cfe6d8',fog:'#c4e0d6',light:'#fff0d4',hemiSky:'#fff3e2',hemiGround:'#9cb5ba',hemi:1.5},
  {height:1,sky:'#86cfe6',horizon:'#a8dfe1',fog:'#a8dfe1',light:'#fff4db',hemiSky:'#fff9eb',hemiGround:'#9cb5ba',hemi:1.6}
]

const colorKeys = ['sky','horizon','fog','light','hemiSky','hemiGround']
const sunPower = 2.3
const moonPower = .54

// Light at noon, used as the reference for skyLight.
const noonFrame = keyframes[keyframes.length-1]
const noonLight = new T.Color(noonFrame.hemiSky).multiplyScalar(noonFrame.hemi)
  .add(new T.Color(noonFrame.light).multiplyScalar(sunPower*.55))
const lightFloor = .05
const scratchLight = new T.Color()
const scratchKey = new T.Color()
const overcastFog = new T.Color('#9aaabc')
// Radius from the island center where the sea starts and finishes
// dissolving. The ocean plane ends at 900, well past this.
const edgeHazeStart = 200
const edgeHazeEnd = 620

const defaultSaved = {hours:12,mood:'natural',moodStrength:1,lightStrength:1,secondsPerDay:defaultDayDurationSeconds}

const readSaved = knownMoods => {
  const saved = {...defaultSaved}
  try {
    const text = localStorage.getItem(storageKey)
    const legacy = Number(localStorage.getItem(legacyTimeKey))
    const hasLegacy = localStorage.getItem(legacyTimeKey) !== null && legacy >= 0 && legacy < 24
    if (hasLegacy) saved.hours = legacy
    if (!text) return saved
    const parsed = JSON.parse(text)
    const isHoursValid = parsed.hours >= 0 && parsed.hours < 24
    if (isHoursValid) saved.hours = parsed.hours
    const isMoodKnown = Object.hasOwn(knownMoods,parsed.mood)
    if (isMoodKnown) saved.mood = parsed.mood
    if (parsed.moodStrength >= 0 && parsed.moodStrength <= 1) saved.moodStrength = parsed.moodStrength
    if (parsed.lightStrength >= .4 && parsed.lightStrength <= 1.6) saved.lightStrength = parsed.lightStrength
    saved.secondsPerDay = migrateDayDuration(parsed.secondsPerDay)
    return saved
  } catch {
    return saved
  }
}

const getSunHeight = hours => {
  const angle = (hours-6)/24*Math.PI*2
  return Math.sin(angle)*noonHeight
}

const getSunDirection = (hours,target) => {
  const angle = (hours-6)/24*Math.PI*2
  const sunY = Math.sin(angle)*noonHeight
  const flat = Math.sqrt(1-sunY*sunY)
  const azimuth = noonAzimuth-Math.cos(angle)*Math.PI*.5
  return target.set(Math.cos(azimuth)*flat,sunY,Math.sin(azimuth)*flat)
}

const blendKeyframes = (height,output) => {
  const first = keyframes[0]
  const last = keyframes[keyframes.length-1]
  const isBelow = height <= first.height
  const isAbove = height >= last.height
  const lowerIndex = keyframes.findIndex((frame,index) => keyframes[index+1] && height < keyframes[index+1].height)
  const lower = isBelow ? first : isAbove ? last : keyframes[lowerIndex]
  const upper = isBelow ? first : isAbove ? last : keyframes[lowerIndex+1]
  const span = upper.height-lower.height
  const share = span === 0 ? 0 : (height-lower.height)/span
  const smooth = share*share*(3-2*share)

  for (const key of colorKeys) output[key].set(lower[key]).lerp(scratchKey.set(upper[key]),smooth)
  output.hemi = lower.hemi+(upper.hemi-lower.hemi)*smooth
}

const createState = () => {
  const state = {hemi:1}
  for (const key of colorKeys) state[key] = new T.Color()
  return state
}

// ---- sky dome -------------------------------------------------------

// The dome draws after nothing and behind everything. At and below
// the horizon it is exactly the fog color, so fully fogged land and
// sea have no edge against it. getFogColor is the fog's own formula.
const createDome = getFogColor => {
  const uniforms = {
    hazeTop:uniform(.28),
    cloudTime:uniform(0),
    sky:uniform(new T.Color()),
    horizon:uniform(new T.Color()),
    sunDirection:uniform(new T.Vector3(0,1,0)),
    sunColor:uniform(new T.Color()),
    night:uniform(0)
  }

  const direction = normalize(positionLocal)
  const height = direction.y
  const upShare = pow(max(height,float(0)),float(.5))
  const base = mix(uniforms.horizon,uniforms.sky,upShare)

  const towardSun = dot(direction,uniforms.sunDirection)
  const sunDisk = smoothstep(float(.9993),float(.9997),towardSun)
  const sunHalo = pow(max(towardSun,float(0)),float(48)).mul(.55)
  const horizonGlow = pow(max(towardSun,float(0)),float(6)).mul(float(1).sub(upShare)).mul(.5)
  const sunLight = uniforms.sunColor.mul(sunDisk.mul(2).add(sunHalo).add(horizonGlow))

  const towardMoon = dot(direction,uniforms.sunDirection.negate())
  const moonDisk = smoothstep(float(.9994),float(.9997),towardMoon)
  const moonLight = vec3(.82,.88,1).mul(moonDisk.mul(uniforms.night).mul(1.4))

  const cell = floor(direction.mul(70))
  const seed = fract(sin(dot(cell,vec3(12.9898,78.233,45.164))).mul(43758.5453))
  const isStar = step(float(.9965),seed)
  const starLight = vec3(1,1,1).mul(isStar).mul(uniforms.night).mul(smoothstep(float(.05),float(.3),height)).mul(.9)

  const cloudUv = direction.xz.div(max(height,.15)).add(weatherUniforms.wind.mul(uniforms.cloudTime))
  const waves = sin(cloudUv.x.mul(3)).mul(sin(cloudUv.y.mul(2.5))).add(sin(cloudUv.x.add(cloudUv.y).mul(5)).mul(.25))
  const cloudMask = smoothstep(.19,.87,waves).mul(smoothstep(.015,.3,height))
  const cover = cloudMask.mul(weatherUniforms.cloud.mul(.72).add(.19))
  const cloudShade = mix(vec3(.88,.9,.92),vec3(.13,.17,.24),uniforms.night)
  const screenColor = mix(base,cloudShade,cover).add(sunLight.mul(float(1).sub(cover))).add(moonLight).add(starLight.mul(float(1).sub(cover)))
  const material = new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false})
  const skyColor = toSceneColor(clamp(screenColor,float(0),float(1)))
  // The sun and moon stay crisp inside the haze band.
  const discs = clamp(sunDisk.add(moonDisk.mul(uniforms.night)),0,1).mul(step(float(0),height))
  const clearShare = max(smoothstep(float(0),uniforms.hazeTop,height),discs)
  material.colorNode = vec4(mix(getFogColor(direction),skyColor,clearShare),1)
  const mesh = new T.Mesh(new T.SphereGeometry(900,32,16),material)
  mesh.renderOrder = -10
  mesh.frustumCulled = false
  return {mesh,uniforms}
}

// ---- atmosphere ------------------------------------------------------

export const createAtmosphere = (world,baselineHours) => {
  const state = createState()
  const direction = new T.Vector3()
  const isBaseline = baselineHours !== undefined
  const custom = isBaseline ? [] : readMoods()
  const savedMoods = Object.fromEntries(custom.map(item => ['custom:'+item.name,item.mood]))
  const knownMoods = {...skyMoods,...moodExamples,...savedMoods}
  const saved = isBaseline ? {...defaultSaved,hours:baselineHours} : readSaved(knownMoods)
  const mood = createMoodState()
  let hours = saved.hours
  let previewHours = null
  let weather = {cloud:0,flash:0}
  let isCycling = false
  let night = 0
  let secondsPerDay = saved.secondsPerDay
  let moodStrength = saved.moodStrength
  let lightStrength = saved.lightStrength
  let fromMood = knownMoods[saved.mood]
  let toMood = knownMoods[saved.mood]
  let moodShare = 1
  let moodId = saved.mood
  // Intensity and exposure ease along with the colors on a mood change.
  let fromStrength = moodStrength
  let fromLight = lightStrength
  const whiteTint = new T.Color(1,1,1)
  const moodAuraColor = new T.Color(1,1,1)
  let moodAuraStrength = 0
  let vfxListener = null
  const vfxAtmosphere = {
    dayFactor:1,
    lightTint:state.light,
    skyTint:state.sky,
    ambientColor:skyLight.value,
    exposure:1,
    fogColor:state.fog,
    fogNear:55,
    fogFar:125,
    fogMistAmount:.5,
    fogFarClear:0,
    moodTint:moodAuraColor,
    moodStrength:0
  }

  // Fog: the old distance fog, plus a low ground mist, plus a
  // warm tint when you look toward a low sun.
  const fogUniforms = {
    color:uniform(new T.Color()),
    sunColor:uniform(new T.Color()),
    sunDirection:uniform(new T.Vector3(0,1,0)),
    sunShare:uniform(0),
    mistAmount:uniform(.5),
    // 0 near the player, 1 once the camera has pulled well back.
    farClear:uniform(0),
    near:uniform(55),
    far:uniform(125)
  }
  const getFogColor = viewDirection => {
    const towardSun = max(dot(viewDirection,fogUniforms.sunDirection),float(0))
    const sunGlow = pow(towardSun,float(4)).mul(fogUniforms.sunShare)
    return mix(fogUniforms.color,fogUniforms.sunColor,sunGlow)
  }
  const fogTinted = getFogColor(normalize(positionWorld.sub(cameraPosition)))
  const dome = createDome(getFogColor)
  world.scene.add(dome.mesh)
  const fogDistance = rangeFogFactor(fogUniforms.near,fogUniforms.far)
  const fogMist = exponentialHeightFogFactor(float(.004),float(3)).mul(fogUniforms.mistAmount)
  // Both are sized for the near camera and would paint the island from far off.
  const nearFog = max(fogDistance,fogMist).mul(fogUniforms.farClear.oneMinus())
  // Measured from the island, so it holds at every camera zoom and
  // hides the far edge of the sea without touching the land.
  const edgeFog = smoothstep(float(edgeHazeStart),float(edgeHazeEnd),length(positionWorld.xz))
  const fogAmount = max(nearFog,edgeFog)
  world.scene.fogNode = fog(fogTinted,fogAmount)

  // The sun's shadow map follows the player. The focus point is
  // snapped to whole shadow texels in light space, so shadow
  // edges do not shimmer while walking.
  const currentLightDirection = new T.Vector3(0,1,0)
  const shadowFocus = new T.Vector3()
  const lightRight = new T.Vector3()
  const lightUp = new T.Vector3()
  const worldUp = new T.Vector3(0,1,0)
  const shadowSpan = 70
  const shadowTexel = shadowSpan*2/2048

  const placeSun = () => {
    const hasTarget = world.focus !== undefined
    const focus = hasTarget ? world.focus.position : shadowFocus.set(0,0,0)
    lightRight.crossVectors(worldUp,currentLightDirection).normalize()
    lightUp.crossVectors(currentLightDirection,lightRight)
    const rightShift = Math.round(focus.dot(lightRight)/shadowTexel)*shadowTexel
    const upShift = Math.round(focus.dot(lightUp)/shadowTexel)*shadowTexel
    const depthShift = focus.dot(currentLightDirection)
    shadowFocus.set(0,0,0)
      .addScaledVector(lightRight,rightShift)
      .addScaledVector(lightUp,upShift)
      .addScaledVector(currentLightDirection,depthShift)
    world.sun.target.position.copy(shadowFocus)
    world.sun.target.updateMatrixWorld()
    world.sun.position.copy(currentLightDirection).multiplyScalar(lightDistance).add(shadowFocus)
  }

  const easedShare = () => 1-(1-moodShare)**3
  const faded = (from,to) => from+(to-from)*easedShare()

  const apply = () => {
    const shownHours = previewHours ?? hours
    const sunHeight = getSunHeight(shownHours)
    const normalizedHeight = sunHeight/noonHeight
    blendKeyframes(normalizedHeight,state)
    blendMoods(fromMood,toMood,easedShare(),mood)
    const shownStrength = faded(fromStrength,moodStrength)
    const shownLight = faded(fromLight,lightStrength)
    for (const key of ['sky','horizon','fog']) state[key].lerp(mood[key].color,mood[key].amount*shownStrength)
    const skyMoodPull = mood.sky.amount*shownStrength
    const horizonMoodPull = mood.horizon.amount*shownStrength
    const fogMoodPull = mood.fog.amount*shownStrength
    const lightMoodPull = mood.light.amount*shownStrength
    state.light.lerp(mood.light.color,Math.min(1,lightMoodPull*1.15))
    // Cast the mood's sky and horizon vibe into hemisphere ambient light so
    // terrain, grass, trees, houses, and water reflect the atmosphere.
    state.hemiSky.lerp(mood.sky.color,Math.min(1,skyMoodPull*.82))
    state.hemiSky.lerp(mood.light.color,Math.min(1,lightMoodPull*.35))
    state.hemiGround.lerp(mood.horizon.color,Math.min(1,horizonMoodPull*.7))
    state.hemiGround.lerp(mood.fog.color,Math.min(1,fogMoodPull*.35))
    moodAuraStrength = Math.max(lightMoodPull,skyMoodPull*.85,horizonMoodPull*.75)
    moodAuraColor.copy(whiteTint)
    if (moodAuraStrength > 0.001) {
      moodAuraColor.copy(mood.light.amount > 0 ? mood.light.color : mood.horizon.color)
      if (mood.sky.amount > 0) moodAuraColor.lerp(mood.sky.color,.35)
    }
    fogUniforms.mistAmount.value = .5 + fogMoodPull*.45
    const powerScale = 1+(mood.power-1)*shownStrength
    const hemiScale = 1+(mood.hemi-1)*shownStrength
    state.hemi *= hemiScale
    state.sky.lerp(state.fog,weather.cloud*.55)
    state.horizon.lerp(state.fog,weather.cloud*.2)
    state.fog.lerp(overcastFog,weather.cloud*.38)
    getSunDirection(shownHours,direction)

    const isSun = sunHeight >= 0
    const lightDirection = isSun ? direction.clone() : direction.clone().negate()
    const lightHeight = Math.abs(sunHeight)
    const lightShare = smoothstepNumber(0,.12,lightHeight)
    const power = isSun ? sunPower : moonPower

    currentLightDirection.copy(lightDirection)
    placeSun()
    world.sun.color.copy(state.light)
    world.sun.intensity = power*lightShare*powerScale*shownLight*(1-weather.cloud*.66)+weather.flash*2.5
    world.hemi.color.copy(state.hemiSky)
    world.hemi.groundColor.copy(state.hemiGround)
    const fill = world.settings?.usesEnvironment ? 1 : 1.16
    world.hemi.intensity = state.hemi*fill*(1-weather.cloud*.16)+weather.flash*.65
    fogUniforms.sunColor.value.copy(state.light)
    fogUniforms.sunDirection.value.copy(direction)

    night = 1-smoothstepNumber(-.12,.12,sunHeight)
    scratchLight.copy(state.hemiSky).multiplyScalar(state.hemi)
    scratchLight.r += state.light.r*world.sun.intensity*.55
    scratchLight.g += state.light.g*world.sun.intensity*.55
    scratchLight.b += state.light.b*world.sun.intensity*.55
    const ratioRed = Math.pow(T.MathUtils.clamp(scratchLight.r/noonLight.r,lightFloor,1),1.3)
    const ratioGreen = Math.pow(T.MathUtils.clamp(scratchLight.g/noonLight.g,lightFloor,1),1.3)
    const ratioBlue = Math.pow(T.MathUtils.clamp(scratchLight.b/noonLight.b,lightFloor,1),1.3)
    skyLight.value.setRGB(ratioRed,ratioGreen,ratioBlue)
    const twilightShare = 1-smoothstepNumber(.04,.4,Math.abs(sunHeight))
    // The one horizon color: warmed by a low sun, then held down at
    // night so the haze never glows against a dark zenith.
    state.fog.lerp(state.light,twilightShare*.3)
    state.fog.lerp(state.sky,night*.35).multiplyScalar(1-night*.2)
    state.horizon.lerp(state.sky,night*.3)
    updateWaterPalette({
      sunShare:normalizedHeight,
      sky:state.sky,
      horizon:state.horizon,
      light:state.light,
      mood,
      moodStrength:shownStrength,
      cloud:weather.cloud,
      exposure:shownLight,
      ambient:skyLight.value
    })
    glitterDirection.value.copy(lightDirection)
    const glitterPower = isSun ? 1 : .45
    glitterStrength.value = lightShare*glitterPower
    const moonGlint = night*.55
    glintBoost.value = Math.max(twilightShare,moonGlint)
    world.scene.fog.color.copy(state.fog)
    fogUniforms.color.value.copy(state.fog)
    const hasBackground = world.scene.background !== null
    if (hasBackground) world.scene.background.copy(state.fog)
    dome.uniforms.hazeTop.value = .28+.24*Math.max(weather.cloud,fogMoodPull*.8)
    const isSunUp = sunHeight > 0
    fogUniforms.sunShare.value = isSunUp ? (.12+twilightShare*.5)*(1-weather.cloud) : 0
    dome.uniforms.sky.value.copy(state.sky)
    dome.uniforms.horizon.value.copy(state.horizon)
    dome.uniforms.sunDirection.value.copy(direction)
    dome.uniforms.sunColor.value.copy(state.light)
    dome.uniforms.night.value = night
    vfxAtmosphere.dayFactor = 1-night
    vfxAtmosphere.exposure = shownLight
    vfxAtmosphere.fogNear = fogUniforms.near.value
    vfxAtmosphere.fogFar = fogUniforms.far.value
    vfxAtmosphere.fogMistAmount = fogUniforms.mistAmount.value
    vfxAtmosphere.fogFarClear = fogUniforms.farClear.value
    vfxAtmosphere.moodStrength = moodAuraStrength
    vfxListener?.(vfxAtmosphere)
  }

  const save = () => {
    if (isBaseline) return
    const data = {hours,mood:moodId,moodStrength,lightStrength,secondsPerDay}
    try {
      localStorage.setItem(storageKey,JSON.stringify(data))
    } catch {
      // Storage is optional for the sky.
    }
  }

  const setTime = value => {
    hours = ((value%24)+24)%24
    apply()
    save()
  }

  const advanceMood = dt => {
    const isFading = moodShare < 1
    if (!isFading) return
    moodShare = Math.min(1,moodShare+dt/moodFadeSeconds)
    const wasDone = moodShare >= 1
    if (wasDone) fromMood = toMood
  }

  let lastWeather = ""
  const update = dt => {
    dome.mesh.position.copy(world.camera.position)
    dome.uniforms.cloudTime.value += dt*.035
    placeSun()
    const isFading = moodShare < 1
    if (isFading && !isCycling) {
      advanceMood(dt)
      apply()
    }
    const weatherKey = Math.round(weather.cloud*140)+'/'+Math.round(weather.flash*110)
    const weatherChanged = weatherKey !== lastWeather
    lastWeather = weatherKey
    if (!isCycling) {
      if (weatherChanged) apply()
      return
    }
    if (previewHours === null) hours = (hours+dt*24/secondsPerDay)%24
    advanceMood(dt)
    apply()
  }

  const setSecondsPerDay = value => {
    secondsPerDay = value
    save()
  }

  const toggleCycling = () => {
    isCycling = !isCycling
    if (!isCycling) setTime(hours)
    return isCycling
  }

  // Starts easing from what is on screen now toward the new mood.
  const setMood = (id,levels = {}) => {
    const isKnown = Object.hasOwn(knownMoods,id)
    if (!isKnown) return
    const current = createMoodState()
    blendMoods(fromMood,toMood,easedShare(),current)
    fromStrength = faded(fromStrength,moodStrength)
    fromLight = faded(fromLight,lightStrength)
    fromMood = current
    toMood = knownMoods[id]
    moodShare = 0
    moodId = id
    if (levels.strength !== undefined) moodStrength = T.MathUtils.clamp(levels.strength,0,1)
    if (levels.light !== undefined) lightStrength = T.MathUtils.clamp(levels.light,.4,1.6)
    save()
  }

  // Shows an unsaved edit of the current mood. Picking a mood drops it.
  const tuneMood = data => {
    fromMood = data
    toMood = data
    apply()
  }

  const addMood = (name,data) => {
    knownMoods['custom:'+name] = data
  }

  const forgetMood = name => {
    delete knownMoods['custom:'+name]
  }

  const setMoodStrength = value => {
    moodStrength = T.MathUtils.clamp(value,0,1)
    fromStrength = moodStrength
    apply()
    save()
  }

  const setLightStrength = value => {
    lightStrength = T.MathUtils.clamp(value,.4,1.6)
    fromLight = lightStrength
    apply()
    save()
  }

  const setPreviewTime = value => {
    previewHours = value === null ? null : ((value%24)+24)%24
    apply()
  }

  const getTime = () => previewHours ?? hours
  const getCurrentSunDirection = () => direction
  const getSunColor = () => state.light
  const getSunHeightShare = () => T.MathUtils.clamp(getSunHeight(getTime())/noonHeight,-1,1)
  const getMood = () => moodId
  const getMoodStrength = () => moodStrength
  const getLightStrength = () => lightStrength
  const getSecondsPerDay = () => secondsPerDay
  const getIsCycling = () => isCycling
  const getNight = () => night
  const getSky = () => state.horizon
  const getMoodAura = () => ({color:moodAuraColor,strength:moodAuraStrength})
  const getVfxAtmosphere = () => vfxAtmosphere
  const setVfxListener = listener => {
    vfxListener = listener
    vfxListener?.(vfxAtmosphere)
  }

  apply()
  return {
    dome:dome.mesh,update,setWeather:value => { weather = value },setTime,setPreviewTime,getTime,getNight,getSky,getMoodAura,setSecondsPerDay,toggleCycling,
    setFarClear:value => {
      fogUniforms.farClear.value = value
      vfxAtmosphere.fogFarClear = value
      vfxListener?.(vfxAtmosphere)
    },
    getVfxAtmosphere,setVfxListener,
    setMood,getMood,getMoodData:() => structuredClone(toMood),tuneMood,addMood,forgetMood,setMoodStrength,getMoodStrength,setLightStrength,getLightStrength,
    getSecondsPerDay,getIsCycling,getCurrentSunDirection,getSunColor,getSunHeightShare
  }
}

const smoothstepNumber = (low,high,value) => {
  const share = T.MathUtils.clamp((value-low)/(high-low),0,1)
  return share*share*(3-2*share)
}
