import * as T from 'three/webgpu'

const looks = [
  {name:'Studio Soft',top:'#aab0c6',bottom:'#6d7187',glow:'#e8ebf7',floor:'#a3a9c0',fill:'#ffffff',key:'#fff3e0',rim:'#cfe0ff',power:2.4},
  {name:'Warm Room',top:'#4a3236',bottom:'#2a1c22',glow:'#9a6a58',floor:'#705552',fill:'#fbd7bc',key:'#ffca8c',rim:'#ff99aa',power:2.55},
  {name:'Dusk',top:'#1d2446',bottom:'#10142a',glow:'#4d5c9c',floor:'#3b456e',fill:'#a4b6ff',key:'#e1b4ff',rim:'#9ad2ff',power:1.6}
]

export const createFittingEffects = parts => {
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
  const white = new T.Color('#ffffff')
  const slotTransform = new T.Matrix4()
  const bounds = new T.Box3()
  const center = new T.Vector3()
  let lighting = 0
  let clock = 0
  let reaction = null
  let flash = null
  let bounce = null
  let audio = null
  let sound = null

  const cycleLighting = () => {
    lighting = (lighting+1)%looks.length
    const look = looks[lighting]
    parts.setBackdrop(look.top,look.bottom,look.glow)
    parts.floor.color.set(look.floor)
    parts.fill.color.set(look.fill)
    parts.key.color.set(look.key)
    parts.key.intensity = look.power
    parts.rim.color.set(look.rim)
    return look.name
  }

  const primeSound = () => {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext
    if (!Audio) return
    if (!audio) audio = new Audio()
    if (audio.state === 'suspended') audio.resume().catch(error => console.warn('Wardrobe audio could not start',error))
  }

  const playCloth = () => {
    if (!audio || audio.state !== 'running') return
    if (!sound) {
      const samples = Math.round(audio.sampleRate*.085)
      sound = audio.createBuffer(1,samples,audio.sampleRate)
      const wave = sound.getChannelData(0)
      wave.forEach((unused,index) => {
        const envelope = (1-index/samples)**2
        wave[index] = (Math.random()*2-1)*envelope*.25
      })
    }
    const source = audio.createBufferSource()
    source.buffer = sound
    const filter = audio.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1350
    const level = audio.createGain()
    level.gain.value = .21
    source.connect(filter)
    filter.connect(level)
    level.connect(audio.destination)
    source.onended = () => {
      source.disconnect()
      filter.disconnect()
      level.disconnect()
    }
    source.start()
  }

  const restoreFlash = () => {
    if (!flash) return
    for (const entry of flash.materials) entry.material.emissive.copy(entry.original)
    flash = null
  }

  const flashDye = (avatar,slot,role) => {
    restoreFlash()
    if (motionPreference.matches) return
    const materials = []
    for (const mesh of avatar.getSlotMeshes(slot)) {
      const material = mesh.material
      if (mesh.userData.role !== role || !material.emissive) continue
      materials.push({material,original:material.emissive.clone()})
    }
    flash = {materials,elapsed:0}
  }

  const restoreBounce = () => {
    if (!bounce) return
    for (const entry of bounce.meshes) entry.mesh.bindMatrix.copy(entry.original)
    bounce = null
  }

  const animateSlot = (avatar,slot) => {
    restoreBounce()
    if (motionPreference.matches) return
    const meshes = []
    bounds.makeEmpty()
    for (const mesh of avatar.getSlotMeshes(slot)) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
      bounds.union(mesh.geometry.boundingBox)
      meshes.push({mesh,original:mesh.bindMatrix.clone()})
    }
    if (meshes.length === 0) return
    bounce = {meshes,center:bounds.getCenter(center).clone(),elapsed:0}
  }

  const react = (avatar,kind) => {
    avatar.blinkNow()
    if (motionPreference.matches) return
    reaction = {kind,elapsed:0}
  }

  const updateFlash = dt => {
    if (!flash) return
    flash.elapsed += dt
    const progress = Math.min(1,flash.elapsed/.18)
    const strength = Math.sin(Math.PI*progress)*.22
    for (const entry of flash.materials) entry.material.emissive.copy(entry.original).lerp(white,strength)
    if (progress === 1) restoreFlash()
  }

  const updateBounce = dt => {
    if (!bounce) return
    bounce.elapsed += dt
    const progress = Math.min(1,bounce.elapsed/.16)
    const rise = T.MathUtils.smoothstep(progress,0,.55)
    const finish = T.MathUtils.smoothstep(progress,.55,1)
    const scale = .97+.045*rise-.015*finish
    const offset = center.copy(bounce.center).multiplyScalar(1-scale)
    slotTransform.makeScale(scale,scale,scale).setPosition(offset)
    for (const entry of bounce.meshes) entry.mesh.bindMatrix.copy(entry.original).multiply(slotTransform)
    if (progress === 1) restoreBounce()
  }

  const update = (avatar,dt,angle) => {
    avatar.pose(0,0,dt)
    if (motionPreference.matches) return
    clock = (clock+dt)%3.5
    const breath = Math.sin(clock/3.5*Math.PI*2)
    const isFacing = Math.abs(angle) <= 25*Math.PI/180
    const yaw = isFacing ? -angle*.19 : 0
    let pitch = 0
    let tilt = 0
    if (reaction) {
      reaction.elapsed += dt
      const progress = Math.min(1,reaction.elapsed/.65)
      const strength = Math.sin(progress*Math.PI)
      if (reaction.kind === 'feet') pitch = strength*.19
      if (reaction.kind !== 'feet') tilt = strength*.09
      if (progress === 1) reaction = null
    }
    avatar.poseStudio(breath,yaw,pitch,tilt)
    updateFlash(dt)
    updateBounce(dt)
  }

  const reset = () => {
    restoreFlash()
    restoreBounce()
    reaction = null
  }

  return {cycleLighting,primeSound,playCloth,flashDye,animateSlot,react,update,reset}
}
