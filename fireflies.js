import * as T from 'three/webgpu'

// Fireflies drift around the player at night. Positions are
// computed on the CPU each frame. There are few of them, so
// the cost is tiny, and they work on every tier.

const count = 48
const radius = 16
const heightLow = .6
const heightSpan = 2.4

const makeRandom = () => {
  let state = 4417
  return () => {
    state = (state*1664525+1013904223) >>> 0
    return state/4294967296
  }
}

export const createFireflies = scene => {
  const random = makeRandom()
  const seeds = Array.from({length:count},() => ({
    angle:random()*Math.PI*2,
    distance:Math.sqrt(random())*radius,
    height:heightLow+random()*heightSpan,
    speed:.15+random()*.25,
    phase:random()*Math.PI*2
  }))

  const positions = new Float32Array(count*3)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(positions,3))
  const material = new T.PointsMaterial({
    color:'#ffe98a',size:4,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false,
    blending:T.AdditiveBlending,fog:false
  })
  const points = new T.Points(geometry,material)
  points.frustumCulled = false
  scene.add(points)

  const update = (dt,time,night,center) => {
    const glow = Math.max(0,(night-.55)/.45)
    const isVisible = glow > 0.01
    material.visible = isVisible
    if (!isVisible) return
    const pulse = .65+.35*Math.sin(time*2.1)
    material.opacity = glow*.9*pulse

    seeds.forEach((seed,index) => {
      const swirl = seed.angle+time*seed.speed*.3
      const wobbleX = Math.sin(time*seed.speed*2+seed.phase)*1.2
      const wobbleZ = Math.cos(time*seed.speed*1.7+seed.phase)*1.2
      const bob = Math.sin(time*seed.speed*3+seed.phase)*.35
      positions[index*3] = center.x+Math.cos(swirl)*seed.distance+wobbleX
      positions[index*3+1] = center.y+seed.height+bob
      positions[index*3+2] = center.z+Math.sin(swirl)*seed.distance+wobbleZ
    })
    geometry.attributes.position.needsUpdate = true
  }

  return {points,update}
}
