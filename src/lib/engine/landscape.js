import * as T from 'three/webgpu'
import {attribute,positionWorld,positionLocal,float,vec2,vec3,vec4,sin,cos,atan,length,abs,mix,smoothstep,time,normalize,dot,pow,max,clamp,sqrt,cameraPosition} from 'three/tsl'
import {toSceneColor,glintBoost,glitterDirection,glitterStrength,waterLamps} from './lighting/display.js'
import {waterUniforms} from './waterPalette'

const ridges = [
  {x:-32,z:-28,width:28,depth:22,rise:18},
  {x:-16,z:-44,width:22,depth:18,rise:14},
  {x:-49,z:-9,width:15,depth:23,rise:10},
  {x:10,z:39,width:23,depth:22,rise:12},
  {x:30,z:46,width:17,depth:14,rise:9},
  {x:45,z:14,width:20,depth:21,rise:15},
  {x:-42,z:30,width:18,depth:18,rise:8},
  {x:24,z:-50,width:25,depth:13,rise:7}
]

const getRelief = (x,z) => {
  const east = x + 1.8*Math.sin(z*.25) + 1.1*Math.cos(x*.4+z*.22)
  const south = z + 2*Math.sin(x*.19) + .65*Math.sin(z*.47)
  let highest = 0

  for (const ridge of ridges) {
    const dx = (east-ridge.x*1.57)/ridge.width
    const dz = (south-ridge.z*1.57)/ridge.depth
    const radial = (dx**4+dz**4)**.25
    const profile = 1-T.MathUtils.smoothstep(radial,.21,1)
    const rise = profile*ridge.rise
    highest = Math.max(highest,rise)
  }

  const step = 3
  const tier = Math.floor(highest/step)
  const fraction = highest/step-tier
  const cliff = T.MathUtils.smoothstep(fraction,.23,.77)
  const shelf = (tier+cliff)*step
  const winding = Math.sin(x*.14+z*.17)
  const ramp = T.MathUtils.smoothstep(winding,.35,.9)
  const level = T.MathUtils.lerp(shelf,highest,ramp)
  return level
}

const getValley = (x,z) => {
  const center = 3 + 4*Math.sin(x*.14)
  const width = Math.abs(z-center)
  const crossSection = 1-T.MathUtils.smoothstep(width,1.2,6)
  const start = T.MathUtils.smoothstep(x,-60,-46)
  const finish = 1-T.MathUtils.smoothstep(x,-24,-12)
  const cut = crossSection*start*finish
  return cut
}

export const lake = {x:37,z:-31,width:16,depth:12}
export const plateau = 2.4
export const waterLine = .32

const getBasin = (x,z) => {
  const main = lakeDistance(x,z)*12
  const bend = 3+4*Math.sin(x*.14)
  const east = (x+35)/10
  const south = (z-bend)/3.7
  const valley = (Math.hypot(east,south)-1)*4
  const distance = Math.min(main,valley)
  return distance
}

// Rough meters to the closest sea, lake or stream water.
export const waterDistance = (x,z) => Math.min(shore(x,z),getBasin(x,z))

const getShelf = (x,z) => {
  const distance = getBasin(x,z)
  const underwater = distance < 0
  const lowerBank = distance < 1.65
  const upperBank = distance < 3.7
  if (underwater) return -3.2
  if (lowerBank) return -1.48
  if (upperBank) return -.72
  const valley = getValley(x,z)
  const hollow = valley > .42
  if (hollow) return -.72
  return 0
}



export const radius = angle => {
  const bays = 4.6*Math.sin(3*angle) + 3.2*Math.cos(5*angle)
  const coves = 1.8*Math.sin(8*angle) + 1.1*Math.cos(13*angle)
  const distance = 130 + bays + coves
  return distance
}

export const shore = (x,z) => {
  const angle = Math.atan2(z,x)
  const distance = radius(angle) - Math.hypot(x,z)
  return distance
}

export const lakeRadius = angle => {
  const edge = 1 + .13*Math.sin(3*angle) + .06*Math.cos(5*angle)
  return edge
}

export const lakeDistance = (x,z) => {
  const east = (x-lake.x)/lake.width
  const south = (z-lake.z)/lake.depth
  const angle = Math.atan2(south,east)
  const distance = Math.hypot(east,south) - lakeRadius(angle)
  return distance
}

const getBase = (x,z) => {
  const coast = shore(x,z)
  const level = Math.min(plateau,.56+coast*.22)
  return level
}

const side = 285
const half = side/2
const cells = new Array(side*side)
const indices = Array.from({length:side},(_,index) => index)
const tiers = [0,.64,1.78,2.55,4.1,5.1,6.8,7.5,8.65,10.3,11,12.4,13.5,15.2,16,18]

const getCell = (column,row) => {
  const outside = column < 0 || row < 0 || column >= side || row >= side
  if (outside) return null
  const index = row*side+column
  return cells[index]
}

const getLevel = (x,z) => {
  const coast = shore(x,z)
  const isSand = coast < 9
  if (isSand) return -.56
  const shelf = getShelf(x,z)
  const isBasin = shelf < 0
  if (isBasin) return shelf
  const inland = T.MathUtils.smoothstep(coast,13,22)
  const basin = getBasin(x,z)
  const transition = T.MathUtils.smoothstep(basin,3.7,6)
  const raw = getRelief(x,z)*inland*transition
  const isLow = raw <= 0
  if (isLow) return 0
  let best = 0
  for (const tier of tiers) {
    const closer = Math.abs(raw-tier) < Math.abs(raw-best)
    if (closer) best = tier
  }
  return best
}

// Offset shared edges while keeping integer build anchors inside.
const getBoundary = (index,phase) => {
  const offset = .29*Math.sin(index*2.1+phase)
  const edge = index-half+offset
  return edge
}

const getIndex = (coordinate,phase) => {
  const index = Math.floor(coordinate+half)
  const start = getBoundary(index,phase)
  const end = getBoundary(index+1,phase)
  const before = coordinate < start
  const after = coordinate >= end
  if (before) return index-1
  if (after) return index+1
  return index
}

const createCell = (column,row) => {
  const x = getBoundary(column,0)
  const z = getBoundary(row,1)
  const right = getBoundary(column+1,0)
  const bottom = getBoundary(row+1,1)
  const centerX = (x+right)/2
  const centerZ = (z+bottom)/2
  const level = getLevel(centerX,centerZ)
  const wet = level < -2
  const sand = level === -.56
  const a = getBase(x,z)+level
  const b = getBase(right,z)+level
  const c = getBase(x,bottom)+level
  const d = getBase(right,bottom)+level
  return {column,row,x,z,right,bottom,level,a,b,c,d,wet,sand}
}

export const height = (x,z) => {
  const column = getIndex(x,0)
  const row = getIndex(z,1)
  const cell = getCell(column,row)
  if (!cell) return 0
  const u = (x-cell.x)/(cell.right-cell.x)
  const v = (z-cell.z)/(cell.bottom-cell.z)
  const first = cell.a+(cell.b-cell.a)*u+(cell.c-cell.a)*v
  const second = cell.d+(cell.c-cell.d)*(1-u)+(cell.b-cell.d)*(1-v)
  const level = u+v <= 1 ? first : second
  return level
}

export const land = (x,z) => {
  const coast = shore(x,z)
  const elevation = height(x,z)
  const isDry = coast > .8 && elevation > .02
  return isDry
}

const getTint = cell => {
  if (cell.sand) return '#ffda9d'
  if (cell.wet) return '#597f71'
  const lower = cell.level < -1
  const upper = cell.level < 0
  const crest = cell.level >= 12
  if (lower) return '#80b965'
  if (upper) return '#87c665'
  if (crest) return '#bbd76f'
  return '#8cc960'
}

const getGrain = (x,z) => {
  const wave = Math.sin(x*18.77+z*53.13)*731.53
  const value = wave-Math.floor(wave)
  return value
}

const getGrass = (cell,x,y,z,neighbors) => {
  const shade = getTint(cell)
  const color = new T.Color(shade)
  const patches = Math.sin(x*.68+z*.14)*Math.cos(z*.59)
  const variation = .96+.085*patches+.055*getGrain(cell.x,cell.z)
  const isShaded = neighbors.some(other => other?.level > cell.level)
  const shadow = cell.sand ? .83 : .61
  const contact = isShaded ? shadow : 1
  color.multiplyScalar(variation*contact)
  return color
}

const pushFace = (data,points,colors) => {
  const offset = data.position.length/3
  for (const point of points) data.position.push(...point)
  for (const color of colors) data.color.push(color.r,color.g,color.b)
  data.index.push(offset,offset+1,offset+2,offset+2,offset+1,offset+3)
}

const getSlice = (point,depth) => {
  const y = point[1]-depth
  return [point[0],y,point[2]]
}

const grassEdge = new T.Color('#89c949')
const earth = new T.Color('#bf7850')
const turfDepth = .22

const addEdge = (data,cell,neighbor,left,right) => {
  if (!neighbor) return
  const drop = cell.level-neighbor.level
  const isHidden = drop <= 0
  if (isHidden) return

  const depth = Math.min(turfDepth,drop)
  const rimLeft = getSlice(left,depth)
  const rimRight = getSlice(right,depth)
  const turf = [left,right,rimLeft,rimRight]
  const green = [grassEdge,grassEdge,grassEdge,grassEdge]
  pushFace(data,turf,green)

  const hasSoil = drop > depth
  if (!hasSoil) return
  const footLeft = getSlice(left,drop)
  const footRight = getSlice(right,drop)
  const soil = [rimLeft,rimRight,footLeft,footRight]
  const brown = [earth,earth,earth,earth]
  pushFace(data,soil,brown)
}

const drawCell = (data,cell) => {
  const {column,row,x,z} = cell
  const north = getCell(column,row-1)
  const south = getCell(column,row+1)
  const east = getCell(column+1,row)
  const west = getCell(column-1,row)
  const a = [x,cell.a,z]
  const b = [cell.right,cell.b,z]
  const c = [x,cell.c,cell.bottom]
  const d = [cell.right,cell.d,cell.bottom]
  const colors = [
    getGrass(cell,...a,[north,west]),getGrass(cell,...c,[west,south]),
    getGrass(cell,...b,[north,east]),getGrass(cell,...d,[south,east])
  ]
  pushFace(data,[a,c,b,d],colors)
  addEdge(data,cell,north,a,b)
  addEdge(data,cell,east,b,d)
  addEdge(data,cell,south,d,c)
  addEdge(data,cell,west,c,a)
}

// Player builds snap to whole meters. Keep their sites dry.
const preserveBuilds = records => {
  for (const record of records) {
    const snapped = Number.isInteger(record.x) && Number.isInteger(record.z)
    if (!snapped) continue
    const column = getIndex(record.x,0)
    const row = getIndex(record.z,1)
    const cell = getCell(column,row)
    if (!cell?.wet) continue
    const level = -1.48
    const floor = plateau+level
    Object.assign(cell,{wet:false,level,a:floor,b:floor,c:floor,d:floor})
  }
}

// Height of the water surface at a point, or null over dry ground.
// Ponds and streams sit at waterLine, the sea at zero.
export const getWaterLevel = (x,z) => {
  const cell = getCell(getIndex(x,0),getIndex(z,1))
  if (cell?.wet) return waterLine
  return shore(x,z) < -.4 ? 0 : null
}

export const createGround = (records = []) => {
  const geometry = new T.BufferGeometry()
  const data = {position:[],color:[],index:[]}
  for (const row of indices) {
    for (const column of indices) cells[row*side+column] = createCell(column,row)
  }
  preserveBuilds(records)
  for (const cell of cells) drawCell(data,cell)
  const points = new T.Float32BufferAttribute(data.position,3)
  const colors = new T.Float32BufferAttribute(data.color,3)
  geometry.setAttribute('position',points)
  geometry.setAttribute('color',colors)
  geometry.setIndex(data.index)
  geometry.computeVertexNormals()
  return geometry
}

// The water colors are screen colors, pre-compensated for the
// renderer's tone mapping (see display.js). Scene fog applies on
// top, the same as it does for the land.
const createFlatWater = () => new T.MeshBasicNodeMaterial()

// A bright path on the water under the sun or moon: where the
// mirrored view direction lines up with the light.
const getGlitterPath = () => {
  const viewDirection = normalize(positionWorld.sub(cameraPosition))
  const mirrored = vec3(viewDirection.x,viewDirection.y.negate(),viewDirection.z)
  const alignment = max(dot(mirrored,glitterDirection),float(0))
  return pow(alignment,float(36)).mul(glitterStrength)
}

// Looking down shows the water itself. Toward grazing angles it
// mirrors more of the sky above (Fresnel).
const reflectSky = color => {
  const height = clamp(normalize(cameraPosition.sub(positionWorld)).y,0,1)
  const fresnel = pow(float(1).sub(height),float(3))
  const share = mix(waterUniforms.reflectFloor,waterUniforms.reflectPeak,fresnel)
  const sky = mix(waterUniforms.reflectionLow,waterUniforms.reflectionHigh,sqrt(height))
  return mix(color,sky,share)
}

const toDisplayColor = color => vec4(toSceneColor(clamp(color,0,1)),1)

// Warm pools under nearby lamps. Ripples move across each pool so
// it reads as light on water.
const getLampPools = ripple => {
  const shimmer = ripple.mul(.16).add(.8).add(smoothstep(1.5,2,ripple).mul(.6))
  const pools = waterLamps.reduce((total,lamp) => {
    const distance = length(positionWorld.sub(lamp.place.xyz))
    const reach = clamp(float(1).sub(pow(distance.div(lamp.place.w),float(2))),0,1)
    return total.add(lamp.color.mul(pow(reach,float(2))))
  },vec3(0))
  return pools.mul(shimmer)
}

export const createWater = () => {
  const material = createFlatWater()
  const p = positionWorld.xz
  const angle = atan(p.y,p.x)
  const edge = float(130).add(sin(angle.mul(3)).mul(4.6)).add(cos(angle.mul(5)).mul(3.2)).add(sin(angle.mul(8)).mul(1.8)).add(cos(angle.mul(13)).mul(1.1))
  const d = length(p).sub(edge)
  const waveA = sin(p.x.mul(1.9).add(p.y.mul(.8)).add(time.mul(.75)))
  const waveB = sin(p.y.mul(2.6).sub(p.x.mul(.5)).sub(time.mul(.6)))
  const wave = waveA.add(waveB)
  const color = mix(waterUniforms.oceanShallow,waterUniforms.oceanDeep,smoothstep(0,22,d))
  const foamEdge = abs(d.sub(.8).sub(wave.mul(.13)))
  const foam = float(1).sub(smoothstep(.08,.38,foamEdge))
  const glint = smoothstep(1.76,2,wave).mul(float(.11).mul(glintBoost.mul(4).add(1)).add(getGlitterPath().mul(.5)))
  const sheen = getGlitterPath().mul(.05)
  const highlights = waterUniforms.foam.mul(foam.mul(.22)).add(waterUniforms.glint.mul(glint.add(sheen)))
  material.colorNode = toDisplayColor(reflectSky(color).add(highlights).add(getLampPools(wave)))
  return material
}
export const createPondGeometry = () => {
  const geometry = new T.BufferGeometry()
  const positions = []
  const depths = []
  const indices = []

  const pushPoint = (x,z,edge) => {
    positions.push(x,waterLine,z)
    const distance = -getBasin(x,z)
    const depth = edge ? 0 : Math.max(.45,distance)
    depths.push(depth)
  }

  const isBank = (column,row) => {
    const neighbor = getCell(column,row)
    return !neighbor?.wet
  }

  for (const cell of cells) {
    if (!cell.wet) continue
    const {column,row,x,z,right,bottom} = cell
    const offset = depths.length
    const north = isBank(column,row-1)
    const south = isBank(column,row+1)
    const west = isBank(column-1,row)
    const east = isBank(column+1,row)
    const centerX = (x+right)/2
    const centerZ = (z+bottom)/2
    pushPoint(x,z,north || west || isBank(column-1,row-1))
    pushPoint(x,bottom,south || west || isBank(column-1,row+1))
    pushPoint(right,bottom,south || east || isBank(column+1,row+1))
    pushPoint(right,z,north || east || isBank(column+1,row-1))
    pushPoint(centerX,centerZ,false)
    const [a,b,c,d,center] = [offset,offset+1,offset+2,offset+3,offset+4]
    indices.push(a,b,center,b,c,center,c,d,center,d,a,center)
  }

  const vertices = new T.Float32BufferAttribute(positions,3)
  const attribute = new T.Float32BufferAttribute(depths,1)
  geometry.setAttribute('position',vertices)
  geometry.setAttribute('shoreDepth',attribute)
  geometry.setIndex(indices)
  return geometry
}

export const createPondMaterial = () => {
  const material = createFlatWater()
  const depthToBank = attribute('shoreDepth','float')
  const point = positionLocal.xz
  const rippleA = sin(point.x.mul(2).add(point.y.mul(.8)).add(time.mul(.8)))
  const rippleB = sin(point.y.mul(3.4).sub(time.mul(.65)))
  const ripple = rippleA.add(rippleB)
  const depth = smoothstep(0,4.6,depthToBank)
  const color = mix(waterUniforms.pondShallow,waterUniforms.pondDeep,depth)
  const rimEdge = abs(depthToBank.sub(.17).sub(ripple.mul(.025)))
  const rim = float(1).sub(smoothstep(.01,.09,rimEdge))
  const sparkle = smoothstep(1.84,2,ripple).mul(glintBoost.mul(3).add(1).add(getGlitterPath().mul(2.5)))
  const shadow = smoothstep(0,.42,depthToBank)
  const lit = color.mul(shadow.mul(.26).add(.74))
  const highlights = waterUniforms.foam.mul(rim.mul(.15)).add(waterUniforms.glint.mul(sparkle.mul(.14)))
  material.colorNode = toDisplayColor(reflectSky(lit).add(highlights).add(getLampPools(ripple)))
  return material
}
