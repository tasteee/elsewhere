import * as T from 'three/webgpu'

// Small drifting lights around the player. Fireflies glow at
// night; dust motes hang in low sun. Positions are computed on
// the CPU each frame. There are few of them, so the cost is
// tiny, and they work on every tier.

const makeRandom = seed => {
  let state = seed
  return () => {
    state = (state*1664525+1013904223) >>> 0
    return state/4294967296
  }
}

const createDrifters = (scene,options) => {
  const random = makeRandom(options.seed)
  const seeds = Array.from({length:options.count},() => ({
    angle:random()*Math.PI*2,
    distance:Math.sqrt(random())*options.radius,
    height:options.heightLow+random()*options.heightSpan,
    speed:options.speedLow+random()*options.speedSpan,
    phase:random()*Math.PI*2
  }))

  const positions = new Float32Array(options.count*3)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(positions,3))
  const material = new T.PointsMaterial({
    color:options.color,size:options.size,sizeAttenuation:false,transparent:true,opacity:0,
    depthWrite:false,blending:T.AdditiveBlending,fog:false
  })
  const points = new T.Points(geometry,material)
  points.frustumCulled = false
  scene.add(points)

  // glow runs from 0 (hidden) to 1 (full).
  const update = (time,glow,center) => {
    const isVisible = glow > 0.01
    material.visible = isVisible
    if (!isVisible) return
    const pulse = 1-options.pulseDepth+options.pulseDepth*Math.sin(time*options.pulseRate)
    material.opacity = glow*options.opacity*pulse

    seeds.forEach((seed,index) => {
      const swirl = seed.angle+time*seed.speed*.3
      const wobbleX = Math.sin(time*seed.speed*2+seed.phase)*1.2
      const wobbleZ = Math.cos(time*seed.speed*1.7+seed.phase)*1.2
      const bob = Math.sin(time*seed.speed*3+seed.phase)*options.bob
      positions[index*3] = center.x+Math.cos(swirl)*seed.distance+wobbleX
      positions[index*3+1] = center.y+seed.height+bob
      positions[index*3+2] = center.z+Math.sin(swirl)*seed.distance+wobbleZ
    })
    geometry.attributes.position.needsUpdate = true
  }

  return {points,update}
}

export const createFireflies = scene => createDrifters(scene,{
  seed:4417,count:48,radius:16,heightLow:.6,heightSpan:2.4,speedLow:.15,speedSpan:.25,
  color:'#ffe98a',size:4,opacity:.9,pulseDepth:.35,pulseRate:2.1,bob:.35
})

export const createDust = scene => createDrifters(scene,{
  seed:7129,count:70,radius:11,heightLow:.5,heightSpan:3.2,speedLow:.05,speedSpan:.1,
  color:'#fff1d6',size:2.5,opacity:.45,pulseDepth:.5,pulseRate:.9,bob:.2
})
