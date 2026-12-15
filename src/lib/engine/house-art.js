import * as T from 'three/webgpu'
import {tile,key,neighbors,elevation,story} from './plan.js'
import {height} from './landscape.js'
import {patchMaterial,addOpenOcclusion} from './lighting/materials.js'
import {vec3,vec4,uniform,positionLocal,smoothstep} from 'three/tsl'

const material = patchMaterial(new T.MeshLambertNodeMaterial({vertexColors:true,side:T.FrontSide}))
const wallMaterial = patchMaterial(new T.MeshLambertNodeMaterial({vertexColors:true,side:T.FrontSide}))
const wallBase = wallMaterial.colorNode
const wallContact = smoothstep(.025,.46,positionLocal.y).mul(.12).add(.88)
wallMaterial.colorNode = vec4(wallBase.rgb.mul(wallContact),wallBase.a)

const createGlassMaterial = () => {
  const material = new T.MeshPhysicalNodeMaterial({
    vertexColors:true,roughness:.24,metalness:.06,transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide
  })
  const glow = uniform(0)
  material.emissiveNode = vec3(1,.73,.4).mul(glow)
  return {material,glow}
}
const cube = new T.BoxGeometry(1,1,1).toNonIndexed().attributes.position
const colors = new Map()
const getColor = shade => {
  const cached = colors.get(shade)
  if (cached) return cached
  const color = new T.Color(shade)
  colors.set(shade,color)
  return color
}

// Batch siding, hardware and trim into one draw per selectable section.
const batch = (batchMaterial = material) => {
  const positions = []
  const shades = []
  const box = (x,y,z,w,h,d,shade,roll=0) => {
    const color = getColor(shade)
    const cos = Math.cos(roll)
    const sin = Math.sin(roll)
    for (const index of corners) {
      const a = cube.getX(index)*w
      const b = cube.getY(index)*h
      positions.push(x+a*cos-b*sin,y+a*sin+b*cos,z+cube.getZ(index)*d)
      shades.push(color.r,color.g,color.b)
    }
  }
  const finish = () => {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(shades,3))
    geometry.computeVertexNormals()
    const needsOcclusion = batchMaterial === material || batchMaterial === wallMaterial
    if (needsOcclusion) addOpenOcclusion(geometry)
    const mesh = new T.Mesh(geometry,batchMaterial)
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }
  return {box,finish}
}
const corners = Array.from({length:cube.count},(_,index)=>index)
const count = n => Array.from({length:n}).keys()
const trim = '#fff1d1'
const charcoal = '#334d50'
const skins = {Plaster:'#e9d9b3',Cedar:'#8f5d42',Brick:'#dfb999',Tin:'#718888',Linen:'#fff0ce',Sage:'#96c4a1',Stripe:'#eec6bb',Panel:'#8baac4'}

const decorate = (box,style,sign,x,y,w,h) => {
  const z = sign*.105
  const face = sign*.131
  box(x,y,z,w,h,.015,skins[style] || trim)
  const left = x-w/2
  const base = y-h/2
  if (style==='Cedar') {
    const rows = Math.ceil(h/.23)
    const pitch = h/rows
    for (const row of count(rows)) box(x,base+(row+.5)*pitch,face,w,pitch-.014,.052,row%3 ? '#bd8154' : '#d09262')
  }
  if (style==='Brick') {
    const rows = Math.ceil(h/.235)
    for (const row of count(rows)) {
      const offset = row%2 ? -.26 : 0
      for (const col of count(Math.ceil(w/.52)+1)) {
        const start = offset+col*.52
        const a = Math.max(0,start)
        const b = Math.min(w,start+.50)
        if (b<=a) continue
        const shade = (row+col)%3 ? '#b65e46' : '#ce7753'
        box(left+(a+b)/2,base+(row+.5)*h/rows,face,b-a,h/rows-.016,.05,shade)
      }
    }
  }
  if (style==='Tin') {
    const ribs = Math.ceil(w/.16)
    for (const rib of count(ribs)) {
      const center = left+(rib+.5)*w/ribs
      box(center,y,face,.083,h,.055,'#a8bfc0')
      box(center,y,sign*.162,.046,h,.023,'#c2d3cb')
    }
  }
  if (style==='Stripe' || style==='Panel') {
    const stripe = style==='Stripe'
    const spacing = stripe ? .19 : .48
    const shade = stripe ? '#fff0de' : '#557990'
    const width = stripe ? .07 : .025
    const repeats = Math.ceil(w/spacing)
    for (const step of count(repeats)) box(left+(step+.5)*w/repeats,y,face,width,h,.025,shade)
  }
  if (base<.01) box(x,.082,sign*.15,w,.16,.07,trim)
}

export const wallInfo = (edge,plan) => {
  const [a,b] = neighbors(edge)
  const front = plan.rooms.has(a)
  const back = plan.rooms.has(b)
  const outside = front ? -1 : 1
  const axis = edge.v ? -Math.PI/2 : 0
  const x = edge.x*2+1-edge.v
  const z = edge.z*2+edge.v
  const y = elevation(edge)
  return {x,y,z,axis,outside,front,back,owner:plan.owners.get(edge)}
}

export const makeWall = (edge,info) => {
  const art = batch(wallMaterial)
  const pane = edge.port?.kind === 'window' ? createGlassMaterial() : null
  const glassArt = pane ? batch(pane.material) : null
  const box = art.box
  const outside = edge.outer || 'Plaster'
  const inside = edge.inner || 'Linen'
  const panel = (x,y,w,h,box=art.box) => {
    box(x,y,0,w,h,.2,trim)
    decorate(box,info.front ? inside : outside,1,x,y,w,h)
    decorate(box,info.back || !info.front ? inside : outside,-1,x,y,w,h)
  }
  const port = edge.port
  const isWindow = port?.kind==='window'
  const isDoor = port && !isWindow
  if (!port) panel(0,1.6,2,story)
  if (port) {
    const full = port.style==='Full glass'
    const high = port.style==='High'
    const sill = high ? 1.95 : .83
    const bottom = full ? .10 : sill
    const top = full ? 3.04 : 2.75
    const first = port.index===0
    const last = port.index===port.n-1
    const lintel = isDoor ? 2.72 : top
    panel(0,(story+lintel)/2,2,story-lintel)
    if (isWindow) {
      panel(0,bottom/2,2,bottom)
      const middle = (top+bottom)/2
      glassArt.box(0,middle,0,2,top-bottom,.045,'#82cbd3')
      box(0,top-.12,.03,1.98,.10,.08,'#b0e6e5')
      box(0,bottom,0,2,.11,.37,trim)
      if (port.style==='Divided') {
        box(0,middle,0,2,.065,.14,trim)
        for (const x of [-.53,.53]) box(x,middle,0,.06,top-bottom,.14,trim)
      }
    }
    if (first) box(-.92,lintel/2,0,.16,lintel,.34,trim)
    if (last) box(.92,lintel/2,0,.16,lintel,.34,trim)
    box(0,lintel,0,2,.13,.37,trim)
  }
  // The cap sits proud of the siding so a lowered wall has one clean top face.
  const cap = target => target(0,3.16,0,2.005,.14,.34,trim)
  cap(box)
  const mesh = art.finish()
  mesh.position.set(info.x,info.y,info.z)
  mesh.rotation.y = info.axis
  mesh.userData.id = key(edge)
  const glass = glassArt?.finish() ?? null
  if (glass) glass.castShadow = false
  const makeStub = () => {
    const low = batch(wallMaterial)
    if (isWindow) {
      panel(0,1.6,2,story,low.box)
      cap(low.box)
      return low.finish().geometry
    }
    // A lowered doorway stays open: a thin threshold between its jambs.
    low.box(0,.2,0,2,.4,.24,trim)
    if (port.index===0) low.box(-.92,story/2,0,.16,story,.34,trim)
    if (port.index===port.n-1) low.box(.92,story/2,0,.16,story,.34,trim)
    return low.finish().geometry
  }
  const stub = port ? makeStub() : null
  return {mesh,glass,stub,glow:pane?.glow ?? null}
}

export const makeDoor = (port,info) => {
  const art = batch()
  const fullWidth = port.n*2-.33
  const isPair = port.style==='Double'
  const width = isPair ? fullWidth/2 : fullWidth
  const garage = port.kind==='garage'
  const color = port.style==='Oak' ? '#975a37' : charcoal
  art.box(0,1.32,0,width,2.64,.105,color)
  if (garage) {
    for (const row of count(8)) art.box(0,.17+row*.33,0,width,.30,.14,'#73928c')
    for (const col of count(port.n*2)) art.box(-width/2+width*(col+.5)/(port.n*2),2.13,0,.71,.21,.17,'#b6e6e2')
  }
  if (!garage) {
    for (const side of [-1,1]) {
      art.box(0,1.87,side*.065,width-.32,1.06,.045,'#90c8cd')
      art.box(0,.73,side*.065,width-.32,.79,.05,'#bc8653')
      art.box(width/2-.14,1.18,side*.105,.1,.27,.10,'#ffcf68')
    }
  }
  const mesh = art.finish()
  mesh.position.set(info.x+(port.n-1)*Math.cos(info.axis),info.y,info.z-(port.n-1)*Math.sin(info.axis))
  mesh.rotation.y = info.axis
  return mesh
}

export const makeFloor = (cell,edge,hole) => {
  const art = batch()
  const x = cell.x*2+1
  const z = cell.z*2+1
  const depth = Math.max(.13,cell.y-height(x,z))
  const finishes = {
    Oak:['#dca873','#b4afa1'],
    Stone:['#a7a8a3','#929794'],
    Clay:['#be8e77','#a87560']
  }
  const boards = finishes[edge.floorFinish] ?? finishes.Oak
  if (!hole) {
    art.box(0,-.10,0,2,.19,2,'#77513e')
    for (const row of count(7)) art.box(0,-.02,-1+(row+.5)*2/7,2,.04,.28,boards[row%2])
  }
  if (!cell.f && depth>.16) {
    const concrete = edge.support==='Slab'
    if (concrete) art.box(0,-depth/2,0,2,depth,2,'#b4afa1')
    if (!concrete) {
      const wood = edge.support==='Stilts'
      const size = wood ? .18 : .35
      const color = wood ? '#7c513c' : trim
      for (const dx of [-.84,.84]) for (const dz of [-.84,.84]) art.box(dx,-depth/2,dz,size,depth,size,color)
    }
  }
  const mesh = art.finish()
  mesh.position.set(x,cell.y,z)
  mesh.userData.softCorners = true
  return mesh
}

export const makeSteps = (start,dx,dz,rise,length,steps,width) => {
  const art = batch()
  const run = length/steps
  const tread = rise/steps
  for (const index of count(steps)) {
    const y = (index+1)*tread
    const z = run*(index+.5)
    art.box(0,y/2,z,width,y,run,'#996443')
    // The cap rises above the step body, so their top faces
    // are never flush (flush faces flicker).
    art.box(0,y-.015,z,width+.045,.05,run+.018,'#e2ac70')
  }
  const mesh = art.finish()
  mesh.position.copy(start)
  mesh.rotation.y = Math.atan2(dx,dz)
  return mesh
}

// Cover irregular plans with non-overlapping rectangular roof runs.
export const makeRoofs = (cells,style) => {
  const left = new Map(cells.map(cell=>[tile(cell.x,cell.z),cell]))
  const roofs = []
  for (const [id,cell] of left) {
    const {x,z,y} = cell
    let w = 1
    let d = 1
    for (const step of count(140)) {
      if (!left.has(tile(x+w,z))) break
      w += 1
    }
    for (const row of count(140)) {
      const complete = Array.from(count(w)).every(col=>left.has(tile(x+col,z+d)))
      if (!complete) break
      d += 1
    }
    for (const col of count(w)) for (const row of count(d)) left.delete(tile(x+col,z+row))
    const art = batch()
    art.box(0,0,0,2*w+.36,.18,2*d+.36,trim)
    const flat = style==='Flat'
    if (flat) art.box(0,.14,0,2*w+.22,.16,2*d+.22,charcoal)
    if (!flat) {
      const shed = style==='Shed'
      const peak = Math.min(3,w*.61)
      const sides = shed ? [1] : [-1,1]
      const run = shed ? 2*w+.45 : w+.22
      const angle = Math.atan2(peak,run)
      const length = Math.hypot(peak,run)
      const color = shed ? '#397372' : '#ba5442'
      for (const side of sides) {
        const center = shed ? 0 : side*run/2
        art.box(center,peak/2+.18,0,length+.08,.17,2*d+.52,color,-angle*side)
      }
      for (const column of count(16*w)) {
        const center = (column+.5)/8-w
        const slope = shed ? (w-center)/(2*w) : 1-Math.abs(center)/w
        const h = peak*slope+.18
        art.box(center,h/2,0,.125,h,2*d,'#d8a579')
      }
    }
    const roof = art.finish()
    roof.position.set(x*2+w,y+story,z*2+d)
    roofs.push(roof)
  }
  return roofs
}

export const getWallColor = style => skins[style] ?? trim
