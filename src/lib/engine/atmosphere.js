import {weatherUniforms} from './weather.js'
import * as T from 'three/webgpu'
import {
  uniform,vec3,vec4,float,dot,normalize,positionLocal,smoothstep,mix,pow,max,
  floor,fract,sin,step,clamp,fog,rangeFogFactor,exponentialHeightFogFactor,
  positionWorld,cameraPosition
} from 'three/tsl'
import {toSceneColor} from './lighting/display.js'
import {nightLevel,waterTint,glintBoost,skyLight,glitterDirection,glitterStrength} from './lighting/display.js'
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
const moodFadeSeconds = 2.5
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

const defaultSaved = {hours:12,mood:'natural',moodStrength:1,lightStrength:1,secondsPerDay:300}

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
    if (parsed.secondsPerDay >= 10 && parsed.secondsPerDay <= 3600) saved.secondsPerDay = parsed.secondsPerDay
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

  for (const key of colorKeys) output[key].set(lower[key]).lerp(new T.Color(upper[key]),smooth)
  output.hemi = lower.hemi+(upper.hemi-lower.hemi)*smooth
}

const createState = () => {
  const state = {hemi:1}
  for (const key of colorKeys) state[key] = new T.Color()
  return state
}

// ---- sky dome -------------------------------------------------------

const createDome = () => {
  const uniforms = {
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
  material.colorNode = vec4(toSceneColor(clamp(screenColor,float(0),float(1))),1)
  const mesh = new T.Mesh(new T.SphereGeometry(900,32,16),material)
  mesh.renderOrder = -10
  mesh.frustumCulled = false
  return {mesh,uniforms}
}

// ---- atmosphere ------------------------------------------------------

export const createAtmosphere = (world,baselineHours) => {
  const dome = createDome()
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
  const whiteTint = new T.Color(1,1,1)

  world.scene.add(dome.mesh)

  // Fog: the old distance fog, plus a low ground mist, plus a
  // warm tint when you look toward a low sun.
  const fogUniforms = {
    color:uniform(new T.Color()),
    sunColor:uniform(new T.Color()),
    sunDirection:uniform(new T.Vector3(0,1,0)),
    sunShare:uniform(0),
    near:uniform(55),
    far:uniform(125)
  }
  const fogViewDirection = normalize(positionWorld.sub(cameraPosition))
  const fogTowardSun = max(dot(fogViewDirection,fogUniforms.sunDirection),float(0))
  const fogSunGlow = pow(fogTowardSun,float(4)).mul(fogUniforms.sunShare)
  const fogTinted = mix(fogUniforms.color,fogUniforms.sunColor,fogSunGlow)
  const fogDistance = rangeFogFactor(fogUniforms.near,fogUniforms.far)
  const fogMist = exponentialHeightFogFactor(float(.004),float(3)).mul(.5)
  world.scene.fogNode = fog(fogTinted,max(fogDistance,fogMist))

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

  const apply = () => {
    const shownHours = previewHours ?? hours
    const sunHeight = getSunHeight(shownHours)
    const normalizedHeight = sunHeight/noonHeight
    blendKeyframes(normalizedHeight,state)
    blendMoods(fromMood,toMood,moodShare,mood)
    for (const key of ['sky','horizon','fog']) state[key].lerp(mood[key].color,mood[key].amount*moodStrength)
    state.light.lerp(mood.light.color,mood.light.amount*moodStrength)
    const powerScale = 1+(mood.power-1)*moodStrength
    const hemiScale = 1+(mood.hemi-1)*moodStrength
    state.hemi *= hemiScale
    state.sky.lerp(state.fog,weather.cloud*.55)
    state.horizon.lerp(state.fog,weather.cloud*.2)
    state.fog.lerp(new T.Color('#9aaabc'),weather.cloud*.38)
    getSunDirection(shownHours,direction)

    const isSun = sunHeight >= 0
    const lightDirection = isSun ? direction.clone() : direction.clone().negate()
    const lightHeight = Math.abs(sunHeight)
    const lightShare = smoothstepNumber(0,.12,lightHeight)
    const power = isSun ? sunPower : moonPower

    currentLightDirection.copy(lightDirection)
    placeSun()
    world.sun.color.copy(state.light)
    world.sun.intensity = power*lightShare*powerScale*lightStrength*(1-weather.cloud*.66)+weather.flash*2.5
    world.hemi.color.copy(state.hemiSky)
    world.hemi.groundColor.copy(state.hemiGround)
    const fill = world.settings?.usesEnvironment ? 1 : 1.16
    world.hemi.intensity = state.hemi*fill*(1-weather.cloud*.16)+weather.flash*.65
    world.scene.fog.color.copy(state.fog)
    fogUniforms.color.value.copy(state.fog)
    fogUniforms.sunColor.value.copy(state.light)
    fogUniforms.sunDirection.value.copy(direction)
    const hasBackground = world.scene.background !== null
    if (hasBackground) world.scene.background.copy(state.horizon)

    night = 1-smoothstepNumber(-.12,.12,sunHeight)
    nightLevel.value = night
    scratchLight.copy(state.hemiSky).multiplyScalar(state.hemi)
    scratchLight.r += state.light.r*world.sun.intensity*.55
    scratchLight.g += state.light.g*world.sun.intensity*.55
    scratchLight.b += state.light.b*world.sun.intensity*.55
    const ratioRed = Math.pow(T.MathUtils.clamp(scratchLight.r/noonLight.r,lightFloor,1),1.3)
    const ratioGreen = Math.pow(T.MathUtils.clamp(scratchLight.g/noonLight.g,lightFloor,1),1.3)
    const ratioBlue = Math.pow(T.MathUtils.clamp(scratchLight.b/noonLight.b,lightFloor,1),1.3)
    skyLight.value.setRGB(ratioRed,ratioGreen,ratioBlue)
    const twilightShare = 1-smoothstepNumber(.04,.4,Math.abs(sunHeight))
    waterTint.value.copy(whiteTint).lerp(state.light,twilightShare*.6)
    glitterDirection.value.copy(lightDirection)
    const glitterPower = isSun ? 1 : .45
    glitterStrength.value = lightShare*glitterPower
    const moonGlint = night*.55
    glintBoost.value = Math.max(twilightShare,moonGlint)
    state.fog.lerp(state.light,twilightShare*.3)
    world.scene.fog.color.copy(state.fog)
    fogUniforms.color.value.copy(state.fog)
    const isSunUp = sunHeight > 0
    fogUniforms.sunShare.value = isSunUp ? (.12+twilightShare*.5)*(1-weather.cloud) : 0
    dome.uniforms.sky.value.copy(state.sky)
    dome.uniforms.horizon.value.copy(state.horizon)
    dome.uniforms.sunDirection.value.copy(direction)
    dome.uniforms.sunColor.value.copy(state.light)
    dome.uniforms.night.value = night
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
  const setMood = id => {
    const isKnown = Object.hasOwn(knownMoods,id)
    if (!isKnown) return
    const current = createMoodState()
    blendMoods(fromMood,toMood,moodShare,current)
    fromMood = current
    toMood = knownMoods[id]
    moodShare = 0
    moodId = id
    save()
  }

  const setCustomMood = (name,data) => {
    const id = 'custom:'+name
    knownMoods[id] = data
    setMood(id)
  }

  const resetMood = () => {
    setMood('natural')
    setMoodStrength(1)
    setLightStrength(1)
  }

  const setMoodStrength = value => {
    moodStrength = T.MathUtils.clamp(value,0,1)
    apply()
    save()
  }

  const setLightStrength = value => {
    lightStrength = T.MathUtils.clamp(value,.4,1.6)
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

  apply()
  return {
    dome:dome.mesh,update,setWeather:value => { weather = value },setTime,setPreviewTime,getTime,getNight,getSky,setSecondsPerDay,toggleCycling,
    setMood,getMood,getMoodData:() => structuredClone(toMood),setCustomMood,resetMood,setMoodStrength,getMoodStrength,setLightStrength,getLightStrength,
    getSecondsPerDay,getIsCycling,getCurrentSunDirection,getSunColor,getSunHeightShare
  }
}

const smoothstepNumber = (low,high,value) => {
  const share = T.MathUtils.clamp((value-low)/(high-low),0,1)
  return share*share*(3-2*share)
}
