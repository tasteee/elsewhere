import {weatherUniforms} from './weather.js'
import {pathMapTexture,PATH_MAP_HALF,PATH_MAP_SIZE} from './paths.js'
import * as T from 'three/webgpu'
import {vec4,vec3,float,positionLocal,time,sin,attribute,texture,clamp,smoothstep} from 'three/tsl'
import {skyLight} from './lighting/display.js'
import {height,shore,land} from './landscape.js'

const makeRandom = () => {
  let state = 8126
  return () => {
    state = (state*1664525+1013904223) >>> 0
    return state/4294967296
  }
}

export const createMeadow = () => {
  const random = makeRandom()
  const points = []
  const colors = []
  const tips = []
  const blades = [0,1,2,3]
  const base = new T.Color('#488345')
  const fresh = new T.Color('#bddc66')
  const bright = new T.Color('#fbe49c')

  const addTuft = (x,z,tip) => {
    const dry = land(x,z) && shore(x,z)>10
    if (!dry) return
    const y = height(x,z)-.025
    for (const blade of blades) {
      const angle = blade*1.57 + random()
      const dx = .055*Math.cos(angle)
      const dz = .055*Math.sin(angle)
      const top = y+.11+random()*.21
      points.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dz*3,top,z-dx*3)
      tips.push(0,0,1)
      colors.push(base.r,base.g,base.b,base.r,base.g,base.b,tip.r,tip.g,tip.b)
    }
  }

  for (const patch of Array.from({length:1900}).keys()) {
    const x = random()*248-124
    const z = random()*248-124
    const dry = shore(x,z)>10
    if (!dry) continue
    const tip = patch%11 === 0 ? bright : fresh
    for (const offset of [0,.46,.78]) {
      const east = x+offset
      const south = z+random()*.6
      addTuft(east,south,tip)
    }
  }
  const geometry = new T.BufferGeometry()
  const positions = new T.Float32BufferAttribute(points,3)
  const shades = new T.Float32BufferAttribute(colors,3)
  geometry.setAttribute('position',positions)
  geometry.setAttribute('color',shades)
  geometry.setAttribute('bladeTip',new T.Float32BufferAttribute(tips,1))
  geometry.computeVertexNormals()
  // Unlit, so it follows the time of day through skyLight.
  const material = new T.MeshBasicNodeMaterial({vertexColors:true,side:T.DoubleSide})
  material.colorNode = vec4(skyLight,1)
  const gust = sin(positionLocal.x.mul(.29).add(positionLocal.z.mul(.37)).add(time.mul(3))).mul(attribute('bladeTip','float'))
  const pathUv = clamp(positionLocal.xz.add(PATH_MAP_HALF).div(PATH_MAP_SIZE),float(0),float(1))
  const pathMask = smoothstep(float(.12),float(.45),texture(pathMapTexture,pathUv).level(0).a)
  material.positionNode = positionLocal.add(vec3(weatherUniforms.wind.x.mul(gust).mul(.13),pathMask.mul(-.45),weatherUniforms.wind.y.mul(gust).mul(.13)))
  const mesh = new T.Mesh(geometry,material)
  return mesh
}

export const createShadows = scene => {
  const size = 48
  const pixels = new Uint8Array(size*size*4)
  for (const index of Array.from({length:size*size}).keys()) {
    const x = index%size-23.5
    const y = Math.floor(index/size)-23.5
    const falloff = Math.max(0,1-(x*x+y*y)/552)
    pixels.set([255,255,255,Math.round(255*falloff*falloff)],index*4)
  }
  const texture = new T.DataTexture(pixels,size,size)
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  const shadowColor = new T.Color('#1a412e')
  const material = new T.MeshBasicMaterial({
    map:texture,color:shadowColor.clone(),opacity:.47,transparent:true,depthWrite:false,toneMapped:false
  })
  const plane = new T.PlaneGeometry(1,1)
  plane.rotateX(-Math.PI/2)
  const shadows = new T.InstancedMesh(plane,material,4096)
  shadows.frustumCulled = false
  shadows.count = 0
  scene.add(shadows)
  const matrix = new T.Matrix4()
  const bounds = new T.Box3()

  const apply = (object,index) => {
    const {x,z} = object.position
    const floor = height(x,z)
    const lift = Math.max(0,object.position.y-floor)
    const span = object.userData.span
    const size = span/(1+lift)
    matrix.makeScale(size,1,size*.84)
    matrix.setPosition(x+.08,floor+.026,z)
    shadows.setMatrixAt(index,matrix)
  }

  const refresh = objects => {
    let index = 1
    for (const object of objects.values()) {
      if (!object.visible) continue
      const full = index >= 4096
      if (full) break
      bounds.setFromObject(object)
      object.userData.pickBounds = bounds.clone()
      const span = Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z)
      object.userData.span = T.MathUtils.clamp(span*1.65,.8,6)
      apply(object,index)
      index += 1
    }
    shadows.instanceMatrix.addUpdateRange(0,index*16)
    shadows.count = index
    shadows.instanceMatrix.needsUpdate = true
  }

  // The blobs are unlit, so they dim with the time of day like
  // the grass does. Otherwise they look lighter than the ground.
  const follow = avatar => {
    material.color.copy(shadowColor).multiply(skyLight.value)
    avatar.userData.span = 1.83
    apply(avatar,0)
    shadows.instanceMatrix.addUpdateRange(0,16)
    shadows.instanceMatrix.needsUpdate = true
  }

  return {refresh,follow,mesh:shadows}
}
