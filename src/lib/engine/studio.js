import {bindPinch} from './gestures.js'
import * as T from 'three/webgpu'
import {positionWorld,uniform,smoothstep} from 'three/tsl'
import {height,land} from './landscape.js'
import {story,drawRun,key,tile,end,connected,lineUp,clearPorts,elevation} from './plan.js'
import {createHouses} from './houses.js'
import {createPaths,PATH_SURFACES,PATH_WIDTHS,simplifyPathPoints,samplePathSpine} from './paths.js'
import {createGreeneryBrush} from './greenery.js'

const storage = 'elsewhere.homes.1'
const normalizeState = raw => {
  const s = raw && typeof raw === 'object' ? raw : {}
  return {
    walls: Array.isArray(s.walls) ? s.walls : [],
    stairs: Array.isArray(s.stairs) ? s.stairs : [],
    decks: Array.isArray(s.decks) ? s.decks : [],
    railings: Array.isArray(s.railings) ? s.railings : [],
    paths: Array.isArray(s.paths) ? s.paths : [],
    holes: Array.isArray(s.holes) ? s.holes : []
  }
}
const read = () => {
  try {
    const data = localStorage.getItem(storage)
    if (data) return normalizeState(JSON.parse(data))
  } catch (error) {
    console.warn('Cannot read homes',error)
  }
  return normalizeState(null)
}

const colors = {
  Cedar:'#b7794c',Brick:'#b96147',Tin:'#8fa4aa',Plaster:'#ebd7ae',
  Sage:'#94c5a1',Linen:'#fff1d2',Stripe:'#edb2b2',Panel:'#81a4bf',
  Oak:'#dca873',Stone:'#a7a8a3',Clay:'#be8e77',
  Dirt:'#b98b60',Planks:'#b98253',
  Wood:'#a46c47',White:'#f4ead6',Iron:'#3c464d'
}

const BUILDING_TINTS = [
  { label: 'Default', color: null },
  { label: 'Cream', color: '#f5ead6' },
  { label: 'Sand', color: '#dfd0b3' },
  { label: 'Terracotta', color: '#c46f55' },
  { label: 'Sage Tint', color: '#8ab496' },
  { label: 'Sky Tint', color: '#8baac4' },
  { label: 'Slate', color: '#5b6c75' },
  { label: 'Charcoal', color: '#39464a' }
]

const getRun = selection => {
  const direct = lineUp(selection)
  return direct
}

export const createStudio = game => {
  const houses = createHouses(game)
  const paths = createPaths(game)
  const greenery = createGreeneryBrush(game)
  const canvas = game.surface
  const ui = game.ui
  let captionText = ''
  let captionHidden = false
  let detailChoices = []
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  const plane = new T.Plane(new T.Vector3(0,1,0),0)
  const ids = new Set()
  const deckIds = new Set()
  const railIds = new Set()
  const pathIds = new Set()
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

  // Snapping alignment guide lines (X and Z axes) + anchor dot
  const guideMat = new T.LineBasicMaterial({color:0xffe28a,transparent:true,opacity:.78,depthTest:false})
  const snapLineX = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), guideMat)
  const snapLineZ = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), guideMat)
  snapLineX.renderOrder = 46
  snapLineZ.renderOrder = 46
  snapLineX.visible = false
  snapLineZ.visible = false
  game.scene.add(snapLineX, snapLineZ)
  const snapDot = new T.Mesh(new T.SphereGeometry(.18, 12, 8), new T.MeshBasicMaterial({color:0xffe28a,depthTest:false}))
  snapDot.renderOrder = 47
  snapDot.visible = false
  game.scene.add(snapDot)

  let state = normalizeState(game.baselineHouse ?? game.initialHouse ?? read())
  let plan = houses.rebuild(state)
  paths.rebuild(state.paths, houses.floorAt)
  let mode = 'play'
  let tool = 'Walls'
  let lastBuildTool = 'Walls'
  let selectFilter = ''
  let isMultiSelect = false
  let deckTool = 'Deck'
  let pathSurface = 'Dirt'
  let pathWidth = 'Standard'
  let greeneryMix = 'grove'
  let greeneryAsset = null
  let greeneryMode = 'place'
  let greenerySize = 'M'
  let greeneryDensity = 0.6
  let greeneryScaleVar = 0.25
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
  const selectedDecks = () => state.decks.filter(d=>deckIds.has(tile(d.x, d.z, d.f || 0)))
  const selectedRails = () => state.railings.filter(r=>railIds.has(key(r)))
  const selectedPaths = () => state.paths.filter(p=>pathIds.has(p.id))
  const whole = () => {
    const first = selected()[0]
    if (!first) return []
    return connected(state.walls,first)
  }

  const clearSnapGuides = () => {
    snapLineX.visible = false
    snapLineZ.visible = false
    snapDot.visible = false
    ui?.setTelemetry?.({ visible: false, text: '', x: 0, y: 0 })
  }

  const updateSnapGuides = (to, event, label) => {
    const y = grid.position.y + .06
    let matchX = null
    let matchZ = null
    for (const edge of state.walls) {
      if (edge.f !== f) continue
      for (const pt of [edge, end(edge)]) {
        if (pt.x === to.x && pt.z !== to.z) {
          if (!matchX || Math.abs(pt.z - to.z) < Math.abs(matchX.z - to.z)) matchX = pt
        }
        if (pt.z === to.z && pt.x !== to.x) {
          if (!matchZ || Math.abs(pt.x - to.x) < Math.abs(matchZ.x - to.x)) matchZ = pt
        }
      }
    }
    for (const d of state.decks) {
      if ((d.f || 0) !== f) continue
      for (const cx of [d.x, d.x + 1]) {
        for (const cz of [d.z, d.z + 1]) {
          if (cx === to.x && cz !== to.z) {
            if (!matchX || Math.abs(cz - to.z) < Math.abs(matchX.z - to.z)) matchX = { x: cx, z: cz }
          }
          if (cz === to.z && cx !== to.x) {
            if (!matchZ || Math.abs(cx - to.x) < Math.abs(matchZ.x - to.x)) matchZ = { x: cx, z: cz }
          }
        }
      }
    }
    if (matchX) {
      snapLineX.geometry.setFromPoints([new T.Vector3(to.x * 2, y, to.z * 2), new T.Vector3(matchX.x * 2, y, matchX.z * 2)])
      snapLineX.visible = true
    } else {
      snapLineX.visible = false
    }
    if (matchZ) {
      snapLineZ.geometry.setFromPoints([new T.Vector3(to.x * 2, y, to.z * 2), new T.Vector3(matchZ.x * 2, y, matchZ.z * 2)])
      snapLineZ.visible = true
    } else {
      snapLineZ.visible = false
    }
    snapDot.visible = Boolean(matchX || matchZ)
    if (snapDot.visible) snapDot.position.set(to.x * 2, y, to.z * 2)
    if (label && event) {
      ui?.setTelemetry?.({
        visible: true,
        text: label,
        x: Math.min(innerWidth - 70, Math.max(70, event.clientX)),
        y: Math.max(66, event.clientY - 28)
      })
    }
  }

  const saveHouse = () => {
    if (game.baselineHouse) return
    if (game.saveHouse) {
      game.saveHouse(state)
      return
    }
    try {
      localStorage.setItem(storage,JSON.stringify(state))
    } catch (error) {
      console.warn(error)
      game.toast('House storage unavailable')
    }
  }

  const sync = () => {
    plan = houses.rebuild(state)
    paths.rebuild(state.paths, houses.floorAt)
    houses.highlight(ids, deckIds, railIds)
    paths.highlight(pathIds)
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

  const clearAllSelections = () => {
    ids.clear()
    deckIds.clear()
    railIds.clear()
    pathIds.clear()
    houses.highlight(ids, deckIds, railIds)
    paths.highlight(pathIds)
  }

  const restore = snapshot => {
    const saved = JSON.parse(snapshot)
    state = normalizeState(saved.state)
    f = saved.f
    game.builder.deselect()
    ids.clear()
    deckIds.clear()
    railIds.clear()
    pathIds.clear()
    page = ''
    pending = null
    const upper = state.walls.some(edge=>edge.f) || state.decks.some(d=>d.f)
    if (!upper) f = 0
    sync()
  }

  const setPage = next => {
    showRoof = false
    page = next
    show()
  }

  const changeTool = next => {
    if (next !== 'Select') {
      lastBuildTool = next
      selectFilter = ''
      isMultiSelect = false
    }
    if (next === 'Greenery') game.builder?.ensureCatalog?.()
    tool = next
    page = ''
    pending = null
    showRoof = false
    ghost.visible = false
    paths.clearPreview()
    greenery.cancel()
    clearSnapGuides()
    clearAllSelections()
    show()
  }

  const toggleSelect = () => {
    if (tool === 'Select') {
      changeTool(lastBuildTool || 'Walls')
      return
    }
    changeTool('Select')
  }

  const setSelectFilter = next => {
    if (tool !== 'Select') return
    selectFilter = next === '' || selectFilter === next ? '' : next
    show()
  }

  const toggleMultiSelect = () => {
    isMultiSelect = !isMultiSelect
    show()
  }

  const select = edges => {
    showRoof = false
    tool = 'Select'
    ids.clear()
    deckIds.clear()
    railIds.clear()
    pathIds.clear()
    for (const edge of edges) ids.add(key(edge))
    page = ''
    houses.highlight(ids, deckIds, railIds)
    paths.highlight(pathIds)
    show()
  }

  const pushUi = () => {
    const selPaths = selectedPaths()
    const activePath = selPaths[0]
    const selectionCount = ids.size + deckIds.size + railIds.size + pathIds.size
    ui?.sync({
      mode,
      storey: f,
      hasUpperFloor: state.walls.some(edge => edge.f) || state.decks.some(d => d.f),
      wallView,
      isGridEnabled,
      buildTool: tool,
      selectFilter,
      isMultiSelect,
      selectionCount,
      deckTool,
      pathSurface: activePath?.surface ?? pathSurface,
      pathWidth: activePath?.width ?? pathWidth,
      hasSelectedPath: selPaths.length > 0,
      greeneryMix,
      greeneryAssetId: greeneryAsset?.id ?? '',
      greeneryMode,
      greenerySize,
      greeneryDensity,
      greeneryScaleVar,
      isRoomTool,
      buildCaption: captionText,
      buildCaptionHidden: captionHidden,
      buildDetails: detailChoices
    })
  }

  const choice = (label,run,active=false,customSwatch=undefined) => {
    const swatch = customSwatch ?? colors[label]
    detailChoices.push({
      label,
      active,
      swatch,
      skin: swatch ? label : undefined,
      onClick: run
    })
  }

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

  const showTintChoices = (colorProp, targets) => {
    const currentTint = targets[0]?.[colorProp] ?? null
    for (const tint of BUILDING_TINTS) {
      choice(
        tint.label,
        () => finish(colorProp, tint.color || undefined, targets),
        (currentTint ?? null) === tint.color,
        tint.color ?? '#8b8b90'
      )
    }
  }

  const getSelectionBounds = () => {
    const xs = []
    const zs = []
    for (const e of selected()) {
      xs.push(e.x * 2, (e.x + 1 - e.v) * 2)
      zs.push(e.z * 2, (e.z + e.v) * 2)
    }
    for (const d of selectedDecks()) {
      xs.push(d.x * 2, (d.x + 1) * 2)
      zs.push(d.z * 2, (d.z + 1) * 2)
    }
    for (const r of selectedRails()) {
      xs.push(r.x * 2, (r.x + 1 - r.v) * 2)
      zs.push(r.z * 2, (r.z + r.v) * 2)
    }
    if (!xs.length) return null
    return {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minZ: Math.min(...zs),
      maxZ: Math.max(...zs)
    }
  }

  const shiftFurnitureRecords = (shifts, direction) => {
    for (const item of shifts) {
      const obj = game.objects.get(item.uid)
      const rec = obj?.userData?.record
      if (!rec) continue
      rec.x = direction > 0 ? item.afterX : item.beforeX
      rec.z = direction > 0 ? item.afterZ : item.beforeZ
      obj.position.x = rec.x
      obj.position.z = rec.z
      houses.anchorObject(obj)
    }
    if (shifts.length) game.save?.()
  }

  const moveSelectionBy = (dx, dz) => {
    if (game.history.getIsRestoring()) return
    const walls = selected()
    const decks = selectedDecks()
    const rails = selectedRails()
    if (!walls.length && !decks.length && !rails.length) return
    const wallOk = walls.every(e => land((e.x + dx) * 2 + 1 - e.v, (e.z + dz) * 2 + e.v))
    const deckOk = decks.every(d => land((d.x + dx) * 2 + 1, (d.z + dz) * 2 + 1))
    const railOk = rails.every(r => land((r.x + dx) * 2 + 1 - r.v, (r.z + dz) * 2 + r.v))
    if (!wallOk || !deckOk || !railOk) return game.toast('Cannot move over water')
    const movedOwners = new Set(walls.map(e => plan.owners.get(e)).filter(o => o !== undefined))
    const wholeOwners = new Set()
    for (const owner of movedOwners) {
      const group = plan.groups[owner]
      if (group && group.every(e => ids.has(key(e)))) wholeOwners.add(owner)
    }
    const furnitureShifts = []
    if (wholeOwners.size || decks.length) {
      for (const obj of game.objects.values()) {
        const rec = obj.userData.record
        if (!rec || rec.lift === undefined) continue
        const tx = Math.floor(rec.x / 2)
        const tz = Math.floor(rec.z / 2)
        const tf = rec.storey || 0
        const cell = plan.rooms.get(tile(tx, tz, tf))
        const onMovedRoom = cell && wholeOwners.has(cell.owner)
        const onMovedDeck = deckIds.has(tile(tx, tz, tf))
        if (onMovedRoom || onMovedDeck) {
          furnitureShifts.push({
            uid: rec.uid,
            beforeX: rec.x,
            beforeZ: rec.z,
            afterX: rec.x + dx * 2,
            afterZ: rec.z + dz * 2
          })
        }
      }
    }
    const before = getSnapshot()
    const nextWallIds = new Set()
    for (const e of walls) {
      e.x += dx
      e.z += dz
      nextWallIds.add(key(e))
    }
    ids.clear()
    for (const id of nextWallIds) ids.add(id)
    for (const stair of state.stairs) {
      const cell = plan.rooms.get(tile(stair.x, stair.z, 0))
      if (cell && wholeOwners.has(cell.owner)) {
        stair.x += dx
        stair.z += dz
      }
    }
    const nextDeckIds = new Set()
    for (const d of decks) {
      d.x += dx
      d.z += dz
      nextDeckIds.add(tile(d.x, d.z, d.f || 0))
    }
    deckIds.clear()
    for (const id of nextDeckIds) deckIds.add(id)
    const nextRailIds = new Set()
    for (const r of rails) {
      r.x += dx
      r.z += dz
      nextRailIds.add(key(r))
    }
    railIds.clear()
    for (const id of nextRailIds) railIds.add(id)
    const after = getSnapshot()
    if (before === after) return
    sync()
    shiftFurnitureRecords(furnitureShifts, 1)
    game.history.record({
      undo: () => {
        restore(before)
        shiftFurnitureRecords(furnitureShifts, -1)
      },
      redo: () => {
        restore(after)
        shiftFurnitureRecords(furnitureShifts, 1)
      }
    })
  }

  const copySelection = () => {
    const walls = selected()
    const decks = selectedDecks()
    const rails = selectedRails()
    if (!walls.length && !decks.length && !rails.length) return
    const dx = 1
    const dz = 1
    const portIdMap = new Map()
    commit(() => {
      const nextWallIds = new Set()
      for (const e of walls) {
        const copy = structuredClone(e)
        copy.x += dx
        copy.z += dz
        if (copy.port?.id) {
          if (!portIdMap.has(copy.port.id)) portIdMap.set(copy.port.id, game.uid())
          copy.port.id = portIdMap.get(copy.port.id)
        }
        const k = key(copy)
        if (!state.walls.some(old => key(old) === k)) state.walls.push(copy)
        nextWallIds.add(k)
      }
      const nextDeckIds = new Set()
      for (const d of decks) {
        const copy = structuredClone(d)
        copy.id = game.uid()
        copy.x += dx
        copy.z += dz
        const k = tile(copy.x, copy.z, copy.f || 0)
        if (!state.decks.some(old => tile(old.x, old.z, old.f || 0) === k)) state.decks.push(copy)
        nextDeckIds.add(k)
      }
      const nextRailIds = new Set()
      for (const r of rails) {
        const copy = structuredClone(r)
        copy.id = game.uid()
        copy.x += dx
        copy.z += dz
        const k = key(copy)
        if (!state.railings.some(old => key(old) === k)) state.railings.push(copy)
        nextRailIds.add(k)
      }
      ids.clear()
      deckIds.clear()
      railIds.clear()
      for (const id of nextWallIds) ids.add(id)
      for (const id of nextDeckIds) deckIds.add(id)
      for (const id of nextRailIds) railIds.add(id)
    })
    game.toast('Copied selection · Use Move to position')
  }

  const showDetails = edges => {
    choice('Back',()=>setPage(''))
    if (page === 'Move') {
      captionText = 'Nudge selection by 2 m · Or drag on the grid'
      choice('← West', () => moveSelectionBy(-1, 0))
      choice('→ East', () => moveSelectionBy(1, 0))
      choice('↑ North', () => moveSelectionBy(0, -1))
      choice('↓ South', () => moveSelectionBy(0, 1))
      return
    }
    const decks = selectedDecks()
    const rails = selectedRails()
    if (page === 'DeckFinish' && decks.length) {
      const cur = decks[0].finish || 'Cedar'
      captionText = 'Deck surface · ' + decks.length + ' tiles'
      for (const name of ['Oak', 'Cedar', 'Stone', 'Clay']) {
        choice(name, () => finish('finish', name, decks), cur === name)
      }
      showTintChoices('floorColor', decks)
      return
    }
    if (page === 'DeckBase' && decks.length) {
      const firstDeck = decks[0]
      captionText = 'Deck height · ' + (firstDeck.lift || 0).toFixed(1) + ' m'
      const raise = delta => {
        const val = T.MathUtils.clamp((firstDeck.lift || 0) + delta, 0, 4)
        finish('lift', val, decks)
      }
      choice('− 0.5 m', () => raise(-.5))
      choice('+ 0.5 m', () => raise(.5))
      for (const type of ['Stilts', 'Slab', 'Columns']) {
        choice(type, () => finish('support', type, decks), (firstDeck.support || 'Stilts') === type)
      }
      return
    }
    if (page === 'RailStyle' && rails.length) {
      const cur = rails[0].style || 'Wood'
      captionText = (rails[0].kind === 'fence' ? 'Fence' : 'Railing') + ' style · ' + rails.length + ' selected'
      for (const type of ['Wood', 'White', 'Iron', 'Stone']) {
        choice(type, () => finish('style', type, rails), cur === type)
      }
      showTintChoices('color', rails)
      return
    }
    const group = whole()
    const run = getRun(edges)
    const first = group[0]
    if (!first) return
    if (page==='Doors' || page==='Windows') {
      captionText = run.length+' sections · '+run.length*2+' m wide'
      showOpenings(page==='Doors',run)
      return
    }
    if (page==='Base') {
      captionText = 'Whole house · '+first.lift.toFixed(1)+' m · Entry steps attach to doors'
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
      captionText = 'Whole house · Close walls to form a roof'
      for (const type of ['Gable','Shed','Flat','Glass','Skylight']) {
        choice(type,()=>{
          showRoof = true
          finish('roof',type,group)
        },first.roof===type)
      }
      showTintChoices('roofColor', group)
      return
    }
    if (page === 'Floor') {
      const storeyWalls = group.filter(edge => edge.f === f)
      const currentFinish = storeyWalls[0]?.floorFinish ?? 'Oak'
      for (const name of ['Oak','Cedar','Stone','Clay']) {
        choice(name,() => finish('floorFinish',name,storeyWalls),currentFinish===name)
      }
      showTintChoices('floorColor', storeyWalls)
      return
    }
    const exterior = page==='Outside'
    const property = exterior ? 'outer' : 'inner'
    const colorProp = exterior ? 'outerColor' : 'innerColor'
    const finishes = exterior ? ['Plaster','Cedar','Brick','Tin'] : ['Linen','Sage','Stripe','Panel']
    captionText = page+' · '+edges.length+' selected'
    for (const type of finishes) choice(type,()=>finish(property,type,edges),edges[0][property]===type)
    showTintChoices(colorProp, edges)
  }

  const erase = () => {
    const removed = selected()
    const removedDecks = selectedDecks()
    const removedRails = selectedRails()
    const removedPaths = selectedPaths()
    commit(()=>{
      if (removed.length) {
        clearPorts(state.walls, removed)
        state.walls = state.walls.filter(edge=>!ids.has(key(edge)))
      }
      if (removedDecks.length) {
        state.decks = state.decks.filter(d=>!deckIds.has(tile(d.x, d.z, d.f || 0)))
      }
      if (removedRails.length) {
        state.railings = state.railings.filter(r=>!railIds.has(key(r)))
      }
      if (removedPaths.length) {
        state.paths = state.paths.filter(p=>!pathIds.has(p.id))
      }
      ids.clear()
      deckIds.clear()
      railIds.clear()
      pathIds.clear()
      page = ''
      const upper = state.walls.some(edge=>edge.f) || state.decks.some(d=>d.f)
      if (!upper) {
        f = 0
        state.stairs = []
      }
    })
    if (!removed.length || !game.vfx) return
    const maxBursts = 6
    const step = removed.length > maxBursts ? removed.length/maxBursts : 1
    for (let cursor = 0; cursor < removed.length; cursor += step) {
      const edge = removed[Math.floor(cursor)]
      const cx = edge.x*2+1-edge.v
      const cz = edge.z*2+edge.v
      const baseY = elevation(edge)
      game.vfx.emitDeleteBurst(cx,baseY+story*.42,cz,baseY,.85)
    }
  }

  const showSelection = (edges, decks, rails, selPaths) => {
    const total = edges.length + decks.length + rails.length + selPaths.length
    if (selPaths.length && !edges.length && !decks.length && !rails.length) {
      captionHidden = true
      captionText = ''
      return
    }
    const run = getRun(edges)
    captionText = total+' selected · Tap more or hold a wall for building'
    choice('Clear',()=>{ clearAllSelections(); show() })
    if (edges.length) {
      choice('Outside',()=>setPage('Outside'))
      choice('Inside',()=>setPage('Inside'))
      if (run.length && run.length<=4) choice('Doors',()=>setPage('Doors'))
      if (run.length && run.length<=2) choice('Windows',()=>setPage('Windows'))
      const canHalf = edges.every(e => !e.port)
      if (canHalf) {
        const isHalf = edges.every(e => e.wallHeight === 'Half')
        choice(isHalf ? 'Full wall' : 'Half wall', () => finish('wallHeight', isHalf ? undefined : 'Half', edges), isHalf)
      }
      const owners = new Set(edges.map(edge=>plan.owners.get(edge)))
      const oneHouse = owners.size===1
      if (oneHouse) {
        choice('Floor',()=>setPage('Floor'))
        choice('Roof',()=>setPage('Roof'))
        choice('Base',()=>setPage('Base'))
        if (f === 1) {
          const upperCells = [...plan.rooms.entries()]
            .filter(([, c]) => c.owner === [...owners][0] && c.f === 1)
            .map(([k]) => k)
          if (upperCells.length) {
            const hasHole = upperCells.some(k => state.holes.includes(k))
            choice(hasHole ? 'Close loft' : 'Open below', () => {
              commit(() => {
                if (hasHole) {
                  state.holes = state.holes.filter(k => !upperCells.includes(k))
                } else {
                  const next = new Set(state.holes)
                  for (const k of upperCells.slice(0, Math.max(1, Math.floor(upperCells.length / 2)))) next.add(k)
                  state.holes = [...next]
                }
              })
            }, hasHole)
          }
        }
      }
    }
    if (decks.length) {
      choice('Deck surface', () => setPage('DeckFinish'))
      choice('Base', () => setPage('DeckBase'))
      const isCovered = decks.every(d => d.covered)
      choice(isCovered ? 'Open deck' : 'Porch roof', () => {
        showRoof = !isCovered
        finish('covered', !isCovered, decks)
      }, isCovered)
      if (decks.some(d => !d.f && (d.lift || 0) > 0.2)) {
        const hasSteps = decks.some(d => d.steps)
        choice(hasSteps ? 'No steps' : 'Steps', () => finish('steps', !hasSteps, decks), hasSteps)
      }
    }
    if (rails.length) {
      choice('Style', () => setPage('RailStyle'))
    }
    if (edges.length || decks.length || rails.length) {
      choice('Move', () => setPage('Move'))
      choice('Copy', copySelection)
    }
    choice('Erase',erase)
  }

  const show = () => {
    const active = mode==='build'
    const editing = mode!=='play'
    document.body.classList.toggle('architect',active)
    document.body.classList.toggle('editing',editing)
    detailChoices = []
    if (!active) {
      pushUi()
      return
    }
    captionHidden = false
    const showWallOptions = tool === 'Walls'
    const edges = selected()
    const decks = selectedDecks()
    const rails = selectedRails()
    const selPaths = selectedPaths()
    const anySelected = edges.length || decks.length || rails.length || selPaths.length
    if (anySelected && page) {
      showDetails(edges)
      pushUi()
      return
    }
    if (anySelected && tool === 'Select') {
      showSelection(edges, decks, rails, selPaths)
      pushUi()
      return
    }
    if (edges.length && tool === 'Openings') {
      const run = getRun(edges)
      captionText = 'Choose an opening'
      if (run.length && run.length <= 4) choice('Doors',() => setPage('Doors'))
      if (run.length && run.length <= 2) choice('Windows',() => setPage('Windows'))
      choice('Clear',() => { clearAllSelections(); show() })
      pushUi()
      return
    }
    if ((edges.length || decks.length || rails.length) && tool === 'Surfaces') {
      captionText = 'Choose a surface'
      if (edges.length) {
        choice('Outside',() => setPage('Outside'))
        choice('Inside',() => setPage('Inside'))
        choice('Floor',() => setPage('Floor'))
        choice('Roof',() => setPage('Roof'))
      }
      if (decks.length) choice('Deck surface',() => setPage('DeckFinish'))
      if (rails.length) choice('Style',() => setPage('RailStyle'))
      choice('Clear',() => { clearAllSelections(); show() })
      pushUi()
      return
    }
    if (tool === 'Paths' || tool === 'Greenery') {
      captionHidden = true
      captionText = ''
      pushUi()
      return
    }
    const hints = {
      Walls:'Drag a wall · Join the ends to make a room',
      Openings:'Select wall sections for a door or window',
      Decks: deckTool === 'Deck'
        ? 'Drag a rectangle to build a porch or deck'
        : deckTool === 'Railing'
          ? 'Drag along a deck or balcony edge for railings'
          : 'Drag along ground to build a garden fence',
      Surfaces:'Select a wall, deck or fence to change its finishes',
      Select:'Tap walls, decks, fences or paths · Hold a wall for its building',
      Stairs:'Drag across 3 clear tiles toward the landing',
      Paths:''
    }
    captionHidden = showWallOptions && hasBuiltRoom
    captionText = hints[tool] ?? ''
    pushUi()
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
    if (game.vfx) {
      const lift = existing?.lift || 0
      const wallY = base+lift+story*f
      const segments = []
      const nodeOrientations = new Map()
      for (const edge of state.walls) {
        if (edge.f !== f) continue
        const bit = edge.v ? 2 : 1
        for (const pt of [edge,end(edge)]) {
          const nodeKey = tile(pt.x,pt.z,f)
          nodeOrientations.set(nodeKey,(nodeOrientations.get(nodeKey) ?? 0) | bit)
        }
      }
      const seenCorners = new Set()
      const corners = []
      for (const edge of fresh) {
        const finish = end(edge)
        segments.push({startX:edge.x*2,startZ:edge.z*2,endX:finish.x*2,endZ:finish.z*2,y:wallY})
        for (const pt of [edge,finish]) {
          const nodeKey = tile(pt.x,pt.z,f)
          if (seenCorners.has(nodeKey)) continue
          seenCorners.add(nodeKey)
          if (nodeOrientations.get(nodeKey) === 3) {
            corners.push({x:pt.x*2,y:wallY,z:pt.z*2})
          }
        }
      }
      game.vfx.emitWallPlace(segments,corners)
    }
    hasBuiltRoom ||= plan.rooms.size > 0
    captionHidden = hasBuiltRoom
    captionText = run.length*2+' m · '+plan.rooms.size*4+' m² enclosed'
    pending = null
    pushUi()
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

  const addDecks = (from, to) => {
    const x0 = Math.min(from.x, to.x)
    const x1 = Math.max(from.x, to.x)
    const z0 = Math.min(from.z, to.z)
    const z1 = Math.max(from.z, to.z)
    if (x0 === x1 || z0 === z1) return
    const fresh = []
    const existing = state.decks.find(d => (d.f || 0) === f && Math.hypot(d.x - x0, d.z - z0) <= 6)
    const nearWall = state.walls.find(e => Math.hypot(e.x - x0, e.z - z0) <= 4)
    const base = existing?.base ?? nearWall?.base ?? (height(x0 * 2 + 1, z0 * 2 + 1) + .12)
    const lift = existing?.lift ?? nearWall?.lift ?? 0
    for (let x = x0; x < x1; x++) {
      for (let z = z0; z < z1; z++) {
        const wx = x * 2 + 1
        const wz = z * 2 + 1
        if (!land(wx, wz)) return game.toast('Choose dry ground for a deck')
        const k = tile(x, z, f)
        if (state.decks.some(d => tile(d.x, d.z, d.f || 0) === k)) continue
        fresh.push({
          id: game.uid(),
          x,
          z,
          f,
          base,
          lift,
          finish: existing?.finish || 'Cedar',
          support: existing?.support || 'Stilts',
          covered: false,
          roof: 'Flat'
        })
      }
    }
    if (!fresh.length) return
    commit(() => {
      state.decks.push(...fresh)
    })
  }

  const addRailings = (run, kind) => {
    const fresh = run.filter(edge => !state.railings.some(old => key(old) === key(edge)))
    if (!fresh.length) return
    const first = fresh[0]
    const nearWall = state.walls.find(e => Math.hypot(e.x - first.x, e.z - first.z) <= 4)
    const nearDeck = state.decks.find(d => Math.hypot(d.x - first.x, d.z - first.z) <= 4)
    const base = nearDeck?.base ?? nearWall?.base ?? (height(first.x * 2, first.z * 2) + .12)
    const lift = nearDeck?.lift ?? nearWall?.lift ?? 0
    const invalid = fresh.some(edge => !land(edge.x * 2 + 1 - edge.v, edge.z * 2 + edge.v))
    if (invalid) return game.toast('Place railings and fences on dry ground')
    commit(() => {
      for (const edge of fresh) {
        state.railings.push({
          id: game.uid(),
          ...edge,
          kind,
          style: kind === 'fence' ? 'Wood' : 'White',
          base,
          lift
        })
      }
    })
  }

  const addPath = rawPoints => {
    const simplified = simplifyPathPoints(rawPoints, 1.5)
    if (simplified.length < 2) return
    commit(() => {
      state.paths.push({
        id: game.uid(),
        points: simplified,
        surface: pathSurface,
        width: pathWidth
      })
    })
  }

  const getWallId = event => {
    setRay(event)
    return houses.pick(ray,f)
  }

  const chooseWall = (event,all) => {
    setRay(event)
    const isSelect = tool === 'Select'
    const isAdditive = isMultiSelect || Boolean(event?.shiftKey)
    const canPickWall = !isSelect || !selectFilter || selectFilter === 'Walls' || selectFilter === 'Openings' || selectFilter === 'Surfaces'
    const canPickDeckOrRail = isSelect
      ? (!selectFilter || selectFilter === 'Decks' || selectFilter === 'Surfaces')
      : tool === 'Surfaces'
    const canPickPath = isSelect
      ? (!selectFilter || selectFilter === 'Paths')
      : tool === 'Paths'
    const canPickObject = isSelect && !selectFilter

    if (canPickWall) {
      const id = houses.pick(ray,f)
      if (id) {
        const edge = state.walls.find(wall=>key(wall)===id)
        if (!edge) return
        if (all) return select(connected(state.walls,edge))
        const already = ids.has(id)
        if (isSelect && !isAdditive) {
          const wasOnly = already && ids.size === 1 && !deckIds.size && !railIds.size && !pathIds.size
          clearAllSelections()
          if (!wasOnly) ids.add(id)
        } else {
          if (already) ids.delete(id)
          else ids.add(id)
        }
        houses.highlight(ids, deckIds, railIds)
        paths.highlight(pathIds)
        show()
        return
      }
    }
    if (canPickDeckOrRail) {
      const railId = houses.pickRailing(ray, f)
      if (railId) {
        const already = railIds.has(railId)
        if (isSelect && !isAdditive) {
          const wasOnly = already && railIds.size === 1 && !ids.size && !deckIds.size && !pathIds.size
          clearAllSelections()
          if (!wasOnly) railIds.add(railId)
        } else {
          if (already) railIds.delete(railId)
          else railIds.add(railId)
        }
        houses.highlight(ids, deckIds, railIds)
        paths.highlight(pathIds)
        show()
        return
      }
      const deckId = houses.pickDeck(ray, f)
      if (deckId) {
        const already = deckIds.has(deckId)
        if (isSelect && !isAdditive) {
          const wasOnly = already && deckIds.size === 1 && !ids.size && !railIds.size && !pathIds.size
          clearAllSelections()
          if (!wasOnly) deckIds.add(deckId)
        } else {
          if (already) deckIds.delete(deckId)
          else deckIds.add(deckId)
        }
        houses.highlight(ids, deckIds, railIds)
        paths.highlight(pathIds)
        show()
        return
      }
    }
    if (canPickPath) {
      const pId = paths.pick(ray)
      if (pId) {
        const already = pathIds.has(pId)
        if (tool === 'Paths' || (isSelect && !isAdditive)) {
          const wasOnly = already && pathIds.size === 1 && !ids.size && !deckIds.size && !railIds.size
          clearAllSelections()
          if (!wasOnly) pathIds.add(pId)
        } else {
          if (already) pathIds.delete(pId)
          else pathIds.add(pId)
        }
        houses.highlight(ids, deckIds, railIds)
        paths.highlight(pathIds)
        show()
        return
      }
    }
    if (canPickObject) {
      const record = game.builder.pickObject(event)
      if (record) return inspect(record)
    }
    clearAllSelections()
    show()
  }

  const getCameraDrag = event => {
    const isPan = event.button === 1 || event.button === 2 && event.shiftKey
    if (isPan) return 'pan'
    if (event.button === 2) return 'orbit'
    if (mode === 'furnish') return 'pan'
    if (tool === 'Select' && page !== 'Move') return 'pan'
    return 'tool'
  }

  const groundPointAt = event => {
    setRay(event)
    const hit = game.ground ? ray.intersectObject(game.ground, false)[0] : null
    if (hit) return { x: hit.point.x, z: hit.point.z }
    const pt = pointAt(event)
    return pt ? { x: pt.point.x, z: pt.point.z } : null
  }

  const getGreeneryOptions = () => ({
    mixId: greeneryMix,
    asset: greeneryAsset,
    mode: greeneryMode,
    sizeId: greenerySize,
    density: greeneryDensity,
    scaleVariation: greeneryScaleVar
  })

  const detachBrushedRecords = list => {
    for (const rec of list) {
      const obj = game.objects.get(rec.uid)
      if (obj) {
        game.scenery?.remove(obj)
        game.objects.delete(rec.uid)
      }
      game.removeRecord?.(rec)
    }
    game.save?.()
  }

  const attachBrushedRecords = async list => {
    for (const rec of list) {
      await game.add?.(rec)
      game.appendRecord?.(rec)
    }
    game.save?.()
  }

  const commitGreeneryStroke = async result => {
    if (greeneryMode === 'erase') {
      if (!result.erasedIds.length) return
      const removed = []
      for (const uid of result.erasedIds) {
        const obj = game.objects.get(uid)
        const rec = obj?.userData?.record
        if (rec?.brushed) removed.push(rec)
      }
      if (!removed.length) return
      detachBrushedRecords(removed)
      game.history.record({
        undo: () => attachBrushedRecords(removed),
        redo: () => detachBrushedRecords(removed)
      })
      return
    }
    if (!result.placed.length) return
    const isBrushed = greeneryMode === 'brush'
    const created = result.placed.map(c => ({
      uid: game.uid(),
      asset: c.asset,
      x: c.x,
      z: c.z,
      r: c.r,
      scale: c.scale,
      lift: 0,
      ...(isBrushed ? { brushed: true } : {}),
      expanded: true,
      highlands: true
    }))
    await attachBrushedRecords(created)
    game.history.record({
      undo: () => detachBrushedRecords(created),
      redo: () => attachBrushedRecords(created)
    })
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
    const pathStart = (tool === 'Paths' || tool === 'Greenery') ? groundPointAt(event) : null
    canvas.setPointerCapture(event.pointerId)
    gesture = {
      from,origin:center.clone(),id:event.pointerId,x:event.clientX,y:event.clientY,
      cameraDrag,openingId,button:event.button,yaw:game.orbit.yaw,pitch:game.orbit.pitch,
      pathPoints: pathStart && land(pathStart.x, pathStart.z) ? [pathStart] : []
    }
    if (mode === 'build' && tool === 'Greenery' && event.button === 0 && pathStart) {
      greenery.startStroke(state.paths)
      const opts = getGreeneryOptions()
      if (greeneryMode === 'erase') {
        greenery.sampleEraseAt(pathStart.x, pathStart.z, opts, game.objects)
      } else if (greeneryMode === 'place') {
        greenery.sampleSingleAt(pathStart.x, pathStart.z, opts)
      } else {
        greenery.sampleScatterAt(pathStart.x, pathStart.z, opts, game.objects, houses.floorAt)
      }
      return
    }
    const canHold = mode === 'build' && tool === 'Select' && page !== 'Move' && event.button === 0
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
    if (!gesture && mode === 'build' && tool === 'Greenery' && !game.isPaused?.()) {
      const pt = groundPointAt(event)
      if (pt && land(pt.x, pt.z)) greenery.hover(pt.x, pt.z, getGreeneryOptions())
      return
    }
    if (gesture?.id!==event.pointerId) return
    event.stopImmediatePropagation()
    const distance = Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)
    if (distance<6 && !gesture.moved) return
    clearTimeout(gesture.timer)
    gesture.moved = true
    if (gesture.cameraDrag === 'pan') return pan(gesture,event)
    if (gesture.cameraDrag === 'orbit') return orbitDrag(gesture,event)

    if (tool === 'Greenery') {
      const pt = groundPointAt(event)
      if (!pt) return
      const opts = getGreeneryOptions()
      if (greeneryMode === 'erase') {
        greenery.sampleEraseAt(pt.x, pt.z, opts, game.objects)
      } else if (greeneryMode === 'place') {
        greenery.sampleSingleAt(pt.x, pt.z, opts)
      } else {
        greenery.sampleScatterAt(pt.x, pt.z, opts, game.objects, houses.floorAt)
      }
      return
    }

    if (tool === 'Paths') {
      const pt = groundPointAt(event)
      if (!pt || !land(pt.x, pt.z)) return
      const last = gesture.pathPoints.at(-1)
      if (!last || Math.hypot(pt.x - last.x, pt.z - last.z) >= 0.45) {
        gesture.pathPoints.push(pt)
        paths.setPreview(gesture.pathPoints, pathWidth, houses.floorAt)
        const spine = samplePathSpine(gesture.pathPoints, 0.8)
        const len = spine.at(-1)?.dist ?? 0
        ui?.setTelemetry?.({
          visible: true,
          text: `${len.toFixed(1)} m · ${pathSurface}`,
          x: Math.min(innerWidth - 70, Math.max(70, event.clientX)),
          y: Math.max(66, event.clientY - 28)
        })
      }
      return
    }

    const to = pointAt(event)
    if (!to) return
    const start = gesture.from
    if (tool === 'Select' && page === 'Move') {
      const dx = to.x - start.x
      const dz = to.z - start.z
      gesture.moveDelta = { dx, dz }
      const bounds = getSelectionBounds()
      if (bounds) {
        const cx = (bounds.minX + bounds.maxX) * 0.5 + dx * 2
        const cz = (bounds.minZ + bounds.maxZ) * 0.5 + dz * 2
        const w = Math.max(0.5, bounds.maxX - bounds.minX)
        const d = Math.max(0.5, bounds.maxZ - bounds.minZ)
        ghost.position.set(cx, grid.position.y + 0.08, cz)
        ghost.scale.set(w, 0.16, d)
        ghost.visible = true
      }
      updateSnapGuides(to, event, `Move ${dx >= 0 ? '+' : ''}${dx * 2} m, ${dz >= 0 ? '+' : ''}${dz * 2} m`)
      return
    }
    if (tool==='Stairs') return previewStairs(start,to)
    if (tool === 'Decks') {
      if (deckTool === 'Deck') {
        const w = Math.abs(to.x - start.x) * 2
        const d = Math.abs(to.z - start.z) * 2
        ghost.visible = w > 0 && d > 0
        if (ghost.visible) {
          ghost.position.set(start.x + to.x, grid.position.y + .02, start.z + to.z)
          ghost.scale.set(Math.max(.18, w), .08, Math.max(.18, d))
          updateSnapGuides(to, event, `${w} m × ${d} m · ${w * d} m²`)
        }
        return
      }
      const run = drawRun(start, to, f)
      ghost.visible = run.length > 0
      if (!ghost.visible) return
      const a = run[0]
      const b = end(run.at(-1))
      ghost.position.set(a.x + b.x, grid.position.y + .45, a.z + b.z)
      ghost.scale.set(Math.max(.16, 2 * (b.x - a.x)), .9, Math.max(.16, 2 * (b.z - a.z)))
      updateSnapGuides(to, event, `${run.length * 2} m · ${deckTool}`)
      return
    }
    if (tool!=='Walls') return
    const from = pending || start
    const run = getWallRun(from,to)
    ghost.visible = run.length>0
    if (!ghost.visible) return
    if (isRoomTool) {
      const w = Math.abs(to.x - from.x) * 2
      const d = Math.abs(to.z - from.z) * 2
      ghost.position.set(from.x+to.x,grid.position.y+.02,from.z+to.z)
      ghost.scale.set(Math.max(.18,w),.035,Math.max(.18,d))
      updateSnapGuides(to, event, `${w} m × ${d} m · ${w * d} m²`)
      return
    }
    const a = run[0]
    const b = end(run.at(-1))
    ghost.position.set(a.x+b.x,grid.position.y+.16,a.z+b.z)
    ghost.scale.set(Math.max(.18,2*(b.x-a.x)),.30,Math.max(.18,2*(b.z-a.z)))
    updateSnapGuides(to, event, `${run.length * 2} m`)
  }

  const cancel = () => {
    clearTimeout(gesture?.timer)
    ghost.visible = false
    paths.clearPreview()
    greenery.cancel()
    clearSnapGuides()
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
    houses.highlight(ids, deckIds, railIds)
    show()
  }

  const release = event => {
    if (gesture?.id!==event.pointerId) return
    event.stopImmediatePropagation()
    const session = gesture
    const greeneryResult = tool === 'Greenery' && session.button === 0 ? greenery.finishStroke() : null
    cancel()
    if (tool === 'Greenery' && session.button === 0 && greeneryResult) {
      void commitGreeneryStroke(greeneryResult)
      return
    }
    const to = pointAt(event)
    if (!to || session.held || session.button !== 0) return
    if (mode === 'furnish' && !session.moved) return game.builder.tap(event)
    if (mode === 'furnish') return
    if (tool === 'Select' && page === 'Move') {
      if (session.moveDelta && (session.moveDelta.dx !== 0 || session.moveDelta.dz !== 0)) {
        moveSelectionBy(session.moveDelta.dx, session.moveDelta.dz)
      }
      return
    }
    if (tool === 'Paths') {
      if (!session.moved) return chooseWall(event, false)
      if (session.pathPoints?.length >= 2) addPath(session.pathPoints)
      return
    }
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
    if (tool === 'Decks') {
      if (deckTool === 'Deck') {
        addDecks(session.from, to)
        return
      }
      const run = drawRun(session.from, to, f)
      if (run.length) addRailings(run, deckTool === 'Fence' ? 'fence' : 'railing')
      return
    }
    if (tool!=='Walls') return
    const start = pending || session.from
    const run = getWallRun(start,to)
    if (!run.length) {
      pending = pending ? null : start
      captionText = pending ? 'Tap the other end' : 'Drag to draw a wall'
      pushUi()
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
  const orbitStep = direction => {game.orbit.yaw += direction*Math.PI/4}
  canvas.addEventListener('contextmenu',event => {
    if (mode === 'play') return
    event.preventDefault()
  })
  const toggleGrid = () => {
    isGridEnabled = !isGridEnabled
    game.builder.setGridEnabled(isGridEnabled)
    pushUi()
  }
  const cycleWallView = () => {
    const states = ['Cutaway','Full','Down']
    const index = states.indexOf(wallView)
    wallView = states[(index+1)%states.length]
    showRoof = false
    show()
  }
  const toggleStorey = () => {
    cancelSingleTouch()
    game.builder.deselect()
    f = 1-f
    changeTool(tool)
  }
  const toggleRoomTool = () => {
    isRoomTool = !isRoomTool
    pending = null
    show()
  }
  const setDeckTool = next => {
    deckTool = next
    pending = null
    show()
  }
  const setPathSurface = next => {
    pathSurface = next
    const sel = selectedPaths()
    if (sel.length) {
      finish('surface', next, sel)
      return
    }
    show()
  }
  const setPathWidth = next => {
    pathWidth = next
    const sel = selectedPaths()
    if (sel.length) {
      finish('width', next, sel)
      return
    }
    show()
  }
  const eraseSelectedPath = () => {
    if (selectedPaths().length) erase()
  }
  const clearPathSelection = () => {
    pathIds.clear()
    paths.highlight(pathIds)
    show()
  }
  const setGreeneryMix = next => {
    greeneryMix = next
    greeneryAsset = null
    if (greeneryMode === 'erase') greeneryMode = 'brush'
    show()
  }
  const setGreeneryAsset = asset => {
    greeneryAsset = asset
    if (greeneryMode === 'erase') greeneryMode = 'place'
    show()
  }
  const setGreeneryMode = next => {
    greeneryMode = next
    show()
  }
  const setGreenerySize = next => {
    greenerySize = next
    show()
  }
  const setGreeneryDensity = next => {
    greeneryDensity = T.MathUtils.clamp(Number(next) || 0.6, 0.15, 1)
    pushUi()
  }
  const setGreeneryScaleVar = next => {
    greeneryScaleVar = T.MathUtils.clamp(Number(next) || 0, 0, 0.5)
    pushUi()
  }
  const getSolids = () => [...houses.solids, ...paths.solids]
  show()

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
    const inside = mode === 'play' && !isOverview ? houses.locate(game.avatar.position) : null
    paths.root.visible = !inside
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
  const getState = () => state
  return {
    inspect,distance,houses,paths,getSolids,aim,update,groundAt,level,exit,isEditing,orbitStep,
    cancel:cancelSingleTouch,setMode,toggleGrid,cycleWallView,toggleStorey,
    selectTool:changeTool,toggleSelect,setSelectFilter,toggleMultiSelect,
    toggleRoomTool,setDeckTool,setPathSurface,setPathWidth,
    eraseSelectedPath,clearPathSelection,
    setGreeneryMix,setGreeneryAsset,setGreeneryMode,setGreenerySize,setGreeneryDensity,setGreeneryScaleVar,
    getState
  }
}
