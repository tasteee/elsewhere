import * as T from '../vendor/three-r187/three.core.js'
import {TessellateModifier} from '../vendor/three-r187/addons/modifiers/TessellateModifier.js'
import {bakeOcclusion} from './occlusion-kernel.js'

const cancelled = new Set()

const restoreMesh = item => {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(item.positions,3))
  if (item.normals) geometry.setAttribute('normal',new T.BufferAttribute(item.normals,3))
  if (item.indices) geometry.setIndex(new T.BufferAttribute(item.indices,1))
  const mesh = new T.Mesh(geometry)
  mesh.matrixWorld.fromArray(item.matrix)
  mesh.userData.skipOcclusion = item.skip
  if (item.normals) {
    const output = new Float32Array(item.positions.length/3).fill(1)
    geometry.setAttribute('bakedOcclusion',new T.BufferAttribute(output,1))
  }
  if (item.occluder) mesh.userData.occluderGeometry = restoreMesh(item.occluder).geometry
  return mesh
}

globalThis.onmessage = async event => {
  const task = event.data
  if (task.cancel) {
    cancelled.add(task.id)
    return
  }

  try {
    if (task.operation === 'split') {
      const source = new T.BufferGeometry()
      for (const attribute of task.geometry.attributes) {
        source.setAttribute(attribute.name,new T.BufferAttribute(attribute.array,attribute.itemSize))
      }
      if (task.geometry.index) source.setIndex(new T.BufferAttribute(task.geometry.index,1))
      const dense = new TessellateModifier(task.edge,9).modify(source)
      const attributes = Object.entries(dense.attributes).map(([name,value]) => ({name,array:value.array,itemSize:value.itemSize}))
      const transfers = attributes.map(attribute => attribute.array.buffer)
      globalThis.postMessage({id:task.id,attributes},transfers)
      return
    }
    const meshes = task.meshes.map(restoreMesh)
    const options = {
      ...task.options,occluders:task.blockers.map(restoreMesh),
      isCancelled:() => cancelled.has(task.id),
      isHiddenFacing:normal => normal.y < -.9
    }
    const result = await bakeOcclusion(meshes,options,() => {})
    const arrays = meshes.map(mesh => mesh.geometry.attributes.bakedOcclusion?.array ?? null)
    const transfers = arrays.filter(Boolean).map(array => array.buffer)
    globalThis.postMessage({id:task.id,result,arrays},transfers)
  } catch (error) {
    globalThis.postMessage({id:task.id,error:String(error.message)})
  } finally {
    cancelled.delete(task.id)
  }
}
