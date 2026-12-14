import {bindPinch} from './gestures.js'
import {drawIcon} from './icons.js'
import * as T from 'three/webgpu'
import {positionWorld,uniform,smoothstep} from 'three/tsl'
import {height,land} from './landscape.js'
import {story,drawRun,key,tile,end,connected,lineUp,clearPorts} from './plan.js'
import {createHouses} from './houses.js'

const get = id => document.getElementById(id)
const storage = 'elsewhere.homes.1'
const read = () => {
  try {
    const data = localStorage.getItem(storage)
    if (data) return JSON.parse(data)
  } catch (error) {
    console.warn('Cannot read homes',error)
  }
  return {walls:[],stairs:[]}
}

const colors = {Cedar:'#b7794c',Brick:'#b96147',Tin:'#8fa4aa',Plaster:'#ebd7ae',Sage:'#94c5a1',Linen:'#fff1d2',Stripe:'#edb2b2',Panel:'#81a4bf'}
const button = (label,run,active=false) => {
  const node = document.createElement('button')
  node.type = 'button'
  node.textContent = label
  node.classList.toggle('on',active)
  node.onclick = run
  return node
}

const getRun = selection => {
  const direct = lineUp(selection)
  return direct
}

export const createStudio = game => {
  const houses = createHouses(game)
  const canvas = game.surface
  const tray = get('houseTray')
  const rail = get('choices')
  const caption = get('guide')
  const details = get('buildDetails')
  let choiceTarget = rail
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  const plane = new T.Plane(new T.Vector3(0,1,0),0)
  const ids = new Set()
  const grid = new T.GridHelper(44,22,0xfdf6cd,0xf9fff1)
  const gridOrigin = uniform(new T.Vector2())
  const gridReveal = uniform(0)
  const fade = smoothstep(gridReveal.mul(.65),gridReveal.add(.001),positionWorld.xz.sub(gridOrigin).length())
  grid.material = new T.LineBasicNodeMaterial({vertexColors:true,transparent:true})
  grid.material.opacityNode = fade.oneMinus().mul(.23)
  grid.material.depthWrite = false
  grid.visible = false
  game.scene.add(grid)
  const ghost = new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xbfff64,transparent:true,opacity:.65,depthTest:false}))
  ghost.renderOrder = 45
  ghost.visible = false
  game.scene.add(ghost)
  let state = game.baselineHouse ?? read()
  let plan = houses.rebuild(state)
  let mode = 'play'
  let tool = 'Walls'
  let page = ''
  let f = 0
  let wallView = 'Cutaway'
  let showRoof = false
  let isGridEnabled = true
  let isRoomTool = false
  let hasBuiltRoom = plan.rooms.size > 0
  let gesture = null
  let pending = null
  let zoom = 30
  let siteY = 2.4
  let previousYaw = 0
  let previousPitch = 0
  const center = new T.Vector3()
  const selected = () => state.walls.filter(edge=>ids.has(key(edge)))
  const whole = () => {
    const first = selected()[0]
    if (!first) return []
    return connected(state.walls,first)
  }

  const saveHouse = () => {
    if (game.baselineHouse) return
    try {
      localStorage.setItem(storage,JSON.stringify(state))
    } catch (error) {
      console.warn(error)
      game.toast('House storage unavailable')
    }
  }

  const sync = () => {
    plan = houses.rebuild(state)
    houses.highlight(ids)
    saveHouse()
    show()
  }

  const getSnapshot = () => JSON.stringify({state,f})

  const commit = change => {
    if (game.history.getIsRestoring()) return
    const before = getSnapshot()
    change()
    const after = getSnapshot()
    if (before === after) return
    game.history.record({undo:() => restore(before),redo:() => restore(after)})
    sync()
  }

  const restore = snapshot => {
    const saved = JSON.parse(snapshot)
    state = saved.state
    f = saved.f
    game.builder.deselect()
    ids.clear()
    page = ''
    pending = null
    const upper = state.walls.some(edge=>edge.f)
    if (!upper) f = 0
    sync()
  }

  const setPage = next => {
    showRoof = false
    page = next
    show()
  }

  const changeTool = next => {
    tool = next
    page = ''
    pending = null
    showRoof = false
    ghost.visible = false
    ids.clear()
    houses.highlight(ids)
    show()
  }

  const select = edges => {
    showRoof = false
    tool = 'Select'
    ids.clear()
    for (const edge of edges) ids.add(key(edge))
    page = ''
    houses.highlight(ids)
    show()
  }

  const choice = (label,run,active=false) => {
    const node = button(label,run,active)
    const glyph = document.createElement('i')
    const color = colors[label]
    drawIcon(glyph,label)
    if (color) {
      glyph.style.backgroundColor = color
      glyph.dataset.skin = label
    }
    if (glyph.children.length || color) node.prepend(glyph)
    choiceTarget.append(node)
  }

  const setIcon = (id,name,label) => {
    const control = get(id)
    const needsIcon = control.dataset.icon !== name
    if (needsIcon) {
      control.replaceChildren()
      drawIcon(control,name)
      control.dataset.icon = name
    }
    control.title = label
    control.setAttribute('aria-label',label)
  }

  setIcon('backStep','Undo','Undo')
  setIcon('forwardStep','Redo','Redo')
  setIcon('snapOrbit','Orbit','Orbit 45 degrees')

  const finish = (property,value,edges) => {
    commit(()=>{
      for (const edge of edges) edge[property] = value
    })
  }

  const changeOpening = (kind,style,count) => {
    const edges = getRun(selected()).slice(0,count)
    const id = game.uid()
    commit(()=>{
      clearPorts(state.walls,edges)
      for (const [index,edge] of edges.entries()) edge.port = {id,index,n:count,style,kind}
    })
  }

  const showOpenings = (doors,run) => {
    const n = run.length
    const hasPort = run.some(edge=>edge.port)
    if (hasPort) choice('Remove',()=>commit(()=>clearPorts(state.walls,run)))
    if (doors) {
      choice('Oak',()=>changeOpening('door','Oak',1))
      if (n>=2) choice('Double',()=>changeOpening('door','Double',2))
      const garages = ['','','Cart','1-car','2-car']
      if (n>=2 && n<=4) choice(garages[n]+' garage',()=>changeOpening('garage','Roll',n))
      return
    }
    const width = Math.min(n,2)
    const styles = ['Picture','Divided','Full glass','High']
    for (const style of styles) choice(style,()=>changeOpening('window',style,width))
    if (n===2) choice('Single pane',()=>changeOpening('window','Picture',1))
  }

  const showDetails = edges => {
    choice('Back',()=>setPage(''))
    const group = whole()
    const run = getRun(edges)
    const first = group[0]
    if (page==='Doors' || page==='Windows') {
      caption.textContent = run.length+' sections · '+run.length*2+' m wide'
      showOpenings(page==='Doors',run)
      return
    }
    if (page==='Base') {
      caption.textContent = 'Whole house · '+first.lift.toFixed(1)+' m · Entry steps attach to doors'
      const raise = delta => {
        const value = T.MathUtils.clamp(first.lift+delta,0,4)
        finish('lift',value,group)
      }
      choice('− 0.5 m',()=>raise(-.5))
      choice('+ 0.5 m',()=>raise(.5))
      for (const type of ['Slab','Stilts','Columns']) choice(type,()=>finish('support',type,group),first.support===type)
      return
    }
    if (page==='Roof') {
      caption.textContent = 'Whole house · Close walls to form a roof'
      for (const type of ['Gable','Shed','Flat']) {
        choice(type,()=>{
          showRoof = true
          finish('roof',type,group)
        },first.roof===type)
      }
      return
    }
    if (page === 'Floor') {
      const storeyWalls = group.filter(edge => edge.f === f)
      const currentFinish = storeyWalls[0]?.floorFinish ?? 'Oak'
      for (const name of ['Oak','Stone','Clay']) {
        choice(name,() => finish('floorFinish',name,storeyWalls),currentFinish===name)
      }
      return
    }
    const exterior = page==='Outside'
    const property = exterior ? 'outer' : 'inner'
    const finishes = exterior ? ['Plaster','Cedar','Brick','Tin'] : ['Linen','Sage','Stripe','Panel']
    caption.textContent = page+' · '+edges.length+' selected'
    for (const type of finishes) choice(type,()=>finish(property,type,edges),edges[0][property]===type)
  }

  const erase = () => {
    commit(()=>{
      clearPorts(state.walls,selected())
      state.walls = state.walls.filter(edge=>!ids.has(key(edge)))
      ids.clear()
      page = ''
      const upper = state.walls.some(edge=>edge.f)
      if (!upper) {
        f = 0
        state.stairs = []
      }
    })
  }

  const showSelection = edges => {
    const run = getRun(edges)
    caption.textContent = edges.length+' selected · Tap more or hold for building'
    choice('Clear',()=>select([]))
    choice('Outside',()=>setPage('Outside'))
    choice('Inside',()=>setPage('Inside'))
    if (run.length && run.length<=4) choice('Doors',()=>setPage('Doors'))
    if (run.length && run.length<=2) choice('Windows',()=>setPage('Windows'))
    const owners = new Set(edges.map(edge=>plan.owners.get(edge)))
    const oneHouse = owners.size===1
    if (oneHouse) {
      choice('Floor',()=>setPage('Floor'))
      choice('Roof',()=>setPage('Roof'))
      choice('Base',()=>setPage('Base'))
    }
    choice('Erase',erase)
  }

  const show = () => {
    const active = mode==='build'
    const editing = mode!=='play'
    document.body.classList.toggle('architect',active)
    document.body.classList.toggle('editing',editing)
    tray.hidden = !active
    get('studioBar').hidden = !editing
    get('editorModes').hidden = !editing
    get('views').hidden = editing
    get('snapOrbit').hidden = !editing
    get('build').hidden = editing
    get('done').hidden = !editing
    get('showGrid').hidden = !editing
    const houseKind = active ? 'solid' : 'ghost'
    const itemKind = active ? 'ghost' : 'solid'
    get('structure').setAttribute('kind',houseKind)
    get('decor').setAttribute('kind',itemKind)
    const floorIcon = f ? 'Second floor' : 'First floor'
    setIcon('storey',floorIcon,floorIcon+' · Switch floor')
    setIcon('wallVisibility',wallView,'Walls · '+wallView)
    get('storey').disabled = !state.walls.some(edge=>edge.f)
    if (!active) return
    caption.hidden = false
    const options = get('toolOptions')
    options.replaceChildren()
    const showWallOptions = tool === 'Walls'
    options.hidden = !showWallOptions
    if (showWallOptions) {
      const shape = isRoomTool ? 'Room' : 'Single wall'
      options.append(button(shape,() => {
        isRoomTool = !isRoomTool
        pending = null
        show()
      }))
    }
    rail.replaceChildren()
    details.replaceChildren()
    choiceTarget = rail
    for (const name of ['Walls','Openings','Stairs','Surfaces','Select']) {
      choice(name,()=>changeTool(name),tool===name)
    }
    const edges = selected()
    details.hidden = edges.length === 0
    choiceTarget = details
    if (edges.length && page) return showDetails(edges)
    if (edges.length && tool === 'Select') return showSelection(edges)
    if (edges.length && tool === 'Openings') {
      const run = getRun(edges)
      caption.textContent = 'Choose an opening'
      if (run.length && run.length <= 4) choice('Doors',() => setPage('Doors'))
      if (run.length && run.length <= 2) choice('Windows',() => setPage('Windows'))
      choice('Clear',() => {ids.clear(); houses.highlight(ids); show()})
      return
    }
    if (edges.length && tool === 'Surfaces') {
      caption.textContent = 'Choose a surface'
      choice('Outside',() => setPage('Outside'))
      choice('Inside',() => setPage('Inside'))
      choice('Floor',() => setPage('Floor'))
      choice('Clear',() => {ids.clear(); houses.highlight(ids); show()})
      return
    }
    const hints = {
      Walls:'Drag a wall · Join the ends to make a room',
      Openings:'Select wall sections for a door or window',
      Surfaces:'Select a wall to change its finishes or the room floor',
      Select:'Tap a wall or scenery · Hold a wall for its building',
      Stairs:'Drag across 3 clear tiles toward the landing'
    }
    caption.hidden = showWallOptions && hasBuiltRoom
    caption.textContent = hints[tool]
  }

  const setMode = next => {
    if (game.history.getIsRestoring() || mode === next) return
    cancel()
    game.cancelOrbit()
    const entering = mode==='play'
    if (entering) {
      previousYaw = game.orbit.yaw
      previousPitch = game.orbit.pitch
      center.copy(game.avatar.position)
      siteY = height(center.x,center.z)
      const cell = houses.locate(game.avatar.position)
      f = cell?.f || 0
      game.orbit.yaw = 0
      game.orbit.pitch = Math.PI/4
      gridReveal.value = 0
    }
    if (mode==='furnish') game.builder.toggle()
    mode = next
    if (next==='furnish') game.builder.toggle()
    game.setBuilding(next!=='play')
    if (next==='play') {
      const feet = game.avatar.position
      const ground = houses.floorAt(feet.x,feet.z,0)
      const isBelow = feet.y<ground
      if (isBelow) feet.y = ground
      f = 0
      game.orbit.yaw = previousYaw
      game.orbit.pitch = previousPitch
    }
    changeTool('Walls')
  }

  const setRay = event => {
    pointer.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2)
    ray.setFromCamera(pointer,game.camera)
  }

  const pointAt = event => {
    setRay(event)
    const point = new T.Vector3()
    plane.constant = -grid.position.y
    const hit = ray.ray.intersectPlane(plane,point)
    if (!hit) return null
    const x = Math.round(point.x/2)
    const z = Math.round(point.z/2)
    return {x,z,point}
  }

  const getWallRun = (from,to) => {
    if (!isRoomTool) return drawRun(from,to,f)
    const hasArea = from.x !== to.x && from.z !== to.z
    if (!hasArea) return []
    const cornerA = {x:to.x,z:from.z}
    const cornerB = {x:from.x,z:to.z}
    return [
      ...drawRun(from,cornerA,f),...drawRun(cornerA,to,f),
      ...drawRun(to,cornerB,f),...drawRun(cornerB,from,f)
    ]
  }

  const addRun = run => {
    const fresh = run.filter(edge=>!state.walls.some(old=>key(edge)===key(old)))
    if (!fresh.length) return
    const mixed = connected([...state.walls,...fresh],fresh[0])
    const existing = mixed.find(edge=>state.walls.includes(edge))
    const first = fresh[0]
    const base = existing?.base ?? height(first.x*2,first.z*2)+.12
    const invalid = fresh.some(edge=>{
      const x = edge.x*2+1-edge.v
      const z = edge.z*2+edge.v
      const unsuitable = !land(x,z) || Math.abs(height(x,z)+.12-base)>.42
      return unsuitable
    })
    if (invalid) return game.toast('Choose a flat patch of dry land')
    commit(()=>{
      for (const edge of fresh) {
        const lift = existing?.lift || 0
        const roof = existing?.roof || 'Gable'
        const support = existing?.support || 'Slab'
        state.walls.push({...edge,base,lift,roof,support})
      }
      const joined = connected(state.walls,state.walls.at(-1))
      for (const edge of joined) {
        edge.base = base
        edge.lift = existing?.lift || 0
      }
    })
    hasBuiltRoom ||= plan.rooms.size > 0
    caption.hidden = hasBuiltRoom
    caption.textContent = run.length*2+' m · '+plan.rooms.size*4+' m² enclosed'
    pending = null
  }

  const getFlight = (from,to) => {
    const x = Math.floor(from.point.x/2)
    const z = Math.floor(from.point.z/2)
    const east = to.point.x-from.point.x
    const south = to.point.z-from.point.z
    const vertical = Math.abs(south)>Math.abs(east)
    const dx = vertical ? 0 : Math.sign(east) || 1
    const dz = vertical ? Math.sign(south) : 0
    return {x,z,dx,dz}
  }

  const previewStairs = (from,to) => {
    const flight = getFlight(from,to)
    const x = 2*(flight.x+flight.dx)+1
    const z = 2*(flight.z+flight.dz)+1
    const width = flight.dx ? 6 : 1.84
    const depth = flight.dz ? 6 : 1.84
    ghost.position.set(x,grid.position.y+.17,z)
    ghost.scale.set(width,.19,depth)
    ghost.visible = true
  }

  const addStairs = (from,to) => {
    const {x,z,dx,dz} = getFlight(from,to)
    const cells = [0,1,2].map(index=>plan.rooms.get(tile(x+dx*index,z+dz*index)))
    const first = cells[0]
    const valid = first && cells.every(cell=>cell?.owner===first.owner)
    if (!valid || f) return game.toast('Start downstairs · Allow three clear tiles')
    const crossing = [0,1].some(index=>{
      const east = x+dx*index+Math.max(dx,0)
      const south = z+dz*index+Math.max(dz,0)
      const v = Math.abs(dx)
      const boundary = key({x:east,z:south,f:0,v})
      return state.walls.some(edge=>key(edge)===boundary)
    })
    if (crossing) return game.toast('Stairs need an uninterrupted run')
    const group = plan.groups[first.owner]
    const hasUpper = group.some(edge=>edge.f)
    commit(()=>{
      if (!hasUpper) {
        for (const edge of group) {
          const copy = {...edge,f:1}
          delete copy.port
          state.walls.push(copy)
        }
      }
      state.stairs = state.stairs.filter(stair=>stair.x!==x || stair.z!==z)
      state.stairs.push({x,z,dx,dz})
      f = 1
      tool = 'Select'
    })
    game.toast('Upstairs · Edit this floor independently')
  }

  const getWallId = event => {
    setRay(event)
    return houses.pick(ray,f)
  }

  const chooseWall = (event,all) => {
    const id = getWallId(event)
    if (!id) {
      const record = game.builder.pickObject(event)
      if (record && tool === 'Select') return inspect(record)
      ids.clear()
      houses.highlight(ids)
      show()
      return
    }
    const edge = state.walls.find(wall=>key(wall)===id)
    if (!edge) return
    if (all) return select(connected(state.walls,edge))
    const already = ids.has(id)
    ids.add(id)
    if (already) ids.delete(id)
    houses.highlight(ids)
    show()
  }

  const getCameraDrag = event => {
    const isPan = event.button === 1 || event.button === 2 && event.shiftKey
    if (isPan) return 'pan'
    if (event.button === 2) return 'orbit'
    if (mode === 'furnish' || tool === 'Select') return 'pan'
    return 'tool'
  }

  const begin = event => {
    if (mode === 'play' || game.isPaused?.() || game.history.getIsRestoring()) return
    const cameraDrag = getCameraDrag(event)
    const isFurnitureTap = mode === 'furnish' && event.button === 0
    if (isFurnitureTap && game.builder.pickObject(event)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (gesture) return
    const from = pointAt(event)
    if (!from) return
    const openingId = tool === 'Openings' ? getWallId(event) : null
    canvas.setPointerCapture(event.pointerId)
    gesture = {
      from,origin:center.clone(),id:event.pointerId,x:event.clientX,y:event.clientY,
      cameraDrag,openingId,button:event.button,yaw:game.orbit.yaw,pitch:game.orbit.pitch
    }
    const canHold = mode === 'build' && tool === 'Select' && event.button === 0
    if (!canHold) return
    gesture.timer = setTimeout(()=>{
      gesture.held = true
      chooseWall(event,true)
    },480)
  }

  const pan = (session,event) => {
    const unit = zoom*.788/innerHeight
    const dx = (session.x-event.clientX)*unit
    const dz = (session.y-event.clientY)*unit/Math.sin(session.pitch)
    center.x = T.MathUtils.clamp(session.origin.x+dx*Math.cos(session.yaw)+dz*Math.sin(session.yaw),-140,140)
    center.z = T.MathUtils.clamp(session.origin.z-dx*Math.sin(session.yaw)+dz*Math.cos(session.yaw),-140,140)
  }

  const orbitDrag = (session,event) => {
    game.orbit.yaw = session.yaw+(session.x-event.clientX)*5/innerWidth
    game.orbit.pitch = T.MathUtils.clamp(session.pitch+(event.clientY-session.y)*1.4/innerHeight,.52,1.32)
  }

  const move = event => {
    if (gesture?.id!==event.pointerId) return
    event.stopImmediatePropagation()
    const distance = Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)
    if (distance<6 && !gesture.moved) return
    clearTimeout(gesture.timer)
    gesture.moved = true
    if (gesture.cameraDrag === 'pan') return pan(gesture,event)
    if (gesture.cameraDrag === 'orbit') return orbitDrag(gesture,event)
    const to = pointAt(event)
    if (!to) return
    const start = gesture.from
    if (tool==='Stairs') return previewStairs(start,to)
    if (tool!=='Walls') return
    const from = pending || start
    const run = getWallRun(from,to)
    ghost.visible = run.length>0
    if (!ghost.visible) return
    if (isRoomTool) {
      ghost.position.set(from.x+to.x,grid.position.y+.02,from.z+to.z)
      ghost.scale.set(Math.max(.18,2*Math.abs(to.x-from.x)),.035,Math.max(.18,2*Math.abs(to.z-from.z)))
      return
    }
    const a = run[0]
    const b = end(run.at(-1))
    ghost.position.set(a.x+b.x,grid.position.y+.16,a.z+b.z)
    ghost.scale.set(Math.max(.18,2*(b.x-a.x)),.30,Math.max(.18,2*(b.z-a.z)))
  }

  const cancel = () => {
    clearTimeout(gesture?.timer)
    ghost.visible = false
    gesture = null
  }

  const selectOpeningRun = (openingId,event) => {
    const lastId = getWallId(event)
    const first = state.walls.find(edge => key(edge) === openingId)
    const last = state.walls.find(edge => key(edge) === lastId)
    if (!first || !last) return
    const axis = first.v ? 'z' : 'x'
    const fixed = first.v ? 'x' : 'z'
    const isSameRun = first.v === last.v && first.f === last.f && first[fixed] === last[fixed]
    if (!isSameRun) return
    const low = Math.min(first[axis],last[axis])
    const high = Math.max(first[axis],last[axis])
    const run = state.walls.filter(edge => edge.v === first.v && edge.f === first.f &&
      edge[fixed] === first[fixed] && edge[axis] >= low && edge[axis] <= high)
    if (run.length !== high-low+1 || run.length > 4) return
    ids.clear()
    for (const edge of run) ids.add(key(edge))
    houses.highlight(ids)
    show()
  }

  const release = event => {
    if (gesture?.id!==event.pointerId) return
    event.stopImmediatePropagation()
    const session = gesture
    cancel()
    const to = pointAt(event)
    if (!to || session.held || session.button !== 0) return
    if (mode === 'furnish' && !session.moved) return game.builder.tap(event)
    if (mode === 'furnish') return
    if (tool === 'Openings' && session.moved) return selectOpeningRun(session.openingId,event)
    const isSelecting = ['Select','Openings','Surfaces'].includes(tool)
    if (isSelecting && !session.moved) return chooseWall(event,false)
    if (isSelecting) return
    if (tool==='Stairs') {
      const x = Math.floor(session.from.point.x/2)
      const z = Math.floor(session.from.point.z/2)
      const stair = state.stairs.find(item=>item.x===x && item.z===z)
      if (stair && !session.moved) return commit(()=>{state.stairs=state.stairs.filter(item=>item!==stair)})
      return addStairs(session.from,to)
    }
    if (tool!=='Walls') return
    const start = pending || session.from
    const run = getWallRun(start,to)
    if (!run.length) {
      pending = pending ? null : start
      caption.textContent = pending ? 'Tap the other end' : 'Drag to draw a wall'
      return
    }
    pending = null
    addRun(run)
  }

  const cancelSingleTouch = () => {
    cancel()
    game.cancelOrbit()
    game.cancelPad()
    game.builder.cancelGesture()
  }

  // Project the midpoint onto the editing plane at unit distance.
  const getOffset = (pair,rotation) => {
    const x = pair.x/innerWidth*2-1
    const y = 1-pair.y/innerHeight*2
    const matrix = game.camera.projectionMatrixInverse
    const ray = new T.Vector3(x,y,.5).applyMatrix4(matrix)
    ray.applyQuaternion(rotation)
    const offset = new T.Vector3(0,0,1).applyQuaternion(rotation)
    const slope = Math.min(ray.y,-.001)
    const length = -offset.y/slope
    offset.addScaledVector(ray,length)
    return offset
  }

  const getZoomPitch = distance => T.MathUtils.clamp(Math.PI/4+(distance-30)*.004,.62,1.14)

  const startPinch = start => {
    if (game.isPaused?.()) return null
    const isPlaying = mode==='play'
    if (isPlaying) return game.startZoom(start)
    const rotation = game.camera.quaternion.clone()
    const angles = new T.Euler(0,0,0,'YXZ')
    const yaw = game.orbit.yaw
    const pitch = game.orbit.pitch
    const initial = zoom
    const offset = getOffset(start,rotation)
    const anchor = center.clone().addScaledVector(offset,initial)

    return pair => {
      const requested = initial*start.span/pair.span
      zoom = T.MathUtils.clamp(requested,10,85)
      const twist = pair.angle-start.angle
      const angle = Math.atan2(Math.sin(twist),Math.cos(twist))
      game.orbit.yaw = yaw-angle
      const pitchShift = getZoomPitch(zoom)-getZoomPitch(initial)
      game.orbit.pitch = T.MathUtils.clamp(pitch+pitchShift,.52,1.32)
      angles.set(-game.orbit.pitch,game.orbit.yaw,0,'YXZ')
      rotation.setFromEuler(angles)
      const next = getOffset(pair,rotation)
      center.copy(anchor).addScaledVector(next,-zoom)
      center.x = T.MathUtils.clamp(center.x,-140,140)
      center.z = T.MathUtils.clamp(center.z,-140,140)
    }
  }

  game.history.setBeforeRestore(cancelSingleTouch)
  bindPinch({canvas,cancel:cancelSingleTouch,start:startPinch,finish:game.endZoom})

  canvas.addEventListener('wheel',event=>{
    if (mode==='play' || game.isPaused?.()) return
    zoom = T.MathUtils.clamp(zoom+event.deltaY*.025,10,85)
    game.orbit.pitch = getZoomPitch(zoom)
    event.preventDefault()
  },{passive:false})
  canvas.addEventListener('pointerdown',begin,true)
  canvas.addEventListener('pointermove',move,true)
  canvas.addEventListener('pointerup',release,true)
  canvas.addEventListener('pointercancel',cancel,true)
  canvas.addEventListener('lostpointercapture',cancel,true)
  get('build').onclick = ()=>setMode('build')
  get('structure').onclick = ()=>setMode('build')
  get('decor').onclick = ()=>setMode('furnish')
  get('done').onclick = ()=>setMode('play')
  const orbitStep = direction => {game.orbit.yaw += direction*Math.PI/4}
  get('snapOrbit').onclick = () => orbitStep(1)
  canvas.addEventListener('contextmenu',event => {
    if (mode === 'play') return
    event.preventDefault()
  })
  get('showGrid').onclick = () => {
    isGridEnabled = !isGridEnabled
    get('showGrid').setAttribute('aria-pressed',String(isGridEnabled))
    game.builder.setGridEnabled(isGridEnabled)
  }
  get('wallVisibility').onclick = () => {
    const states = ['Cutaway','Full','Down']
    const index = states.indexOf(wallView)
    wallView = states[(index+1)%states.length]
    showRoof = false
    show()
  }
  get('storey').onclick = ()=>{
    cancelSingleTouch()
    game.builder.deselect()
    f = 1-f
    changeTool(tool)
  }

  const aim = focus => {
    if (mode==='play') return
    const base = houses.floorAt(center.x,center.z,0)
    const nearest = selected()[0] || state.walls.find(edge=>Math.hypot(edge.x*2-center.x,edge.z*2-center.z)<12)
    siteY = base ?? height(center.x,center.z)
    if (nearest) siteY = nearest.base+nearest.lift
    grid.position.set(Math.round(center.x/2)*2,siteY+story*f+.15,Math.round(center.z/2)*2)
    focus.set(center.x,grid.position.y,center.z)
    gridOrigin.value.set(center.x,center.z)
  }

  const update = (dt,isOverview=false) => {
    grid.visible = mode==='build' && isGridEnabled && !showRoof && !game.isPaused?.()
    const reveal = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : dt/.38
    gridReveal.value = Math.min(19,gridReveal.value+reveal*19)
    houses.update(dt,mode,f,showRoof,center,isOverview,wallView)
  }

  const groundAt = (x,z) => {
    const level = houses.floorAt(x,z,f)
    return level ?? height(x,z)
  }

  const inspect = record => {
    const wasPlaying = mode==='play'
    const yaw = game.orbit.yaw
    setMode('furnish')
    game.orbit.yaw = yaw
    center.set(record.x,0,record.z)
    f = record.storey || 0
    if (wasPlaying) zoom = 26
    game.builder.selectObject(record)
    show()
  }

  const exit = ()=>setMode('play')
  const level = ()=>f
  const isEditing = ()=>mode!=='play'
  const distance = () => zoom
  return {inspect,distance,houses,aim,update,groundAt,level,exit,isEditing,orbitStep,cancel:cancelSingleTouch}
}
