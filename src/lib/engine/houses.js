import * as T from 'three/webgpu'
import {analyze,key,tile,story,neighbors} from './plan.js'
import {makeWall,makeFloor,makeSteps,makeDoor,makeRoofs,makeDeck,makeRailing,wallInfo,getWallColor} from './house-art.js'
import {height} from './landscape.js'

const selectionMaterial = new T.MeshBasicMaterial({color:0xb8ff59,transparent:true,opacity:.42,depthWrite:false})
const outline = new T.BoxGeometry(2.02,3.23,.42)
const deckOutline = new T.BoxGeometry(2.04,.24,2.04)
const railOutline = new T.BoxGeometry(2.04,1.16,.32)
// Height factor of a lowered wall, shared by Cutaway and Walls Down.
const stubFactor = .16
// Below this an opening bay swaps to its stub and drops its glass and door.
const openingSwapFactor = .3
const getTile = (x,z,f) => tile(Math.floor(x/2),Math.floor(z/2),f)

const barrier = (x,z,width,depth,bottom,top,padding=.29) => {
  const touches = (east,south) => {
    const inside = Math.abs(x-east)<width/2+padding && Math.abs(z-south)<depth/2+padding
    return inside
  }
  return {bottom,top,touches}
}

export const createHouses = game => {
  const root = new T.Group()
  game.scene.add(root)
  const wallMeshes = new Map()
  const deckMeshes = new Map()
  const deckLevels = new Map()
  const railMeshes = new Map()
  const floors = []
  const lightWalls = []
  const roofs = []
  const entries = []
  const solids = []
  const windows = []
  const steps = []
  const world = game.world
  let plan = analyze([])
  let inside = null
  let lastMask = ''
  let selected = new Set()

  const add = (mesh,owner,f) => {
    mesh.userData.owner = owner
    mesh.userData.floor = f
    root.add(mesh)
    return mesh
  }

  const addStairs = (start,dx,dz,rise,length,n,width,owner) => {
    const mesh = makeSteps(start,dx,dz,rise,length,n,width)
    add(mesh,owner,0)
    const run = length/n
    for (const index of Array.from({length:n}).keys()) {
      const x = start.x+dx*run*(index+.5)
      const z = start.z+dz*run*(index+.5)
      const w = dx ? run : width
      const d = dx ? width : run
      const y = start.y+rise*(index+1)/n
      const step = barrier(x,z,w,d,start.y,y,.002)
      steps.push(step)
      solids.push(step)
    }
  }

  const addEntry = (edge,info) => {
    const port = edge.port
    const mesh = makeDoor(port,info)
    mesh.userData.id = key(edge)
    add(mesh,info.owner,edge.f)
    const {x,z} = mesh.position
    const width = port.n*2-.28
    const w = edge.v ? .18 : width
    const d = edge.v ? width : .18
    const block = barrier(x,z,w,d,info.y,info.y+2.72)
    const leaves = []
    const isPair = port.style==='Double'
    const isSwing = port.kind==='door'
    if (isSwing) {
      const span = port.n*2-.33
      const half = span/2
      const leaf = isPair ? half : span
      mesh.geometry.translate(leaf/2,0,0)
      mesh.translateX(-half)
      leaves.push(mesh)
      if (isPair) {
        const other = mesh.clone()
        other.translateX(span)
        other.scale.x = -1
        add(other,info.owner,edge.f)
        leaves.push(other)
      }
    }
    const entry = {mesh,leaves,x,z,block,info,port,edge,open:port.previewOpen === true,progress:0}
    entries.push(entry)
    solids.push({...block,touches:(x,z)=>!entry.open && block.touches(x,z)})
    const exterior = info.front !== info.back
    const raised = exterior && edge.f===0 && edge.lift>0
    if (!raised) return
    const dx = edge.v ? -info.outside : 0
    const dz = edge.v ? 0 : info.outside
    const length = Math.max(1,edge.lift*1.55)
    const east = x+dx*length
    const south = z+dz*length
    const start = new T.Vector3(east,height(east,south),south)
    const rise = info.y-start.y
    if (rise<=0) return
    const count = Math.ceil(rise/.2)
    addStairs(start,-dx,-dz,rise,length,count,width,info.owner)
  }

  const addWall = (edge,priorFactors) => {
    const info = wallInfo(edge,plan)
    const wall = makeWall(edge,info)
    const mesh = wall.mesh
    add(mesh,info.owner,edge.f)
    const id = key(edge)
    wallMeshes.set(id,mesh)
    mesh.userData.isWall = true
    mesh.userData.openingId = edge.port?.id
    mesh.userData.fullGeometry = mesh.geometry
    mesh.userData.stubGeometry = wall.stub
    mesh.userData.glass = wall.glass
    // A wall that survives an edit keeps its height. A new one has none
    // yet, so the next update places it directly at its target.
    const priorFactor = priorFactors.get(id)
    mesh.userData.isNew = priorFactor === undefined
    mesh.scale.y = priorFactor ?? 1
    const cells = neighbors(edge).map(tileId => plan.rooms.get(tileId))
    const [front,back] = cells
    const axis = edge.v ? 'x' : 'z'
    const along = edge.v ? 'z' : 'x'
    const wallH = edge.wallHeight === 'Half' && !edge.port ? 1.25 : story
    lightWalls.push({id,axis,along,position:info[axis],center:info[along],bottom:info.y,top:info.y+wallH,front,back,port:edge.port,color:getWallColor(edge.inner)})
    const mark = new T.Mesh(outline,selectionMaterial)
    mark.position.y = wallH * .5
    mark.scale.y = wallH / story
    mark.visible = false
    mesh.add(mark)
    if (wall.glass) mesh.add(wall.glass)
    const {x,y,z} = info
    const isWindow = edge.port && edge.port.kind==='window'
    if (isWindow) {
      const outwardX = edge.v ? -info.outside : 0
      const outwardZ = edge.v ? 0 : info.outside
      windows.push({x,y:y+1.6,z,outwardX,outwardZ,owner:info.owner,floor:edge.f,room:front?.room ?? back?.room,glow:wall.glow})
    }
    const door = edge.port && edge.port.kind!=='window'
    const w = edge.v ? .2 : 2
    const d = edge.v ? 2 : .2
    if (!door) {
      solids.push(barrier(x,z,w,d,y,y+wallH))
      return
    }
    solids.push(barrier(x,z,w,d,y+2.72,y+story))
    if (edge.port.index===0) addEntry(edge,info)
  }

  const anchorObject = object => {
    const record = object.userData.record
    const floor = record.storey || 0
    const room = plan.rooms.get(getTile(record.x,record.z,floor))
    const deckY = deckLevels.get(getTile(record.x,record.z,floor))
    const isOriginal = record.lift===undefined
    const shouldHide = Boolean(room && isOriginal)
    object.userData.suppressed = shouldHide
    object.visible = !shouldHide
    const base = room?.y ?? deckY ?? height(record.x,record.z)
    object.position.y = base+(record.lift || 0)
    delete object.userData.pickBounds
  }

  const rebuild = state => {
    root.traverse(part => {
      if (part.material?.isMeshPhysicalNodeMaterial) part.material.dispose()
      part.geometry?.dispose()
      part.userData.fullGeometry?.dispose()
      part.userData.stubGeometry?.dispose()
    })
    const priorFactors = new Map()
    for (const [id,mesh] of wallMeshes) {
      if (!mesh.userData.isNew) priorFactors.set(id,mesh.scale.y)
    }
    root.clear()
    wallMeshes.clear()
    deckMeshes.clear()
    deckLevels.clear()
    railMeshes.clear()
    for (const list of [floors,roofs,entries,solids,steps,windows,lightWalls]) list.length = 0
    plan = analyze(state.walls)
    const deckList = state.decks ?? []
    const deckSet = new Set(deckList.map(d => tile(d.x, d.z, d.f || 0)))
    for (const deck of deckList) {
      const f = deck.f || 0
      const y = deck.base + (deck.lift || 0) + story * f
      deckLevels.set(tile(deck.x, deck.z, f), y)
    }
    for (const object of game.objects.values()) anchorObject(object)
    lastMask = ''
    for (const edge of state.walls) addWall(edge,priorFactors)
    const holes = new Set(state.holes ?? [])
    for (const stair of state.stairs) {
      const cell = plan.rooms.get(tile(stair.x,stair.z))
      if (!cell) continue
      const {x,z,dx,dz} = stair
      holes.add(tile(x,z,1))
      holes.add(tile(x+dx,z+dz,1))
      const start = new T.Vector3(2*x+1-dx,cell.y,2*z+1-dz)
      addStairs(start,dx,dz,story,4,16,1.84,cell.owner)
    }
    const covers = new Map()
    for (const [id,cell] of plan.rooms) {
      const group = plan.groups[cell.owner]
      const hole = holes.has(id)
      const config = group.find(edge => edge.f === cell.f) ?? group[0]
      const mesh = makeFloor(cell,config,hole)
      add(mesh,cell.owner,cell.f)
      if (!hole) {
        floors.push(mesh)
        const bottom = cell.f ? cell.y-.17 : cell.y-group[0].lift-.15
        const floor = barrier(cell.x*2+1,cell.z*2+1,2,2,bottom,cell.y,.001)
        solids.push(floor)
      }
      const covered = !cell.f && plan.rooms.has(tile(cell.x,cell.z,1))
      if (covered) continue
      const layer = cell.owner*2+cell.f
      if (!covers.has(layer)) covers.set(layer,[])
      covers.get(layer).push(cell)
    }
    for (const list of covers.values()) {
      const cell = list[0]
      const firstEdge = plan.groups[cell.owner][0]
      const style = firstEdge.roof || 'Gable'
      for (const roof of makeRoofs(list,style,firstEdge.roofColor || null)) {
        add(roof,cell.owner,cell.f)
        roofs.push(roof)
      }
    }
    // Build open decks and covered porches
    const porchCovers = new Map()
    for (const deck of deckList) {
      const f = deck.f || 0
      const id = tile(deck.x, deck.z, f)
      const y = deckLevels.get(id)
      const mesh = makeDeck(deck, deckSet)
      mesh.userData.deckId = id
      mesh.userData.isDeck = true
      add(mesh, -1, f)
      const mark = new T.Mesh(deckOutline, selectionMaterial)
      mark.position.y = 0.04
      mark.visible = false
      mesh.add(mark)
      deckMeshes.set(id, mesh)
      floors.push(mesh)
      const bottom = f ? y - .18 : y - (deck.lift || 0) - .25
      solids.push(barrier(deck.x * 2 + 1, deck.z * 2 + 1, 2, 2, bottom, y, .001))
      // Optional entry steps on raised ground-floor decks
      if (!f && deck.steps && (deck.lift || 0) > 0.2) {
        const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]]
        for (const [dx, dz] of dirs) {
          const adj = tile(deck.x + dx, deck.z + dz, 0)
          if (deckSet.has(adj) || plan.rooms.has(adj)) continue
          const sx = deck.x * 2 + 1 + dx
          const sz = deck.z * 2 + 1 + dz
          const length = Math.max(1, (deck.lift || 0) * 1.55)
          const east = sx + dx * length
          const south = sz + dz * length
          const start = new T.Vector3(east, height(east, south), south)
          const rise = y - start.y
          if (rise > 0.12) {
            addStairs(start, -dx, -dz, rise, length, Math.ceil(rise / .2), 1.8, -1)
          }
          break
        }
      }
      if (deck.covered) {
        const keyGroup = `${f}/${deck.roof || 'Flat'}/${deck.roofColor || ''}/${Math.round(y * 10)}`
        if (!porchCovers.has(keyGroup)) porchCovers.set(keyGroup, { style: deck.roof || 'Flat', color: deck.roofColor || null, f, cells: [] })
        porchCovers.get(keyGroup).cells.push({ x: deck.x, z: deck.z, f, y })
      }
    }
    for (const group of porchCovers.values()) {
      for (const roof of makeRoofs(group.cells, group.style, group.color)) {
        add(roof, -1, group.f)
        roofs.push(roof)
      }
    }
    // Build railings and garden fences
    for (const item of (state.railings ?? [])) {
      const id = key(item)
      const f = item.f || 0
      const [nA, nB] = neighbors(item)
      const deckOrRoomY =
        plan.rooms.get(nA)?.y ??
        plan.rooms.get(nB)?.y ??
        deckLevels.get(nA) ??
        deckLevels.get(nB) ??
        null
      const mesh = makeRailing(item, item.kind === 'fence' ? null : deckOrRoomY)
      mesh.userData.railId = id
      mesh.userData.isRailing = true
      add(mesh, -1, f)
      const mark = new T.Mesh(railOutline, selectionMaterial)
      mark.position.y = 0.56
      mark.visible = false
      mesh.add(mark)
      railMeshes.set(id, mesh)
      const w = item.v ? .22 : 2
      const d = item.v ? 2 : .22
      const y = mesh.position.y
      solids.push(barrier(mesh.position.x, mesh.position.z, w, d, y, y + 1.15))
    }
    root.updateMatrixWorld(true)
    game.dirty()
    game.softCorners?.bakeHouse(root,state)
    return plan
  }

  const highlight = (ids, deckIds = null, railIds = null) => {
    selected = ids
    for (const [id,mesh] of wallMeshes) mesh.children[0].visible = selected.has(id)
    for (const [id,mesh] of deckMeshes) mesh.children[0].visible = Boolean(deckIds?.has(id))
    for (const [id,mesh] of railMeshes) mesh.children[0].visible = Boolean(railIds?.has(id))
  }

  const pickDeck = (ray, f) => {
    const candidates = [...deckMeshes.values()].filter(mesh => mesh.userData.floor === f && mesh.visible)
    const hit = ray.intersectObjects(candidates, false)[0]
    return hit?.object?.userData?.deckId ?? null
  }

  const pickRailing = (ray, f) => {
    const candidates = [...railMeshes.values()].filter(mesh => mesh.userData.floor === f && mesh.visible)
    const hit = ray.intersectObjects(candidates, false)[0]
    return hit?.object?.userData?.railId ?? null
  }

  const pick = (ray,f) => {
    const candidates = [...wallMeshes.values()]
    for (const entry of entries) {
      candidates.push(entry.mesh)
      const other = entry.leaves[1]
      if (other) candidates.push(other)
    }
    const available = candidates.filter(mesh=>mesh.userData.floor===f && mesh.visible)
    const hit = ray.intersectObjects(available,false)[0]
    if (!hit) return
    const id = hit.object.userData.id
    const first = wallMeshes.get(id)
    const isWall = first===hit.object
    if (isWall) return id
    const entry = entries.find(item=>item.mesh.userData.id===id)
    const section = {...entry.edge}
    const point = section.v ? hit.point.z : hit.point.x
    const axis = section.v ? 'z' : 'x'
    section[axis] = Math.floor(point/2)
    const target = key(section)
    return target
  }

  const locate = position => {
    const first = plan.rooms.get(getTile(position.x,position.z,0))
    const second = plan.rooms.get(getTile(position.x,position.z,1))
    const upstairs = second && position.y >= second.y-.42
    const cell = upstairs ? second : first
    if (!cell) return null
    const within = position.y>=cell.y-.32 && position.y<cell.y+story-.1
    return within ? cell : null
  }

  const getLightWalls = () => lightWalls
  const isLightOpening = wall => {
    if (!wall.port || wall.port.kind === 'window') return false
    return entries.some(item => item.port.id === wall.port.id && item.open)
  }

  const isLightBlocked = (from,to,blocksWindows = false) => {
    for (const wall of lightWalls) {
      const start = from[wall.axis]-wall.position
      const finish = to[wall.axis]-wall.position
      if (start*finish >= 0) continue
      const share = start/(start-finish)
      const along = T.MathUtils.lerp(from[wall.along],to[wall.along],share)
      if (Math.abs(along-wall.center) > 1) continue
      const y = T.MathUtils.lerp(from.y,to.y,share)
      if (y < wall.bottom || y > wall.top) continue
      const window = wall.port?.kind === 'window'
      const isPane = window && y > wall.bottom+.83 && y < wall.bottom+2.75
      if (isPane && !blocksWindows) continue
      const isDoor = isLightOpening(wall) && y < wall.bottom+2.7
      if (isDoor) continue
      return true
    }

    return false
  }

  const floorAt = (x,z,f) => {
    const t = getTile(x,z,f)
    const room = plan.rooms.get(t)
    if (room) return room.y
    return deckLevels.get(t)
  }

  // Doors can be tapped directly. The nearest hit wins.
  const pickDoor = raycaster => {
    const leaves = entries.flatMap(entry => entry.leaves.length ? entry.leaves : [entry.mesh])
    const visible = leaves.filter(leaf => leaf.visible)
    const hit = raycaster.intersectObjects(visible,false)[0]
    if (!hit) return null
    const entry = entries.find(item => item.mesh === hit.object || item.leaves.includes(hit.object))
    if (!entry) return null
    return {entry,distance:hit.distance,point:hit.point}
  }

  const toggleDoor = entry => {
    const feet = game.avatar.position
    const isInDoorway = entry.open && entry.block.touches(feet.x,feet.z)
    if (isInDoorway) return game.toast('Step clear to close')
    entry.open = !entry.open
  }

  const update = (dt,mode,f,preview,center,isOverview=false,wallView='Cutaway') => {
    const player = game.avatar.position
    const playing = mode==='play'
    inside = playing && !isOverview ? locate(player) : null
    const level = inside?.f ?? f
    const isVisibleOnFloor = mesh => {
      const allowed = !inside || mesh.userData.owner===inside.owner
      const visibleFloor = mesh.userData.floor<=level
      return !isOverview && allowed && (visibleFloor || playing && !inside || preview)
    }
    const mask = [mode,isOverview,level,inside?.owner,preview,game.objects.size].join('/')
    const changed = mask!==lastMask
    if (changed) {
      lastMask = mask
      const exterior = !inside
      for (const mesh of world) mesh.visible = exterior
      for (const obj of game.objects.values()) {
        if (obj.userData.suppressed) continue
        const cell = locate(obj.position)
        if (isOverview) {
          const isLarge = obj.userData.span>=3
          obj.visible = !cell && Boolean(obj.userData.batch || isLarge)
          continue
        }
        const same = cell?.owner===inside?.owner && cell?.f===level
        obj.visible = exterior ? (playing || !cell || cell.f===level) : same
      }
      for (const mesh of root.children) mesh.visible = isVisibleOnFloor(mesh)
      for (const roof of roofs) roof.visible = playing ? exterior : preview
    }
    if (isOverview) return
    const targetPoint = playing ? player : center
    const cut = playing ? Boolean(inside) : wallView === 'Cutaway'
    const down = !playing && wallView === 'Down'
    // One low bay lowers its whole opening, so frames stay level.
    const lowOpenings = new Set()
    const lowWalls = new Set()
    for (const mesh of wallMeshes.values()) {
      const same = !inside || mesh.userData.owner===inside.owner
      if (!same) continue
      const active = mesh.userData.floor===level
      const near = mesh.position.distanceToSquared(targetPoint)<180
      const toward = (mesh.position.x-targetPoint.x)*(game.camera.position.x-targetPoint.x)+(mesh.position.z-targetPoint.z)*(game.camera.position.z-targetPoint.z)
      const isCameraFacing = cut && active && near && toward>0
      const isLow = down || isCameraFacing
      if (!isLow) continue
      lowWalls.add(mesh)
      const opening = mesh.userData.openingId
      if (opening !== undefined) lowOpenings.add(opening)
    }
    for (const mesh of wallMeshes.values()) {
      const same = !inside || mesh.userData.owner===inside.owner
      if (!same) continue
      const {openingId,isNew,fullGeometry,stubGeometry,glass} = mesh.userData
      const isCollapsed = lowWalls.has(mesh) || lowOpenings.has(openingId)
      const goal = isCollapsed ? stubFactor : 1
      const eased = isNew ? goal : T.MathUtils.damp(mesh.scale.y,goal,14,dt)
      const isSettled = Math.abs(eased-goal) < .004
      mesh.scale.y = isSettled ? goal : eased
      mesh.userData.isNew = false
      mesh.visible = isVisibleOnFloor(mesh)
      if (!stubGeometry) continue
      const isStub = mesh.scale.y < openingSwapFactor
      mesh.geometry = isStub ? stubGeometry : fullGeometry
      if (glass) glass.visible = !isStub
    }
    for (const entry of entries) {
      const {mesh,info,port} = entry
      const target = entry.open ? 1 : 0
      entry.progress = T.MathUtils.damp(entry.progress,target,11,dt)
      const amount = Math.max(.001,1-entry.progress)
      const garage = port.kind==='garage'
      const wall = wallMeshes.get(mesh.userData.id)
      const height = wall.scale.y
      const rise = garage ? amount : 1
      const swing = entry.progress*info.outside*Math.PI/2
      for (const leaf of entry.leaves) leaf.rotation.y = info.axis+swing*leaf.scale.x
      mesh.position.y = info.y+(garage ? entry.progress*2.65*height : 0)
      mesh.visible = wall.visible && height >= openingSwapFactor
      for (const part of [mesh,...entry.leaves]) part.scale.y = rise*height
      for (const leaf of entry.leaves) leaf.visible = mesh.visible
    }
  }
  return {root,anchorObject,rebuild,highlight,pick,pickDeck,pickRailing,locate,floorAt,getDoors:() => entries,pickDoor,toggleDoor,update,solids,floors,windows,getLightWalls,isLightBlocked,isLightOpening}
}
