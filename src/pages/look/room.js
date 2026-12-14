import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createMaterialPair,addOpenOcclusion} from '../../lib/engine/lighting/materials.js'

// A cutaway diorama room: plank floor, two walls, a window
// with real openings so sunlight and moonlight come through.
// Everything is flat color, like the models.

export const room = {
  halfWidth:2.5,
  halfDepth:2,
  wallHeight:2.7,
  wallThickness:.12,
  floorTop:0
}

export const windowOpening = {left:.9,right:2,bottom:.95,top:2.15}

const colors = {
  plank:new T.Color('#a2724a'),
  base:new T.Color('#2b221c'),
  backWall:new T.Color('#7f8f6e'),
  sideWall:new T.Color('#8b9a77'),
  cap:new T.Color('#2f2620'),
  trim:new T.Color('#ebe1cf')
}

export const floorColor = colors.plank

const wallSegment = .14
const plankSegment = .16

const createRandom = seed => {
  let state = seed

  const next = () => {
    state = (state*1664525+1013904223) >>> 0
    return state/4294967296
  }

  return next
}

const paintGeometry = (geometry,color) => {
  const count = geometry.attributes.position.count
  const values = new Float32Array(count*3)
  for (const vertexIndex of Array.from({length:count}).keys()) color.toArray(values,vertexIndex*3)
  geometry.setAttribute('color',new T.BufferAttribute(values,3))
  return geometry
}

// Box from its min and max corners, which reads more clearly
// than sizes plus centers when fitting walls around a window.
// Segment size splits faces into a grid, so baked occlusion
// can vary across large surfaces.
const createSpan = (min,max,color,segmentSize = Infinity) => {
  const width = max[0]-min[0]
  const height = max[1]-min[1]
  const depth = max[2]-min[2]
  const widthSegments = Math.max(1,Math.ceil(width/segmentSize))
  const heightSegments = Math.max(1,Math.ceil(height/segmentSize))
  const depthSegments = Math.max(1,Math.ceil(depth/segmentSize))
  const geometry = new T.BoxGeometry(width,height,depth,widthSegments,heightSegments,depthSegments)
  geometry.translate((min[0]+max[0])/2,(min[1]+max[1])/2,(min[2]+max[2])/2)
  return paintGeometry(geometry,color)
}

const createShellMesh = (name,geometries,roughness) => {
  const geometry = mergeGeometries(geometries)
  addOpenOcclusion(geometry)
  const source = new T.MeshStandardMaterial({color:'#ffffff',vertexColors:true,roughness})
  const pair = createMaterialPair(source,true)
  pair.crafted.userData.isAuthored = true
  pair.flat.userData.isAuthored = true
  pair.crafted.roughness = roughness
  const mesh = new T.Mesh(geometry,pair.crafted)
  mesh.name = name
  mesh.userData.craftedMaterial = pair.crafted
  mesh.userData.flatMaterial = pair.flat
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

const getPlankColor = random => {
  const color = colors.plank.clone()
  const lightnessShift = (random()-.5)*.09
  const hueShift = (random()-.5)*.012
  color.offsetHSL(hueShift,0,lightnessShift)
  return color
}

const createPlankRow = (rowStart,random) => {
  const plankWidth = .19
  const gap = .006
  const thickness = .03
  const planks = []
  let start = -room.halfWidth+random()*.9-.9

  for (const plankIndex of Array.from({length:12}).keys()) {
    const length = .8+random()*.9
    const isFirst = plankIndex === 0
    const left = isFirst ? -room.halfWidth : start
    const right = Math.min(start+length,room.halfWidth)
    start += length
    const isTooShort = right-left < .05
    if (isTooShort) continue
    const min = [left+gap/2,room.floorTop-thickness,rowStart+gap/2]
    const max = [right-gap/2,room.floorTop,rowStart+plankWidth-gap/2]
    planks.push(createSpan(min,max,getPlankColor(random),plankSegment))
    const reachedEnd = right >= room.halfWidth
    if (reachedEnd) break
  }

  return planks
}

const createFloor = () => {
  const random = createRandom(4211)
  const plankWidth = .19
  const rowCount = Math.ceil(room.halfDepth*2/plankWidth)
  const planks = []

  for (const rowIndex of Array.from({length:rowCount}).keys()) {
    const rowStart = -room.halfDepth+rowIndex*plankWidth
    const isPastFront = rowStart >= room.halfDepth
    if (isPastFront) continue
    planks.push(...createPlankRow(rowStart,random))
  }

  return createShellMesh('Floor planks',planks,.42)
}

const createBase = () => {
  const reach = .14
  const min = [-room.halfWidth-room.wallThickness-reach,-.34,-room.halfDepth-room.wallThickness-reach]
  const max = [room.halfWidth+reach,room.floorTop-.03,room.halfDepth+reach]
  const slab = createSpan(min,max,colors.base)
  return createShellMesh('Base',[slab],.9)
}

const createWalls = () => {
  const back = -room.halfDepth
  const backOuter = back-room.wallThickness
  const side = -room.halfWidth
  const sideOuter = side-room.wallThickness
  const bottom = room.floorTop-.03
  const top = room.wallHeight
  const opening = windowOpening

  const pieces = [
    createSpan([sideOuter,bottom,backOuter],[opening.left,top,back],colors.backWall,wallSegment),
    createSpan([opening.right,bottom,backOuter],[room.halfWidth,top,back],colors.backWall,wallSegment),
    createSpan([opening.left,bottom,backOuter],[opening.right,opening.bottom,back],colors.backWall,wallSegment),
    createSpan([opening.left,opening.top,backOuter],[opening.right,top,back],colors.backWall,wallSegment),
    createSpan([sideOuter,bottom,back],[side,top,room.halfDepth],colors.sideWall,wallSegment)
  ]

  return createShellMesh('Walls',pieces,.9)
}

const createTrim = () => {
  const back = -room.halfDepth
  const backOuter = back-room.wallThickness
  const side = -room.halfWidth
  const sideOuter = side-room.wallThickness
  const top = room.wallHeight
  const opening = windowOpening
  const frame = .06
  const mullion = .035
  const frameFront = back+.04
  const frameBack = backOuter-.01
  const middleX = (opening.left+opening.right)/2
  const middleY = (opening.bottom+opening.top)/2

  const pieces = [
    createSpan([sideOuter-.005,top,backOuter-.005],[room.halfWidth,top+.025,back],colors.cap),
    createSpan([sideOuter-.005,top,back],[side,top+.025,room.halfDepth],colors.cap),
    createSpan([side,0,back],[room.halfWidth,.1,back+.02],colors.trim,wallSegment),
    createSpan([side,0,back],[side+.02,.1,room.halfDepth],colors.trim,wallSegment),
    createSpan([opening.left,opening.bottom,frameBack],[opening.left+frame,opening.top,frameFront],colors.trim),
    createSpan([opening.right-frame,opening.bottom,frameBack],[opening.right,opening.top,frameFront],colors.trim),
    createSpan([opening.left,opening.top-frame,frameBack],[opening.right,opening.top,frameFront],colors.trim),
    createSpan([opening.left-.06,opening.bottom-.04,frameBack],[opening.right+.06,opening.bottom,back+.13],colors.trim),
    createSpan([middleX-mullion/2,opening.bottom,frameBack+.04],[middleX+mullion/2,opening.top,frameFront-.04],colors.trim),
    createSpan([opening.left,middleY-mullion/2,frameBack+.04],[opening.right,middleY+mullion/2,frameFront-.04],colors.trim)
  ]

  return createShellMesh('Trim',pieces,.6)
}

const createGlass = () => {
  const opening = windowOpening
  const width = opening.right-opening.left
  const height = opening.top-opening.bottom
  const geometry = new T.PlaneGeometry(width,height)
  addOpenOcclusion(geometry)

  const source = new T.MeshStandardMaterial({
    color:'#d7e7f2',
    roughness:.05,
    transparent:true,
    opacity:.16,
    depthWrite:false
  })

  const pair = createMaterialPair(source,true)
  pair.crafted.userData.isAuthored = true
  pair.flat.userData.isAuthored = true
  pair.crafted.roughness = .05
  const glass = new T.Mesh(geometry,pair.crafted)
  glass.position.set((opening.left+opening.right)/2,(opening.bottom+opening.top)/2,-room.halfDepth-room.wallThickness/2)
  glass.name = 'Window glass'
  glass.castShadow = false
  glass.userData.craftedMaterial = pair.crafted
  glass.userData.flatMaterial = pair.flat
  glass.userData.skipOcclusion = true
  return glass
}

export const getWindowCenter = () => {
  const x = (windowOpening.left+windowOpening.right)/2
  const y = (windowOpening.bottom+windowOpening.top)/2
  const z = -room.halfDepth-room.wallThickness/2
  return new T.Vector3(x,y,z)
}

export const createRoom = () => {
  const group = new T.Group()
  const floor = createFloor()
  const base = createBase()
  const walls = createWalls()
  const trim = createTrim()
  const glass = createGlass()
  const meshes = [floor,base,walls,trim,glass]
  for (const mesh of meshes) group.add(mesh)
  return {group,meshes,glass}
}
