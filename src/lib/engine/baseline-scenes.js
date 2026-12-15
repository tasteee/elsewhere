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

const getRoom = params => {
  const house = buildHouse(
    [{x:-3,z:-2},{x:3,z:-2},{x:3,z:1},{x:-3,z:1},{x:-3,z:-2}],
    'Plaster','Gable'
  )
  const divider = run({x:0,z:-2},{x:0,z:1},house.walls[0].base,'Cedar','Gable')
  house.walls.push(...divider)
  house.walls[1].port = {id:'room-window',index:0,n:1,style:'Picture',kind:'window'}

  const usesPaper = params?.get('lamp') === 'paper'
  const lamp = usesPaper
    ? 'low-poly-lamps/low-poly-paper-column-floor-lamp.glb'
    : 'floor-lamps/floor-lamp-arc-lounge-lamp.glb'
  const items = [
    place('table','Shaker coffee table','coffee-tables/coffee-table-shaker-rectangle.glb',-3.1,-1.6),
    place('chair','Upholstered reading chair','armchairs/armchair-upholstered-reading.glb',-4.8,-2.65,{r:.65}),
    place('lamp','Floor lamp',lamp,-4.8,-3.5,{
      light:lit('lamp','#ffc487',1.4)
    }),
    place('console','Media console','media-consoles/media-console-low-modern-credenza.glb',-1.35,-3.35),
    place('screen','43-inch TV','low-poly-tvs-and-gaming/low-poly-tv-43-inch.glb',-1.35,-3.34,{
      lift:.75,light:lit('screen','#a6bcff',.8)
    }),
    place('rug','Petal rug','rugs/rug-scalloped-petal-rug.glb',-3,-1.6),
    place('dark-chair','Chair beyond the closed wall','armchairs/armchair-upholstered-reading.glb',1.5,-1.6)
  ]
  // Leaf cutouts and gold hardware, for comparing moods.
  if (params?.get('extras') === 'on') items.push(
    place('fern','Monstera','low-poly-houseplants/low-poly-monstera.glb',-2.5,.2),
    place('brass','Brass wall mirror','low-poly-wall-decor/low-poly-round-brass-mirror.glb',-2.4,-3.6,{lift:1.5})
  )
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

const getFixtures = params => {
  const room = getRoom(params)
  const divider = room.house.walls[19]
  divider.port = {id:'room-divider',index:0,n:1,style:'Oak',kind:'door',previewOpen:params.get('door') === 'open'}
  const ground = room.house.walls.slice(0,18)
  room.house.walls.push(...ground.map(edge => ({...edge,f:1,port:undefined})))
  room.house.stairs.push({x:2,z:0,dx:-1,dz:0,f:0})
  room.items.push(
    place('candle','Table candle','low-poly-christmas-indoor-decor/low-poly-christmas-candle-trio.glb',-3.1,-1.6,{lift:.69,light:lit('fire','#ffb27b',.34)}),
    place('pendant','Pendant','low-poly-light-fixtures/low-poly-dome-pendant-light.glb',-3.3,-.5,{lift:2.42,light:lit('bulb','#ffdbae',.55)}),
    place('mirror','Brass wall mirror','low-poly-wall-decor/low-poly-round-brass-mirror.glb',-2.5,-3.6,{lift:1.7,light:lit('ring','#fff2c0',.38)}),
    place('strings','Globe string lights','low-poly-christmas-string-lights/low-poly-christmas-lights-globe-g40.glb',-4.3,-3.7,{lift:2.5,light:lit('strip','#ffc383',.55)}),
    place('screen-chair','Chair in the screen wash','armchairs/armchair-upholstered-reading.glb',-1.95,-.71,{r:2.9}),
    place('upstairs','Upstairs lamp','low-poly-lamps/low-poly-paper-column-floor-lamp.glb',3.1,-2.2,{storey:1,light:lit('lamp','#83b4ff',1)})
  )
  if (params.get('view') === 'outside') {
    // The ground floor is partly buried from outside, so this view adds
    // an upstairs window facing the camera, by the upstairs lamp.
    room.house.walls[31].port = {id:'outside-window',index:0,n:1,style:'Picture',kind:'window'}
    room.camera = [1.8,10.1,15]
    room.target = [0,5.15,0]
    room.start = [-2,4.8]
    room.end = [2,4.8]
  }
  return room
}

const getStreet = () => {
  const street = getStorefront()
  for (const index of Array.from({length:24}).keys()) {
    const side = index%2 ? 1 : -1
    const z = 4+Math.floor(index/2)*1.5
    const x = side*(2.8+index%3*.34)
    street.items.push(place('street-light-'+index,'Street lantern',null,x,z,{
      asset:{id:'lamp',name:'Street lantern'},
      light:{...lit('lamp',side > 0 ? '#84b5ff' : '#ffbe86',.7+index%3*.23),anchor:[0,1.72,0]}
    }))
  }
  street.camera = [8,11,28]
  street.target = [0,3,9]
  street.start = [0,5]
  street.end = [0,20]
  return street
}

export const baselineScenes = {room:'Furnished room',storefront:'Neon storefront',shoreline:'Tree-lined shoreline',fixtures:'Fixture test',street:'Crowded street'}
const scenes = {room:getRoom,storefront:getStorefront,shoreline:getShoreline,fixtures:getFixtures,street:getStreet}

export const readBaseline = () => {
  const params = new URLSearchParams(location.search)
  const name = params.get('baseline')
  const isKnownScene = Object.hasOwn(scenes,name)
  if (!isKnownScene) return null

  const requestedTime = params.get('time')
  const isKnownTime = Object.hasOwn(baselineTimes,requestedTime)
  const time = isKnownTime ? requestedTime : 'noon'
  const overrides = {shadows:params.get('shadows') !== 'off',post:params.get('post') !== 'off'}
  return {name,time,hours:baselineTimes[time],mood:params.get('mood'),overrides,buildScene:() => scenes[name](params)}
}
