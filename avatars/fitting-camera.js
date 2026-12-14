const clamp = (value,min,max) => Math.min(max,Math.max(min,value))
const cycle = Math.PI*2
const frameTime = .32

const frames = {
  body:{height:.89,zoom:0},
  face:{height:1.39,zoom:.77},
  hair:{height:1.38,zoom:.62},
  top:{height:1.03,zoom:.54},
  bottom:{height:.72,zoom:.48},
  feet:{height:.22,zoom:.73},
  hands:{height:.84,zoom:.3},
  accessory:{height:1.33,zoom:.64}
}

const shortestTurn = yaw => Math.atan2(Math.sin(yaw),Math.cos(yaw))

export const createFittingCamera = parts => {
  const stage = parts.stage
  const camera = parts.camera
  const pointers = new Map()
  const radians = camera.fov*Math.PI/180
  const halfAngle = Math.tan(radians/2)
  let yaw = .24
  let zoom = 0
  let targetHeight = frames.body.height
  let fullDistance = 5
  let macroDistance = 1.6
  let visibleHeight = 500
  let animation = null
  let velocity = 0
  let lastTap = null
  let nextReset = null

  const resize = () => {
    const width = stage.clientWidth
    const height = stage.clientHeight
    if (!width || !height) return
    const upper = parts.top.getBoundingClientRect().bottom+8
    const lower = parts.tray.getBoundingClientRect().top-8
    visibleHeight = Math.max(140,lower-upper)
    const viewportShare = visibleHeight/height
    const aspect = width/height
    fullDistance = Math.max(1.02/(halfAngle*viewportShare),.57/(halfAngle*aspect))
    macroDistance = Math.max(.29/(halfAngle*viewportShare),.25/(halfAngle*aspect))
    const center = (upper+lower)/2
    const offset = height/2-center
    camera.setViewOffset(width,height,0,offset,width,height)
  }

  const frame = name => {
    const target = frames[name] ?? frames.body
    const nearestFront = yaw-shortestTurn(yaw)

    animation = {
      elapsed:0,fromYaw:yaw,toYaw:nearestFront,
      fromHeight:targetHeight,toHeight:target.height,
      fromZoom:zoom,toZoom:target.zoom
    }
    velocity = 0
  }

  const selectFrame = name => {
    nextReset = null
    frame(name)
  }

  const center = () => {
    const active = parts.getFrame()
    const initial = nextReset ?? active
    frame(initial)
    const shouldStartAtFace = initial === 'body'
    nextReset = shouldStartAtFace ? 'face' : 'body'
  }

  const getDistance = () => fullDistance*(macroDistance/fullDistance)**zoom

  const changeZoom = travel => {
    const precision = 1-zoom*.57
    zoom = clamp(zoom+travel*precision,0,1)
    if (zoom === 0) targetHeight = frames.body.height
  }

  const pan = travel => {
    if (zoom < .015) return
    const worldHeight = 2*getDistance()*halfAngle*visibleHeight/stage.clientHeight
    const heightChange = travel*worldHeight/visibleHeight
    targetHeight = clamp(targetHeight+heightChange,.09,1.82)
  }

  const moveSingle = (point,deltaX,deltaY,stamp) => {
    const travelX = point.x-point.startX
    const travelY = point.y-point.startY
    const travel = Math.hypot(travelX,travelY)
    if (!point.axis && travel < 6) return
    if (!point.axis) point.axis = Math.abs(travelX) > Math.abs(travelY) ? 'yaw' : 'pan'
    if (point.axis === 'pan') {
      pan(deltaY)
      return
    }
    const elapsed = Math.max(8,stamp-point.stamp)
    const radians = deltaX*.009
    yaw += radians
    velocity = clamp(radians/(elapsed/1000),-9,9)
  }

  const movePair = (point,other,beforeX,beforeY) => {
    const before = Math.hypot(beforeX-other.x,beforeY-other.y)
    const after = Math.hypot(point.x-other.x,point.y-other.y)
    const zoomChange = Math.log(Math.max(10,after)/Math.max(10,before))
    changeZoom(zoomChange*1.55)
    pan((point.y-beforeY)/2)
  }

  const handleStart = event => {
    const isSupported = event.button === 0 || event.button === 2
    if (!isSupported || pointers.size >= 2) return
    animation = null
    velocity = 0
    const axis = event.button === 2 ? 'pan' : null

    const point = {
      x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,
      stamp:event.timeStamp,started:event.timeStamp,axis,used:axis !== null
    }
    pointers.set(event.pointerId,point)
    stage.setPointerCapture(event.pointerId)
  }

  const handleMove = event => {
    const point = pointers.get(event.pointerId)
    if (!point) return
    const beforeX = point.x
    const beforeY = point.y
    point.x = event.clientX
    point.y = event.clientY
    const other = [...pointers.values()].find(pointer => pointer !== point)
    if (other) {
      point.used = true
      other.used = true
      velocity = 0
      movePair(point,other,beforeX,beforeY)
    }
    if (!other) moveSingle(point,point.x-beforeX,point.y-beforeY,event.timeStamp)
    point.stamp = event.timeStamp
    if (point.used || point.axis) nextReset = null
  }

  const handleEnd = event => {
    const point = pointers.get(event.pointerId)
    if (!point) return
    pointers.delete(event.pointerId)
    const wasFlick = point.axis === 'yaw' && event.timeStamp-point.stamp < 65
    if (!wasFlick) velocity = 0
    const isTap = event.type === 'pointerup' && !point.used && !point.axis && event.timeStamp-point.started < 320
    if (!isTap) {
      lastTap = null
      return
    }
    const tapDistance = lastTap ? Math.hypot(point.x-lastTap.x,point.y-lastTap.y) : Infinity
    const isDouble = lastTap && event.timeStamp-lastTap.stamp < 330 && tapDistance < 34
    if (isDouble) {
      lastTap = null
      center()
      return
    }
    lastTap = {x:point.x,y:point.y,stamp:event.timeStamp}
  }

  const handleWheel = event => {
    event.preventDefault()
    animation = null
    nextReset = null
    velocity = 0
    const unit = event.deltaMode === 1 ? 16 : 1
    const travel = clamp(-event.deltaY*unit,-150,150)
    changeZoom(travel*.002)
  }

  const glide = dt => {
    animation.elapsed += dt
    const progress = clamp(animation.elapsed/frameTime,0,1)
    const ease = 1-(1-progress)**3
    yaw = animation.fromYaw+(animation.toYaw-animation.fromYaw)*ease
    zoom = animation.fromZoom+(animation.toZoom-animation.fromZoom)*ease
    targetHeight = animation.fromHeight+(animation.toHeight-animation.fromHeight)*ease
    if (progress === 1) animation = null
  }

  const update = dt => {
    if (animation) glide(dt)
    const isCoasting = !animation && pointers.size === 0
    if (isCoasting) {
      yaw = (yaw+velocity*dt)%cycle
      velocity *= .92**(dt*60)
    }
    parts.turntable.rotation.y = yaw
    const distance = getDistance()
    camera.position.set(0,targetHeight,distance)
    camera.rotation.set(0,0,0)
  }

  const reset = () => {
    pointers.clear()
    lastTap = null
    nextReset = null
    animation = null
    velocity = 0
  }

  stage.onpointerdown = handleStart
  stage.onpointermove = handleMove
  stage.onpointerup = handleEnd
  stage.onpointercancel = handleEnd
  stage.onlostpointercapture = handleEnd
  stage.oncontextmenu = event => event.preventDefault()
  stage.addEventListener('wheel',handleWheel,{passive:false})

  const getFrontAngle = () => shortestTurn(yaw)
  return {resize,selectFrame,update,reset,getFrontAngle}
}
