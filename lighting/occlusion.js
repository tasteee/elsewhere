import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js'
import {addOpenOcclusion} from './materials.js'

// Baked ambient occlusion, stored per vertex.
// It runs on the CPU with short rays, so it needs no render
// targets and is safe on phones. Large faces are split first,
// so the shading can vary across them. The splitter halves one
// edge per pass, so it needs about twice as many passes as
// halvings.

const defaultSliceMs = 10
const originLift = .004
const goldenAngle = Math.PI*(3-Math.sqrt(5))
const tessellationPasses = 9

// Hands control back so frames keep drawing, without waiting
// a whole frame per slice.
const yieldToBrowser = () => {
  const hasScheduler = typeof globalThis.scheduler?.yield === 'function'
  if (hasScheduler) return globalThis.scheduler.yield()
  return new Promise(resolve => setTimeout(resolve,0))
}

// Cosine-weighted hemisphere: an even spiral on a disk,
// lifted onto the dome. Z points along the surface normal.
const createDirections = count => {
  const directions = []

  for (const sampleIndex of Array.from({length:count}).keys()) {
    const share = (sampleIndex+.5)/count
    const radius = Math.sqrt(share)
    const angle = sampleIndex*goldenAngle
    const x = radius*Math.cos(angle)
    const y = radius*Math.sin(angle)
    const z = Math.sqrt(1-share)
    directions.push(new T.Vector3(x,y,z))
  }

  return directions
}

// Safe to call again: a mesh that was already split is left alone.
export const prepareReceiver = (mesh,maxEdge) => {
  const wasPrepared = Boolean(mesh.userData.occluderGeometry)
  if (wasPrepared) return
  const source = mesh.geometry
  const modifier = new TessellateModifier(maxEdge,tessellationPasses)
  const dense = modifier.modify(source)
  addOpenOcclusion(dense)
  mesh.userData.occluderGeometry = source
  mesh.geometry = dense
  source.dispose()
}

const getOccluderSource = mesh => {
  const stored = mesh.userData.occluderGeometry
  if (stored) return stored
  return mesh.geometry
}

const getWorldPositions = mesh => {
  const source = getOccluderSource(mesh)
  const isIndexed = source.index !== null
  const flat = isIndexed ? source.toNonIndexed() : source
  const positions = flat.attributes.position.clone()
  positions.applyMatrix4(mesh.matrixWorld)
  return positions.array
}

const buildOccluder = meshes => {
  const parts = []

  for (const mesh of meshes) {
    const isSkipped = mesh.userData.skipOcclusion
    if (isSkipped) continue
    parts.push(getWorldPositions(mesh))
  }

  const totalLength = parts.reduce((sum,part) => sum+part.length,0)
  const merged = new Float32Array(totalLength)
  let offset = 0

  for (const part of parts) {
    merged.set(part,offset)
    offset += part.length
  }

  const geometry = new T.BufferGeometry()
  const vertexCount = totalLength/3
  const indices = Array.from({length:vertexCount}).keys()
  geometry.setAttribute('position',new T.BufferAttribute(merged,3))
  geometry.setIndex(Array.from(indices))
  return geometry
}

const upAxis = new T.Vector3(0,1,0)
const sideAxis = new T.Vector3(1,0,0)

const buildBasis = (normal,tangent,bitangent) => {
  const isNearlyVertical = Math.abs(normal.y) > .99
  const helper = isNearlyVertical ? sideAxis : upAxis
  tangent.crossVectors(helper,normal).normalize()
  bitangent.crossVectors(normal,tangent)
}

// One ray per direction. A hit close to the surface counts
// fully; a hit near the radius barely counts.
const measureVisibility = (context,origin,normal,turn) => {
  buildBasis(normal,context.tangent,context.bitangent)
  const cosine = Math.cos(turn)
  const sine = Math.sin(turn)
  let blocked = 0

  for (const direction of context.directions) {
    const turnedX = direction.x*cosine-direction.y*sine
    const turnedY = direction.x*sine+direction.y*cosine
    context.ray.direction.set(0,0,0)
    context.ray.direction.addScaledVector(context.tangent,turnedX)
    context.ray.direction.addScaledVector(context.bitangent,turnedY)
    context.ray.direction.addScaledVector(normal,direction.z)
    context.ray.origin.copy(origin).addScaledVector(normal,originLift)
    const hit = context.bvh.raycastFirst(context.ray,T.DoubleSide,context.near,context.radius)
    if (!hit) continue
    const nearness = 1-hit.distance/context.radius
    blocked += nearness*nearness
  }

  const visibility = 1-blocked/context.directions.length
  return Math.pow(Math.max(visibility,0),context.contrast)
}

// Split faces repeat each corner several times. Corners with
// the same position and normal share one answer.
const getVertexKey = (origin,normal) => {
  const place = `${origin.x.toFixed(4)},${origin.y.toFixed(4)},${origin.z.toFixed(4)}`
  const facing = `${normal.x.toFixed(2)},${normal.y.toFixed(2)},${normal.z.toFixed(2)}`
  return `${place}|${facing}`
}

const shouldStop = context => context.isCancelled?.() === true

const bakeMesh = async (mesh,context) => {
  const geometry = mesh.geometry
  const positions = geometry.attributes.position
  const normals = geometry.attributes.normal
  const output = geometry.attributes.bakedOcclusion
  const normalMatrix = new T.Matrix3().getNormalMatrix(mesh.matrixWorld)
  const origin = new T.Vector3()
  const normal = new T.Vector3()
  const answers = new Map()
  let sliceStart = performance.now()

  for (const vertexIndex of Array.from({length:positions.count}).keys()) {
    origin.fromBufferAttribute(positions,vertexIndex).applyMatrix4(mesh.matrixWorld)
    normal.fromBufferAttribute(normals,vertexIndex).applyMatrix3(normalMatrix).normalize()
    const key = getVertexKey(origin,normal)
    const known = answers.get(key)
    const isHidden = context.isHiddenFacing(normal)
    const turn = (answers.size*.618034%1)*Math.PI*2
    const measured = isHidden ? 1 : known
    const visibility = measured ?? measureVisibility(context,origin,normal,turn)
    answers.set(key,visibility)
    output.array[vertexIndex] = visibility
    context.doneVertices += 1
    const elapsed = performance.now()-sliceStart
    const isSliceFull = elapsed > context.sliceMs
    if (!isSliceFull) continue
    output.needsUpdate = true
    context.onProgress(context.doneVertices/context.totalVertices)
    await yieldToBrowser()
    sliceStart = performance.now()
    if (shouldStop(context)) return
  }

  output.needsUpdate = true
}

const isReceiver = mesh => {
  const isSkipped = mesh.userData.skipOcclusion
  const hasNormals = Boolean(mesh.geometry.attributes.normal)
  return !isSkipped && hasNormals
}

// Receivers get baked. options.occluders are extra meshes that
// block rays but are not baked (neighbors, a ground patch).
// options.sliceMs sets how long one slice may hold the thread.
// options.isCancelled is checked between slices.
export const bakeOcclusion = async (meshes,options,onProgress) => {
  const extraOccluders = options.occluders ?? []
  const occluder = buildOccluder([...meshes,...extraOccluders])
  const bvh = new MeshBVH(occluder)
  const receivers = meshes.filter(isReceiver)
  const totalVertices = receivers.reduce((sum,mesh) => sum+mesh.geometry.attributes.position.count,0)

  const context = {
    bvh,
    directions:createDirections(options.rays),
    radius:options.radius,
    near:options.near ?? 0,
    contrast:options.contrast,
    isHiddenFacing:options.isHiddenFacing ?? (() => false),
    ray:new T.Ray(),
    tangent:new T.Vector3(),
    bitangent:new T.Vector3(),
    doneVertices:0,
    totalVertices,
    onProgress,
    sliceMs:options.sliceMs ?? defaultSliceMs,
    isCancelled:options.isCancelled
  }

  for (const mesh of receivers) {
    if (shouldStop(context)) break
    await bakeMesh(mesh,context)
  }

  onProgress(1)
  return {vertices:totalVertices,triangles:occluder.index.count/3,wasCancelled:shouldStop(context)}
}
