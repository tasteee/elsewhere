import * as T from 'three/webgpu'
import {texture,vec4,max} from 'three/tsl'
import {skyLight} from './lighting/display.js'

const foliage = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const plane = new T.PlaneGeometry()
const sphere = new T.Sphere()
const transform = new T.Matrix4()
const scale = new T.Vector3()
const frustum = new T.Frustum()

// Local plants have solid, untextured materials. Bake their
// node transforms and colors once, before cloning the model.
export const bakePlant = model => {
  const parts = []
  let vertices = 0
  let indices = 0
  model.updateMatrixWorld(true)

  model.traverse(part => {
    if (!part.isMesh) return
    const source = part.geometry
    vertices += source.attributes.position.count
    indices += source.index?.count ?? source.attributes.position.count
    parts.push(part)
  })

  const positions = new Float32Array(vertices*3)
  const normals = new Float32Array(vertices*3)
  const colors = new Float32Array(vertices*3)
  const faces = new Uint32Array(indices)
  let start = 0
  let cursor = 0

  for (const part of parts) {
    const geometry = part.geometry.clone()
    geometry.applyMatrix4(part.matrixWorld)
    const count = geometry.attributes.position.count
    positions.set(geometry.attributes.position.array,start*3)
    normals.set(geometry.attributes.normal.array,start*3)
    const shade = part.material.color
    const tint = shade.toArray()
    const range = colors.subarray(start*3,(start+count)*3)
    for (const index of range.keys()) range[index] = tint[index%3]
    const order = geometry.index?.array ?? new Uint32Array(count).keys()
    for (const vertex of order) {
      faces[cursor] = start+vertex
      cursor += 1
    }
    start += count
    geometry.dispose()
  }

  const result = new T.BufferGeometry()
  result.setAttribute('position',new T.BufferAttribute(positions,3))
  result.setAttribute('normal',new T.BufferAttribute(normals,3))
  result.setAttribute('color',new T.BufferAttribute(colors,3))
  result.setIndex(new T.BufferAttribute(faces,1))
  result.computeBoundingBox()
  result.translate(0,-result.boundingBox.min.y,0)
  result.computeBoundingSphere()
  const mesh = new T.Mesh(result,foliage)
  const group = new T.Group()
  group.add(mesh)
  return group
}

// Cache a transparent, mipmapped portrait of the actual plant.
const makePortrait = (game,geometry) => {
  const renderer = game.renderer
  const bounds = geometry.boundingSphere
  const radius = bounds.radius*1.04
  const camera = new T.OrthographicCamera(-radius,radius,radius,-radius,.01,6*radius)
  camera.position.set(0,2.5*radius,1.65*radius)
  camera.position.add(bounds.center)
  camera.lookAt(bounds.center)
  const stage = new T.Scene()
  // Fixed noon light, not the live sky. Portraits are baked once,
  // and skyLight tints them later. Using the live light baked
  // them dark whenever the game loaded at night.
  const light = new T.DirectionalLight('#fff4db',2.3)
  light.position.set(-79,78,32)
  const noonHemi = new T.HemisphereLight('#fff9eb','#9cb5ba',1.6)
  const plant = new T.Mesh(geometry,foliage)
  stage.add(noonHemi,light,plant)

  const target = new T.RenderTarget(256,256,{
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:true
  })
  const previous = renderer.getRenderTarget()
  const clear = renderer.getClearColor(new T.Color())
  const alpha = renderer.getClearAlpha()
  renderer.setRenderTarget(target)
  renderer.setClearColor(0,0)
  renderer.render(stage,camera)
  renderer.setRenderTarget(previous)
  renderer.setClearColor(clear,alpha)

  const material = new T.MeshBasicNodeMaterial({alphaTest:.24,alphaToCoverage:true})

  // Correct dark fringes where mipmaps average in clear pixels.
  const portrait = texture(target.texture)
  const fringeFree = portrait.rgb.div(max(portrait.a,.05))
  material.colorNode = vec4(fringeFree.mul(skyLight),portrait.a)
  material.addEventListener('dispose',()=>target.dispose())
  return material
}

const makeInstances = (scene,geometry,material,capacity) => {
  const mesh = new T.InstancedMesh(geometry,material,capacity)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.count = 0
  scene.add(mesh)
  return mesh
}

const appendInstance = (mesh,matrix) => {
  mesh.setMatrixAt(mesh.count,matrix)
  mesh.count += 1
}

const finishBatch = mesh => {
  mesh.visible = mesh.count>0
  if (!mesh.visible) return
  mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
  mesh.instanceMatrix.needsUpdate = true
}

export const createScenery = game => {
  const batches = new Map()
  const camera = game.camera

  const resetPortraits = () => {
    for (const batch of batches.values()) {
      if (!batch.card) continue
      game.scene.remove(batch.card)
      batch.card.material.dispose()
      batch.card.dispose()
      batch.card = null
    }
  }

  const register = object => {
    const asset = object.userData.record.asset
    const isRock = asset.id==='rock'
    const isPlant = asset.local && asset.model
    const isScenery = isRock || isPlant
    if (!isScenery) return game.scene.add(object)
    const name = asset.model || asset.id
    const part = object.children[0]
    const geometry = part.geometry
    const isNew = !batches.has(name)
    if (isNew) {
      geometry.computeBoundingSphere()
      const detail = makeInstances(game.scene,geometry,part.material,1024)
      detail.receiveShadow = true
      detail.castShadow = true
      batches.set(name,{detail,isRock,card:null,items:new Set()})
    }
    const batch = batches.get(name)
    batch.items.add(object)
    object.updateMatrixWorld(true)
    object.userData.batch = name
  }

  const remove = object => {
    const batch = batches.get(object.userData.batch)
    batch?.items.delete(object)
    game.scene.remove(object)
  }

  const grow = (mesh,capacity) => {
    const fits = capacity<=mesh.instanceMatrix.count
    if (fits) return mesh
    const bigger = makeInstances(game.scene,mesh.geometry,mesh.material,capacity*2)
    bigger.castShadow = mesh.castShadow
    bigger.receiveShadow = mesh.receiveShadow
    game.scene.remove(mesh)
    mesh.dispose()
    return bigger
  }

  const updateBatch = (batch,isMap,selected) => {
    const capacity = batch.items.size
    batch.detail = grow(batch.detail,capacity)
    const detail = batch.detail
    detail.count = 0
    const geometry = detail.geometry
    const useCard = !batch.isRock && !batch.card
    if (useCard) {
      const portrait = makePortrait(game,geometry)
      batch.card = makeInstances(game.scene,plane,portrait,1024)
    }
    if (batch.card) {
      batch.card = grow(batch.card,capacity)
      batch.card.count = 0
    }
    for (const object of batch.items) {
      if (!object.visible) continue
      const part = object.children[0]
      const matrix = part.matrixWorld
      sphere.copy(geometry.boundingSphere).applyMatrix4(matrix)
      const onScreen = frustum.intersectsSphere(sphere)
      if (!onScreen) continue
      const distance = camera.position.distanceTo(sphere.center)
      const extent = sphere.radius*camera.projectionMatrix.elements[5]*innerHeight/distance
      const isSelected = selected===object
      const isSmall = isMap && extent<2.5
      if (isSmall) continue
      const useDetail = batch.isRock || isSelected || (!isMap && extent>82)
      if (useDetail) {
        appendInstance(detail,matrix)
        continue
      }
      scale.setScalar(sphere.radius*2.08)
      transform.compose(sphere.center,camera.quaternion,scale)
      appendInstance(batch.card,transform)
    }
    finishBatch(detail)
    if (batch.card) finishBatch(batch.card)
  }

  const update = (isMap,selected) => {
    transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(transform)
    for (const batch of batches.values()) updateBatch(batch,isMap,selected)
  }
  return {register,remove,update}
}
