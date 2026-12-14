import {height} from './landscape.js'
import {foliage} from './plants.js'
import {drawRun,span} from './plan.js'

export const baselineTimes = {noon:12,sunset:17.6,night:0}

const place = (id,name,model,x,z,options = {}) => {
  const asset = {id,name,model}
  return {uid:id,asset,x,z,lift:0,r:0,...options}
}

const lit = (kind,color,intensity) => ({kind,color,intensity,schedule:'night'})

const run = (from,to,base,paint,roof) => {
  const edges = drawRun(from,to,0)
  return edges.map(edge => ({...edge,base,lift:0,outer:paint,roof,support:'Slab'}))
}

const buildHouse = (corners,paint,roof) => {
  const starts = corners.slice(0,-1)
  const first = starts[0]
  const base = height(first.x*span,first.z*span)+.12
  const walls = starts.flatMap((point,index) => run(point,corners[index+1],base,paint,roof))
  return {walls,stairs:[]}
}

const getRoom = () => {
  const house = buildHouse(
    [{x:-3,z:-2},{x:3,z:-2},{x:3,z:1},{x:-3,z:1},{x:-3,z:-2}],
    'Plaster','Gable'
  )
  const divider = run({x:0,z:-2},{x:0,z:1},house.walls[0].base,'Cedar','Gable')
  house.walls.push(...divider)
  house.walls[1].port = {id:'room-window',index:0,n:1,style:'Picture',kind:'window'}

  const items = [
    place('table','Shaker coffee table','coffee-tables/coffee-table-shaker-rectangle.glb',-3.1,-1.6),
    place('chair','Upholstered reading chair','armchairs/armchair-upholstered-reading.glb',-4.8,-2.65,{r:.65}),
    place('lamp','Brass floor lamp','floor-lamps/floor-lamp-arc-lounge-lamp.glb',-4.8,-3.5,{
      light:lit('lamp','#ffc487',1.4)
    }),
    place('console','Media console','media-consoles/media-console-low-modern-credenza.glb',-1.35,-3.35),
    place('screen','43-inch TV','low-poly-tvs-and-gaming/low-poly-tv-43-inch.glb',-1.35,-3.34,{
      lift:.75,light:lit('screen','#a6bcff',.8)
    }),
    place('rug','Petal rug','rugs/rug-scalloped-petal-rug.glb',-3,-1.6),
    place('dark-chair','Chair beyond the closed wall','armchairs/armchair-upholstered-reading.glb',1.5,-1.6)
  ]
  return {house,items,camera:[-4.4,12.2,10.7],target:[-.45,5.05,-1.1],start:[-1.1,.55],end:[-4.7,.55]}
}

const getStorefront = () => {
  const house = buildHouse(
    [{x:-3,z:-2},{x:3,z:-2},{x:3,z:1},{x:-3,z:1},{x:-3,z:-2}],
    'Sage','Flat'
  )
  house.walls[13].port = {id:'shop-window',index:0,n:1,style:'Picture',kind:'window'}
  house.walls[12].port = {id:'shop-door',index:0,n:1,style:'Single',kind:'door'}

  const items = [
    place('neon','Open neon sign','commercial-signs-lighting/commercial-open-neon-sign.glb',-2.8,2.4,{
      lift:2.2,light:lit('strip','#ff407e',1.8)
    }),
    place('counter','Media console','media-consoles/media-console-low-modern-credenza.glb',-2.8,1.3,{
      light:lit('glow','#5bd5ff',1.5)
    }),
    place('shop-fern','Monstera','low-poly-houseplants/low-poly-monstera.glb',2.5,2.8)
  ]
  return {house,items,camera:[2.5,7.8,18],target:[-.4,3.9,1],start:[-4,5],end:[4,5]}
}

const getShoreline = () => {
  const trees = [
    ['birches',18,-37],['maples',19,-32],['cherry-blossoms',21,-26],
    ['dogwoods',24,-19],['magnolias',31,-16],['birches',40,-15]
  ]
  const items = trees.map(([kind,x,z],index) => {
    const uid = `shore-tree-${index}`
    return {uid,asset:foliage[kind],x,z,r:index}
  })
  const fire = place('campfire','Stone ring campfire','outdoor-home-kit/outdoor-campfire-stone-ring.glb',24,-20,{
    light:lit('fire','#ff9c62',1.2)
  })
  items.push(fire)
  const house = {walls:[],stairs:[]}
  return {house,items,camera:[9,15,-14],target:[31,2,-29],start:[18,-22],end:[23,-21]}
}

export const baselineScenes = {room:'Furnished room',storefront:'Neon storefront',shoreline:'Tree-lined shoreline'}
const scenes = {room:getRoom,storefront:getStorefront,shoreline:getShoreline}

export const readBaseline = () => {
  const params = new URLSearchParams(location.search)
  const name = params.get('baseline')
  const isKnownScene = Object.hasOwn(scenes,name)
  if (!isKnownScene) return null

  const requestedTime = params.get('time')
  const isKnownTime = Object.hasOwn(baselineTimes,requestedTime)
  const time = isKnownTime ? requestedTime : 'noon'
  const overrides = {shadows:params.get('shadows') !== 'off',post:params.get('post') !== 'off'}
  return {name,time,hours:baselineTimes[time],overrides,buildScene:scenes[name]}
}
