import * as T from 'three/webgpu'
import {uniform} from 'three/tsl'
import {height,land} from './landscape.js'

export const weatherPresets = {
  clear:{label:'Clear',cloud:0,rain:0,snow:0,wind:.22},
  overcast:{label:'Overcast',cloud:.62,rain:0,snow:0,wind:.44},
  rain:{label:'Rain',cloud:.78,rain:.75,snow:0,wind:.58},
  storm:{label:'Thunderstorm',cloud:1,rain:1,snow:0,wind:.9},
  snow:{label:'Snow',cloud:.64,rain:0,snow:1,wind:.32}
}

export const weatherUniforms = {
  wet:uniform(0),snow:uniform(0),cloud:uniform(0),wind:uniform(new T.Vector2()),season:uniform(0)
}

const storageKey = 'elsewhere-weather-v1'
const seasons = ['Summer','Autumn','Winter','Spring']

const readWeather = () => {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) ?? {}
  } catch (error) {
    console.warn('Weather preferences unavailable',error)
    return {}
  }
}

const wrap = (value,span) => ((value%span)+span)%span

const createPoints = (scene,count,color,size) => {
  const positions = new Float32Array(count*3)
  const geometry = new T.BufferGeometry()
  const attribute = new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',attribute)
  const material = new T.PointsMaterial({color,size,transparent:true,depthWrite:false,opacity:0})
  const points = new T.Points(geometry,material)
  points.frustumCulled = false
  points.visible = false
  scene.add(points)
  return {points,positions,attribute,material}
}

const createRainAudio = () => {
  let context = null
  let gain = null

  const enable = async () => {
    if (!context) {
      context = new AudioContext()
      const length = context.sampleRate*2
      const buffer = context.createBuffer(1,length,context.sampleRate)
      const data = buffer.getChannelData(0)
      let smooth = 0
      for (const index of data.keys()) {
        smooth = smooth*.73+(Math.random()*2-1)*.27
        data[index] = smooth
      }
      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      gain = context.createGain()
      gain.gain.value = 0
      source.connect(gain).connect(context.destination)
      source.start()
    }
    await context.resume()
  }

  const update = strength => {
    if (!gain) return
    gain.gain.setTargetAtTime(strength*.23,context.currentTime,.3)
  }

  return {enable,update}
}

export const createWeather = options => {
  const saved = options.isBaseline ? {} : readWeather()
  const defaultMode = Object.hasOwn(weatherPresets,saved.mode) ? saved.mode : 'clear'
  let mode = defaultMode
  let preview = null
  let season = seasons.includes(saved.season) ? saved.season : 'Summer'
  let direction = Number.isFinite(saved.direction) ? saved.direction : 35
  let hasFlashes = saved.hasFlashes === true
  let isReduced = saved.isReduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches
  let isSoundOn = false
  let wet = 0
  let snowCover = 0
  let flash = 0
  let nextFlash = 0
  const result = {...weatherPresets.clear,wet:0,snowCover:0,flash:0,windX:0,windZ:0}
  const audio = createRainAudio()
  const count = options.isMobile ? 110 : 220
  const seeds = Array.from({length:count},() => ({
    x:Math.random()*34,z:Math.random()*34,y:Math.random()*15,phase:Math.random()*8
  }))
  const rain = createPoints(options.scene,count,'#c1d9ed',.063)
  const snow = createPoints(options.scene,count,'#f7fbff',.105)
  const insects = createPoints(options.scene,24,'#ffd394',.16)
  const leaves = createPoints(options.scene,25,'#e3ad64',.14)
  const puddles = new T.Group()
  const puddleMaterial = new T.MeshStandardMaterial({color:'#759aa4',transparent:true,opacity:0,roughness:.18,metalness:.12,depthWrite:false})
  const puddleShape = new T.CircleGeometry(.42,22).rotateX(-Math.PI/2)
  for (const index of Array.from({length:18}).keys()) {
    const mesh = new T.Mesh(puddleShape,puddleMaterial)
    mesh.scale.set(1+index%3*.32,1,.52+index%4*.09)
    puddles.add(mesh)
  }
  options.scene.add(puddles)
  const probe = new T.Vector3()
  let puddleKey = ''

  const save = () => {
    if (options.isBaseline) return
    try {
      localStorage.setItem(storageKey,JSON.stringify({mode,season,direction,hasFlashes,isReduced}))
    } catch (error) {
      console.warn('Weather preferences could not be saved',error)
    }
  }

  const setMode = value => {
    if (!Object.hasOwn(weatherPresets,value)) return
    mode = value
    save()
  }

  const setPreview = value => { preview = value }
  const setSeason = value => { season = value; save() }
  const setDirection = value => { direction = value; save() }
  const setFlashes = value => { hasFlashes = value; save() }
  const setReduced = value => { isReduced = value; save() }
  const setSound = async value => {
    try {
      if (value) await audio.enable()
      isSoundOn = value
    } catch (error) {
      console.warn('Rain sound unavailable',error)
    }
    return isSoundOn
  }

  const updatePrecipitation = (batch,time,center,opacity,speed) => {
    batch.points.visible = opacity > .012
    if (!batch.points.visible) return
    batch.material.opacity = opacity
    const limit = isReduced ? Math.floor(count*.35) : count
    batch.points.geometry.setDrawRange(0,limit)
    for (const index of Array.from({length:limit}).keys()) {
      const seed = seeds[index]
      const x = center.x+wrap(seed.x+time*result.windX*2,34)-17
      const z = center.z+wrap(seed.z+time*result.windZ*2,34)-17
      const base = height(x,z)
      const y = base+wrap(seed.y-time*speed,15)
      probe.set(x,y,z)
      const covered = options.isSheltered(probe)
      const altitude = covered ? -200 : y
      batch.positions.set([x,altitude,z],index*3)
    }
    batch.attribute.needsUpdate = true
  }

  const animateLife = (batch,time,center,opacity,isLeaf) => {
    batch.points.visible = opacity > .018
    if (!batch.points.visible) return
    batch.material.opacity = opacity
    const sources = options.getPlants?.() ?? []
    if (!sources.length) {
      batch.points.visible = false
      return
    }
    for (const index of Array.from({length:batch.attribute.count}).keys()) {
      const seed = seeds[index]
      const origin = sources[index%sources.length].position
      const phase = time*(isLeaf ? .55 : 1.8)+seed.phase
      const radius = isLeaf ? 2.3 : 1.6
      const drift = isLeaf ? result.windX*wrap(phase,5) : 0
      const x = origin.x+Math.sin(phase)*radius+drift
      const z = origin.z+Math.cos(phase*.78)*radius
      const rise = isLeaf ? 3.7-wrap(phase,3.4) : 1.1+.55*Math.sin(phase*2.4)
      const y = height(x,z)+rise
      probe.set(x,y,z)
      const covered = options.isSheltered(probe)
      batch.positions.set([x,covered ? -200 : y,z],index*3)
    }
    batch.attribute.needsUpdate = true
  }

  const updatePuddles = center => {
    puddles.visible = wet > .19
    if (!puddles.visible) return
    puddleMaterial.opacity = Math.min(.46,(wet-.19)*.65)
    const x = Math.floor(center.x/5)*5
    const z = Math.floor(center.z/5)*5
    const key = x+'/'+z
    if (key === puddleKey) return
    puddleKey = key
    for (const [index,mesh] of puddles.children.entries()) {
      const east = x+seeds[index].x*.8-13
      const north = z+seeds[index].z*.8-13
      const y = height(east,north)
      const flat = Math.abs(height(east+.55,north)-y)+Math.abs(height(east,north+.55)-y) < .075
      probe.set(east,y+.02,north)
      mesh.visible = flat && land(east,north) && !options.isSheltered(probe)
      mesh.position.copy(probe)
    }
  }

  const update = (dt,time,center,night) => {
    const active = preview ?? mode
    const target = weatherPresets[active] ?? weatherPresets.clear
    for (const key of ['cloud','rain','snow','wind']) result[key] = T.MathUtils.damp(result[key],target[key],.65,dt)
    wet = T.MathUtils.damp(wet,result.rain,result.rain > wet ? .55 : .2,dt)
    snowCover = T.MathUtils.damp(snowCover,result.snow,.17,dt)
    const radians = T.MathUtils.degToRad(direction)
    const motion = result.wind*(isReduced ? .2 : 1)
    result.windX = Math.cos(radians)*motion
    result.windZ = Math.sin(radians)*motion
    result.wet = wet
    result.snowCover = snowCover
    result.flash = flash
    weatherUniforms.wind.value.set(result.windX,result.windZ)
    weatherUniforms.cloud.value = result.cloud
    weatherUniforms.wet.value = wet
    weatherUniforms.snow.value = snowCover
    const desiredSeason = seasons.indexOf(season)
    weatherUniforms.season.value = T.MathUtils.damp(weatherUniforms.season.value,desiredSeason,1,dt)
    if (active === 'storm' && hasFlashes && !isReduced && time > nextFlash) {
      flash = .95
      nextFlash = time+10+Math.random()*19
    }
    if (!hasFlashes || active !== 'storm') flash = 0
    flash = T.MathUtils.damp(flash,0,10,dt)
    updatePrecipitation(rain,time,center,result.rain*.72,16)
    updatePrecipitation(snow,time,center,result.snow*.68,1.55)
    animateLife(insects,time,center,isReduced ? 0 : (1-night)*(1-result.cloud)*.7,false)
    const leafOpacity = season === 'Autumn' ? .8 : .16
    animateLife(leaves,time,center,isReduced ? 0 : motion*leafOpacity,true)
    updatePuddles(center)
    const inside = options.isSheltered(center)
    audio.update(isSoundOn ? result.rain*(inside ? .22 : 1) : 0)
  }

  const get = () => ({mode,season,direction,hasFlashes,isReduced,isSoundOn})
  return {update,get,getState:() => result,setMode,setPreview,setSeason,setDirection,setFlashes,setReduced,setSound,seasons}
}
