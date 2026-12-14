import * as T from 'three/webgpu'

// Sparks that rise from lit fires and fade out. One small
// shared set of particles serves the nearest few fires.

const count = 36
const maxFires = 3
const riseHeight = 1.8
const maxDistance = 30

const makeRandom = () => {
  let state = 9137
  return () => {
    state = (state*1664525+1013904223) >>> 0
    return state/4294967296
  }
}

export const createEmbers = scene => {
  const random = makeRandom()
  const seeds = Array.from({length:count},() => ({
    phase:random(),
    speed:.25+random()*.35,
    driftX:(random()-.5)*.9,
    driftZ:(random()-.5)*.9,
    sway:random()*Math.PI*2
  }))

  const positions = new Float32Array(count*3)
  const colors = new Float32Array(count*3)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  const material = new T.PointsMaterial({
    size:3,sizeAttenuation:false,vertexColors:true,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,fog:false
  })
  const points = new T.Points(geometry,material)
  points.frustumCulled = false
  scene.add(points)

  const hot = new T.Color('#ff9a4d')

  const update = (time,anchors,viewer) => {
    const near = anchors
      .filter(anchor => anchor.distanceTo(viewer) < maxDistance)
      .slice(0,maxFires)
    const hasFire = near.length > 0
    material.visible = hasFire
    if (!hasFire) return

    seeds.forEach((seed,index) => {
      const anchor = near[index%near.length]
      const age = (time*seed.speed+seed.phase)%1
      const sway = Math.sin(time*2+seed.sway)*.15
      positions[index*3] = anchor.x+seed.driftX*age+sway
      positions[index*3+1] = anchor.y+.1+age*riseHeight
      positions[index*3+2] = anchor.z+seed.driftZ*age+sway
      const fade = (1-age)*(1-age)
      colors[index*3] = hot.r*fade
      colors[index*3+1] = hot.g*fade
      colors[index*3+2] = hot.b*fade
    })
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.color.needsUpdate = true
  }

  return {points,update}
}
