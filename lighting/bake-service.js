import * as T from 'three/webgpu'
import {bakeOcclusion,prepareReceiver} from './occlusion.js'
import {addOpenOcclusion} from './materials.js'

const copyAttribute = attribute => {
  if (!attribute) return null
  const values = new Float32Array(attribute.count*3)
  for (const index of Array.from({length:attribute.count}).keys()) {
    values[index*3] = attribute.getX(index)
    values[index*3+1] = attribute.getY(index)
    values[index*3+2] = attribute.getZ(index)
  }
  return values
}

const packGeometry = (mesh,geometry,transfers,includeNormals) => {
  const positions = copyAttribute(geometry.attributes.position)
  const normals = includeNormals ? copyAttribute(geometry.attributes.normal) : null
  const indices = geometry.index?.array.slice() ?? null
  for (const array of [positions,normals,indices]) {
    if (array) transfers.push(array.buffer)
  }
  return {positions,normals,indices,matrix:mesh.matrixWorld.toArray(),skip:mesh.userData.skipOcclusion}
}

const packMesh = (mesh,transfers,includeNormals) => {
  const item = packGeometry(mesh,mesh.geometry,transfers,includeNormals)
  const source = mesh.userData.occluderGeometry
  if (source) item.occluder = packGeometry(mesh,source,transfers,false)
  return item
}

export const createBakeService = () => {
  let worker = null
  let failed = false
  let sequence = 0

  const start = () => {
    if (failed || typeof Worker === 'undefined') return null
    if (worker) return worker
    worker = new Worker(new URL('./bake-worker.js',import.meta.url),{type:'module'})
    return worker
  }

  const request = (service,task,transfers,isCancelled) => new Promise((resolve,reject) => {
    const id = ++sequence
    const cleanup = () => {
      clearInterval(poll)
      service.removeEventListener('error',onError)
      service.removeEventListener('message',onMessage)
    }

    const onError = error => {
      cleanup()
      reject(error)
    }

    const onMessage = event => {
      const data = event.data
      if (data.id !== id) return
      cleanup()
      if (data.error) return reject(new Error(data.error))
      resolve(isCancelled() ? null : data)
    }

    const poll = setInterval(() => {
      if (!isCancelled()) return
      if (task.operation !== 'split') service.postMessage({id,cancel:true})
      cleanup()
      resolve(null)
    },32)

    service.addEventListener('error',onError)
    service.addEventListener('message',onMessage)
    try {
      service.postMessage({...task,id},transfers)
    } catch (error) {
      cleanup()
      reject(error)
    }
  })

  const runBake = async (service,meshes,options) => {
    const transfers = []
    const task = {
      meshes:meshes.map(mesh => packMesh(mesh,transfers,true)),
      blockers:options.occluders.map(mesh => packMesh(mesh,transfers,false)),
      options:{rays:options.rays,radius:options.radius,contrast:options.contrast,near:options.near,sliceMs:options.sliceMs}
    }
    const data = await request(service,task,transfers,options.isCancelled)
    if (!data || data.result.wasCancelled) return {wasCancelled:true}
    for (const [index,mesh] of meshes.entries()) {
      const values = data.arrays[index]
      if (!values) continue
      const baked = mesh.geometry.attributes.bakedOcclusion
      baked.array.set(values)
      baked.needsUpdate = true
    }
    return data.result
  }

  const stop = error => {
    console.warn('Ambient occlusion worker fell back to the main thread',error)
    worker?.terminate()
    worker = null
    failed = true
  }

  const prepare = async (mesh,edge,isCancelled) => {
    if (mesh.userData.occluderGeometry || isCancelled()) return
    const source = mesh.geometry
    const names = Object.keys(source.attributes)
    const transferable = names.every(name => ['position','normal','uv','uv1','color','bakedOcclusion'].includes(name))
    const hasMorphTargets = Object.keys(source.morphAttributes).length > 0
    if (!transferable || hasMorphTargets) return
    try {
      const service = start()
      if (!service) return prepareReceiver(mesh,edge)
      const attributes = names.filter(name => name !== 'bakedOcclusion').map(name => {
        const source = mesh.geometry.attributes[name]
        const array = new Float32Array(source.count*source.itemSize)
        for (const index of Array.from({length:source.count}).keys()) {
          for (const channel of Array.from({length:source.itemSize}).keys()) {
            array[index*source.itemSize+channel] = source.getComponent(index,channel)
          }
        }
        return {name,array,itemSize:source.itemSize}
      })
      const index = source.index?.array.slice() ?? null
      const transfers = attributes.map(attribute => attribute.array.buffer)
      if (index) transfers.push(index.buffer)
      const data = await request(service,{operation:'split',geometry:{attributes,index},edge},transfers,isCancelled)
      if (!data) return
      const dense = new T.BufferGeometry()
      for (const attribute of data.attributes) {
        dense.setAttribute(attribute.name,new T.BufferAttribute(attribute.array,attribute.itemSize))
      }
      addOpenOcclusion(dense)
      mesh.userData.occluderGeometry = source
      mesh.geometry = dense
      source.dispose()
    } catch (error) {
      stop(error)
      if (!isCancelled()) prepareReceiver(mesh,edge)
    }
  }

  const bake = async (meshes,options) => {
    try {
      const service = start()
      if (service) return await runBake(service,meshes,options)
    } catch (error) {
      stop(error)
    }
    return bakeOcclusion(meshes,options,() => {})
  }

  return {bake,prepare}
}
