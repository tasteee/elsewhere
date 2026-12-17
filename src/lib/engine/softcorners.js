import {createBakeService} from './lighting/bake-service.js'
import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {addOpenOcclusion,sharedUniforms} from './lighting/materials.js'
import {readBake,writeBake,pruneBakes,packOcclusion,unpackOcclusion} from './bakecache.js'
import {height} from './landscape.js'

// Soft corners for the game: darkening baked into model vertices
// wherever surfaces meet. Three kinds of bake:
//   objects  placed furniture, baked when placed or moved, with
//            nearby objects and the ground as blockers
//   house    walls, floors and roofs, baked after the house changes
//   shared   one bake per plant model (instanced, so every copy shares it)
// Everything runs in short slices so frames keep drawing, and
// finished bakes are cached by signature (see bakecache.js).

const bakeVersion = 'v6'
const reach = .55
const settleMs = 700
const houseSettleMs = 1500
const houseEdge = .4
// Hits closer than this are ignored, so ridges in the siding
// do not shade each other into streaks.
const nearLimit = .05
const vertexLimit = 40000
const checkEveryFrames = 12
const groundLimit = 80

const hashText = text => {
  let first = 0xdeadbeef
  let second = 0x41c6ce57
  for (const index of Array.from({length:text.length}).keys()) {
    const code = text.charCodeAt(index)
    first = Math.imul(first^code,2654435761)
    second = Math.imul(second^code,1597334677)
  }
  first = Math.imul(first^(first>>>16),2246822507)^Math.imul(second^(second>>>13),3266489909)
  second = Math.imul(second^(second>>>16),2246822507)^Math.imul(first^(first>>>13),3266489909)
  const combined = 4294967296*(2097151&second)+(first>>>0)
  return combined.toString(36)
}

const round = (value,places) => value.toFixed(places)

const isUnderside = normal => normal.y < -.9

const getReceivers = root => {
  const meshes = []
  root.traverse(part => {
    const isReceiver = part.isMesh && part.userData.softCorners === true
    if (isReceiver) meshes.push(part)
  })
  return meshes
}

// A flat-shaded patch of terrain, used only to block rays, so
// objects get contact shading where they meet the ground.
const createGroundPatch = (box,margin) => {
  const west = box.min.x-margin
  const east = box.max.x+margin
  const north = box.min.z-margin
  const south = box.max.z+margin
  const columns = Math.min(groundLimit,Math.max(2,Math.ceil((east-west)/.5)))
  const rows = Math.min(groundLimit,Math.max(2,Math.ceil((south-north)/.5)))
  const positions = new Float32Array((columns+1)*(rows+1)*3)
  const indices = []

  for (const row of Array.from({length:rows+1}).keys()) {
    for (const column of Array.from({length:columns+1}).keys()) {
      const x = west+(east-west)*column/columns
      const z = north+(south-north)*row/rows
      const at = (row*(columns+1)+column)*3
      positions.set([x,height(x,z)-.02,z],at)
    }
  }

  for (const row of Array.from({length:rows}).keys()) {
    for (const column of Array.from({length:columns}).keys()) {
      const a = row*(columns+1)+column
      const b = a+1
      const c = a+columns+1
      const d = c+1
      indices.push(a,c,b,b,c,d)
    }
  }

  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(positions,3))
  geometry.setIndex(indices)
  const mesh = new T.Mesh(geometry)
  mesh.userData.skipOcclusion = false
  mesh.updateMatrixWorld(true)
  return mesh
}

// Plants are baked at their own origin, standing on flat ground.
const createFlatGround = (box,margin) => {
  const half = Math.max(box.max.x-box.min.x,box.max.z-box.min.z)/2+margin
  const geometry = new T.PlaneGeometry(half*2,half*2)
  geometry.rotateX(-Math.PI/2)
  geometry.translate((box.min.x+box.max.x)/2,-.02,(box.min.z+box.max.z)/2)
  const mesh = new T.Mesh(geometry)
  mesh.updateMatrixWorld(true)
  return mesh
}

const getMeshBounds = mesh => new T.Box3().setFromObject(mesh)

const getGroupBounds = meshes => {
  const box = new T.Box3()
  for (const mesh of meshes) box.union(getMeshBounds(mesh))
  return box
}

export const createSoftCorners = game => {
  const settings = game.settings
  const sliceMs = game.isMobile ? 3 : 5
  const tessellationEdge = settings.tessellationEdge*1.3
  const rays = settings.occlusionRays
  const queue = []
  const bakeService = createBakeService()
  const tracked = new Set()
  const stats = {lastError:'',baked:0,cached:0,vertices:0,milliseconds:0,cachedMilliseconds:0,pending:0,isRunning:false}
  let running = null
  let houseRoot = null
  let houseSignature = ''
  let houseTimer = 0
  let frameCount = 0
  let hasPruned = false

  sharedUniforms.bakedStrength.value = 1

  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))

  const wasCancelled = job => job.cancelled === true || job.isStale?.() === true

  // ---- one job: prepare, try the cache, otherwise bake -------------

  const canTessellate = mesh => {
    const isMultiMaterial = Array.isArray(mesh.material)
    return !isMultiMaterial && mesh.geometry.groups.length === 0
  }

  const prepareMeshes = async (job,meshes) => {
    for (const mesh of meshes) {
      if (wasCancelled(job)) return
      const isSmallEnough = mesh.geometry.attributes.position.count < vertexLimit
      const shouldSplit = canTessellate(mesh) && job.shouldTessellate && isSmallEnough
      const edge = job.edge ?? tessellationEdge
      if (shouldSplit) await bakeService.prepare(mesh,edge,() => wasCancelled(job))
      const hasAttribute = Boolean(mesh.geometry.attributes.bakedOcclusion)
      if (!hasAttribute) addOpenOcclusion(mesh.geometry)
      await nextFrame()
    }
  }

  const applyCached = (meshes,cached) => {
    const arrays = cached.arrays
    const sameCount = arrays.length === meshes.length
    if (!sameCount) return false
    const sameSizes = meshes.every((mesh,index) => mesh.geometry.attributes.bakedOcclusion.array.length === arrays[index].length)
    if (!sameSizes) return false

    for (const [index,mesh] of meshes.entries()) {
      const attribute = mesh.geometry.attributes.bakedOcclusion
      unpackOcclusion(arrays[index],attribute.array)
      attribute.needsUpdate = true
    }

    return true
  }

  const storeBake = (job,meshes) => {
    const arrays = meshes.map(mesh => packOcclusion(mesh.geometry.attributes.bakedOcclusion.array))
    writeBake(job.signature,arrays)
  }

  const runJob = async job => {
    const meshes = job.getMeshes()
    const hasMeshes = meshes.length > 0
    if (!hasMeshes) return
    const lookupStart = performance.now()
    await prepareMeshes(job,meshes)
    if (wasCancelled(job)) return job.onCancel?.()
    const cached = await readBake(job.signature)
    if (wasCancelled(job)) return job.onCancel?.()
    const hasCached = cached !== null
    const wasApplied = hasCached && applyCached(meshes,cached)

    if (wasApplied) {
      stats.cached += 1
      stats.cachedMilliseconds += performance.now()-lookupStart
      job.onDone?.()
      return
    }

    const box = getGroupBounds(meshes)
    const ground = job.makeGround(box,reach+.3)
    const neighbors = job.getNeighbors?.() ?? []
    const start = performance.now()

    const result = await bakeService.bake(meshes,{
      rays,
      radius:reach,
      contrast:1.25,
      near:nearLimit,
      sliceMs,
      occluders:[ground,...neighbors],
      isHiddenFacing:isUnderside,
      isCancelled:() => wasCancelled(job)
    })

    ground.geometry.dispose()
    if (result.wasCancelled) {
      job.onCancel?.()
      return
    }
    stats.baked += 1
    stats.vertices += result.vertices
    stats.milliseconds += performance.now()-start
    storeBake(job,meshes)
    job.onDone?.()
  }

  const pickNext = () => {
    const camera = game.camera.position
    queue.sort((first,second) => first.getDistance(camera)-second.getDistance(camera))
    return queue.shift()
  }

  const drain = async () => {
    if (stats.isRunning) return
    stats.isRunning = true

    while (queue.length > 0) {
      running = pickNext()
      stats.pending = queue.length+1

      try {
        await runJob(running)
      } catch (error) {
        stats.lastError = String(error?.message ?? error)
        console.warn('Soft corners skipped a job',error)
      }

      running = null
      await nextFrame()
    }

    stats.pending = 0
    stats.isRunning = false

    if (!hasPruned) {
      hasPruned = true
      pruneBakes()
    }
  }

  const enqueue = job => {
    const sameId = existing => existing.id === job.id
    const queuedIndex = queue.findIndex(sameId)
    if (queuedIndex >= 0) queue.splice(queuedIndex,1)
    const isRunningSame = running && running.id === job.id
    if (isRunningSame) running.cancelled = true
    queue.push(job)
    stats.pending = queue.length+(running ? 1 : 0)
    drain()
  }

  // ---- placed objects ------------------------------------------------

  const getObjectKey = object => [
    round(object.position.x,2),round(object.position.y,2),round(object.position.z,2),
    round(object.rotation.y,3),round(object.scale.x,3)
  ].join(',')

  const getObjectName = object => object.userData.record?.asset?.model ?? object.userData.record?.asset?.id ?? 'object'

  const getNeighborObjects = object => {
    const meshes = getReceivers(object)
    if (meshes.length === 0) return []
    const box = getGroupBounds(meshes).expandByScalar(reach)
    const found = []

    for (const other of tracked) {
      const isSelf = other === object
      if (isSelf || !other.parent) continue
      const otherMeshes = getReceivers(other)
      const otherBox = getGroupBounds(otherMeshes)
      if (box.intersectsBox(otherBox)) found.push(other)
    }

    return found
  }

  // Walls are thin boards with hundreds of faces. Baking them
// gave streaks and cost a lot, so only floors are baked, and
// each wall counts as a plain box when it blocks light.
const buildWallBlocker = root => {
  const boxes = []
  for (const part of root.children) {
    if (!part.userData.isWall) continue
    const bounds = getMeshBounds(part)
    const size = bounds.getSize(new T.Vector3())
    const center = bounds.getCenter(new T.Vector3())
    const box = new T.BoxGeometry(size.x,size.y,size.z)
    box.translate(center.x,center.y,center.z)
    boxes.push(box)
  }
  if (boxes.length === 0) return []
  const merged = mergeGeometries(boxes)
  for (const box of boxes) box.dispose()
  const blocker = new T.Mesh(merged)
  blocker.updateMatrixWorld(true)
  return [blocker]
}

const getHouseNeighbors = box => {
  if (!houseRoot) return []
  const near = box.clone().expandByScalar(reach)
  const found = []
  for (const part of houseRoot.children) {
    const partBounds = getMeshBounds(part)
    const isNear = near.intersectsBox(partBounds)
    if (!isNear) continue
    const isFloor = part.userData.softCorners === true
    if (isFloor) found.push(part)
    if (isFloor) continue
    const size = partBounds.getSize(new T.Vector3())
    const center = partBounds.getCenter(new T.Vector3())
    const blockGeometry = new T.BoxGeometry(size.x,size.y,size.z)
    blockGeometry.translate(center.x,center.y,center.z)
    const block = new T.Mesh(blockGeometry)
    block.updateMatrixWorld(true)
    found.push(block)
  }
  return found
}

const bakeObject = object => {
    const record = object.userData.record
    const neighbors = getNeighborObjects(object)
    const meshes = getReceivers(object)
    const box = getGroupBounds(meshes)
    const houseParts = getHouseNeighbors(box)
    const touchesHouse = houseParts.length > 0
    const neighborKeys = neighbors.map(other => getObjectName(other)+'@'+getObjectKey(other)).sort()
    const houseKey = touchesHouse ? houseSignature : 'open'

    const signature = hashText([
      'object',bakeVersion,getObjectName(object),getObjectKey(object),rays,tessellationEdge,
      neighborKeys.join('|'),houseKey,record?.storey ?? 0
    ].join(';'))

    const objectKey = getObjectKey(object)
    const neighborIds = neighbors.map(other => other.userData.record?.uid)
    const hasMoved = object.userData.lastOcclusionTransform !== objectKey
    const previousNeighbors = object.userData.neighborIds ?? []
    const affectedNeighbors = [...previousNeighbors,...neighborIds]
    // Only a transform change affects the shading of nearby objects.
    if (hasMoved) queueNeighbors(affectedNeighbors)
    object.userData.lastOcclusionTransform = objectKey
    object.userData.bakedKey = objectKey
    object.userData.neighborIds = neighborIds

    enqueue({
      id:'object:'+record?.uid,
      isStale:() => !object.parent || getObjectKey(object) !== objectKey,
      onCancel:() => {
        if (object.userData.bakedKey === objectKey) object.userData.bakedKey = undefined
      },
      signature,
      shouldTessellate:true,
      getMeshes:() => getReceivers(object),
      getNeighbors:() => [
        ...neighbors.flatMap(other => getReceivers(other)),
        ...getHouseNeighbors(getGroupBounds(getReceivers(object)))
      ],
      makeGround:createGroundPatch,
      getDistance:camera => object.position.distanceTo(camera)
    })
  }

  // Gives each placed copy its own geometry, so each can hold its
  // own bake. Call once, right after a model is cloned for placing.
  const prepareObject = object => {
    object.traverse(part => {
      const materials = Array.isArray(part.material) ? part.material : [part.material]
      const hasReceivers = materials.some(material => material?.userData?.softCorners === true)
      const canBake = part.isMesh && hasReceivers
      if (!canBake) return
      part.geometry = part.geometry.clone()
      addOpenOcclusion(part.geometry)
      part.userData.softCorners = true
    })
    const hasReceivers = getReceivers(object).length > 0
    if (hasReceivers) tracked.add(object)
  }

  const queueNeighbors = ids => {
    for (const other of tracked) {
      const uid = other.userData.record?.uid
      const isListed = ids.includes(uid)
      if (isListed) other.userData.bakedKey = undefined
    }
  }

  // Called every frame; looks for placed objects that settled in a
  // new spot and bakes them. Waiting for them to settle keeps
  // dragging from starting a bake per frame.
  const update = now => {
    frameCount += 1
    const isCheckFrame = frameCount%checkEveryFrames === 0
    if (!isCheckFrame) return

    for (const object of tracked) {
      const wasRemoved = !object.parent
      if (wasRemoved) {
        queueNeighbors(object.userData.neighborIds ?? [])
        tracked.delete(object)
        continue
      }

      if (!object.visible) continue
      const key = getObjectKey(object)
      const isBaked = object.userData.bakedKey === key
      if (isBaked) continue
      const isNewSpot = object.userData.pendingKey !== key
      if (isNewSpot) {
        object.userData.pendingKey = key
        object.userData.pendingSince = now
        continue
      }
      const hasSettled = now-object.userData.pendingSince > settleMs
      if (!hasSettled) continue
      bakeObject(object)
    }
  }

  // ---- houses ----------------------------------------------------------

  const setHouseRoot = root => {
    houseRoot = root
  }

  const cancelHouse = () => {
    clearTimeout(houseTimer)
    houseTimer = 0
    const isRunningHouse = running && running.id === 'house'
    if (isRunningHouse) running.cancelled = true
    const queuedIndex = queue.findIndex(job => job.id === 'house')
    if (queuedIndex >= 0) queue.splice(queuedIndex,1)
  }

  const startHouseBake = root => {
    const meshes = root.children.filter(part => part.isMesh && part.userData.softCorners === true)
    if (meshes.length === 0) return
    const signature = hashText(['house',bakeVersion,houseSignature,rays,houseEdge].join(';'))

    enqueue({
      id:'house',
      edge:houseEdge,
      signature,
      shouldTessellate:true,
      getMeshes:() => root.children.filter(part => part.isMesh && part.userData.softCorners === true),
      getNeighbors:() => buildWallBlocker(root),
      makeGround:createGroundPatch,
      getDistance:camera => root.position.distanceTo(camera)+meshes.length*0,
      onDone:() => {
        for (const object of tracked) object.userData.bakedKey = undefined
      }
    })
  }

  // Called after every house rebuild. Waits for editing to settle.
  // `openings` describes door and window cutouts, which change wall geometry without changing the state.
  const bakeHouse = (root,state,openings = '') => {
    houseRoot = root
    houseSignature = hashText(JSON.stringify([state.walls,state.floors,state.stairs,state.supports,state.storeys,openings]))
    cancelHouse()
    houseTimer = setTimeout(() => {
      houseTimer = 0
      startHouseBake(root)
    },houseSettleMs)
  }

  // ---- shared plant geometry ---------------------------------------

  const bakeShared = (geometry,name,onDone) => {
    addOpenOcclusion(geometry)
    const mesh = new T.Mesh(geometry)
    mesh.userData.softCorners = true
    mesh.updateMatrixWorld(true)
    const signature = hashText(['shared',bakeVersion,name,rays,geometry.attributes.position.count].join(';'))

    enqueue({
      id:'shared:'+name,
      signature,
      shouldTessellate:false,
      getMeshes:() => [mesh],
      makeGround:createFlatGround,
      getDistance:() => 0,
      onDone
    })
  }

  const hasPendingBakes = () => {
    if (houseTimer || stats.isRunning) return true

    for (const object of tracked) {
      const isDirty = object.parent && object.visible && object.userData.bakedKey !== getObjectKey(object)
      if (isDirty) return true
    }

    return false
  }

  return {prepareObject,update,bakeHouse,cancelHouse,setHouseRoot,bakeShared,hasPendingBakes,stats}
}
