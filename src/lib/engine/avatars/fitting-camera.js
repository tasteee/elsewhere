const clamp = (value,min,max) => Math.min(max,Math.max(min,value))
const cycle = Math.PI*2
const glideRate = 12
const startYaw = .24

// Subject boxes in model meters: the middle height, then half the height
// and half the width that must stay in view.
const frames = {
  body:{y:.88,h:.94,w:.42},
  face:{y:1.45,h:.25,w:.23},
  eyes:{y:1.43,h:.16,w:.18},
  hair:{y:1.36,h:.46,w:.35},
  top:{y:1.19,h:.48,w:.34},
  dress:{y:.88,h:.94,w:.42},
  bottom:{y:.68,h:.36,w:.32},
  underwear:{y:.95,h:.5,w:.34},
  feet:{y:.2,h:.27,w:.28},
  hosiery:{y:.38,h:.44,w:.28},
  tights:{y:.5,h:.5,w:.28},
  legLeft:{y:.38,h:.44,w:.28},
  legRight:{y:.38,h:.44,w:.28},
  hands:{y:.92,h:.4,w:.48},
  hat:{y:1.52,h:.36,w:.34},
  accessory:{y:1.48,h:.32,w:.3},
  earrings:{y:1.38,h:.21,w:.22},
  neck:{y:1.19,h:.25,w:.27}
}

const shortestTurn = yaw => Math.atan2(Math.sin(yaw),Math.cos(yaw))

export const createFittingCamera = parts => {
  const {stage,camera} = parts
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const pointers = new Map()
  const halfAngle = Math.tan(camera.fov*Math.PI/360)
  let frameName = 'body'
  let yaw = startYaw
  let turnTo = null
  let zoom = 0
  let pan = 0
  let velocity = 0
  let lastTap = null
  let tapTimer = 0
  let shot = null
  let saved = null
  const region = {x:0,y:0,width:1,height:1,stageWidth:1,stageHeight:1}

  // The visible stage is whatever the HUD and the sheet leave free. A
  // sheet that sits to the side narrows it instead of shortening it.
  const measure = () => {
    const width = stage.clientWidth
    const height = stage.clientHeight
    if (!width || !height) return false
    const top = parts.top.getBoundingClientRect().bottom+6
    const tray = parts.tray.getBoundingClientRect()
    const isSide = tray.width < width*.75 && tray.height > height*.6
    const bottom = isSide ? height-12 : tray.top-10
    const right = isSide ? tray.left-8 : width
    region.stageWidth = width
    region.stageHeight = height
    region.x = right/2
    region.width = Math.max(120,right)
    region.height = Math.max(140,bottom-top)
    region.y = top+region.height/2
    return true
  }

  const getFit = frame => {
    const share = region.height/region.stageHeight
    const aspect = region.stageWidth/region.stageHeight
    const widthShare = region.width/region.stageWidth
    return Math.max(frame.h/(halfAngle*share),frame.w/(halfAngle*aspect*widthShare))
  }

  const getGoal = () => {
    const frame = frames[frameName] ?? frames.body
    const full = getFit(frame)
    const near = Math.min(full,getFit({h:.2,w:.18}))
    const distance = full*(near/full)**zoom
    const height = zoom > .015 ? clamp(frame.y+pan,.08,1.8) : frame.y
    return {distance,height,x:region.x,y:region.y}
  }

  const selectFrame = (name,options = {}) => {
    if (name === frameName && !options.force) return
    frameName = name
    zoom = 0
    pan = 0
  }

  // A detail view borrows the camera and gives it back on the way out.
  const remember = () => {
    saved ??= {frameName,zoom,pan}
  }

  const restore = () => {
    if (!saved) return
    ;({frameName,zoom,pan} = saved)
    saved = null
  }

  const faceFront = () => {
    turnTo = yaw-shortestTurn(yaw)
    velocity = 0
  }

  const faceAngle = target => {
    turnTo = yaw+(target-shortestTurn(yaw))
    velocity = 0
  }

  const resetView = () => {
    zoom = 0
    pan = 0
    faceFront()
  }

  const changeZoom = travel => {
    zoom = clamp(zoom+travel*(1-zoom*.57),0,1)
    if (zoom === 0) pan = 0
  }

  const drag = travel => {
    if (zoom < .015) return
    const meters = 2*getGoal().distance*halfAngle/region.stageHeight
    const base = (frames[frameName] ?? frames.body).y
    pan = clamp(pan+travel*meters,.08-base,1.8-base)
  }

  const moveSingle = (point,deltaX,deltaY,stamp) => {
    const travelX = point.x-point.startX
    const travelY = point.y-point.startY
    if (!point.axis && Math.hypot(travelX,travelY) < 6) return
    point.axis ??= Math.abs(travelX) > Math.abs(travelY) ? 'yaw' : 'pan'
    if (point.axis === 'pan') return drag(deltaY)
    const elapsed = Math.max(8,stamp-point.stamp)
    const radians = deltaX*.009
    yaw += radians
    velocity = clamp(radians/(elapsed/1000),-9,9)
  }

  const movePair = (point,other,beforeX,beforeY) => {
    const before = Math.hypot(beforeX-other.x,beforeY-other.y)
    const after = Math.hypot(point.x-other.x,point.y-other.y)
    changeZoom(Math.log(Math.max(10,after)/Math.max(10,before))*1.55)
    drag((point.y-beforeY)/2)
  }

  const handleStart = event => {
    const isSupported = event.button === 0 || event.button === 2
    if (!isSupported || pointers.size >= 2) return
    velocity = 0
    turnTo = null
    clearTimeout(tapTimer)
    const axis = event.button === 2 ? 'pan' : null
    pointers.set(event.pointerId,{
      x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,
      stamp:event.timeStamp,started:event.timeStamp,axis,used:axis !== null
    })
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
  }

  const handleEnd = event => {
    const point = pointers.get(event.pointerId)
    if (!point) return
    pointers.delete(event.pointerId)
    const wasFlick = point.axis === 'yaw' && event.timeStamp-point.stamp < 65
    if (!wasFlick || motion.matches) velocity = 0
    const isTap = event.type === 'pointerup' && !point.used && !point.axis && event.timeStamp-point.started < 320
    if (!isTap) {
      lastTap = null
      return
    }
    const isDouble = lastTap && event.timeStamp-lastTap.stamp < 330
      && Math.hypot(point.x-lastTap.x,point.y-lastTap.y) < 34
    if (isDouble) {
      lastTap = null
      resetView()
      return
    }
    lastTap = {x:point.x,y:point.y,stamp:event.timeStamp}
    // Wait out the double tap before treating this as picking a garment.
    tapTimer = setTimeout(() => parts.onTap(point.x,point.y),340)
  }

  const handleWheel = event => {
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : 1
    changeZoom(clamp(-event.deltaY*unit,-150,150)*.002)
  }

  const update = dt => {
    if (!measure()) return
    const goal = getGoal()
    // The first frame starts a little wide, so the studio opens with a dolly in.
    if (!shot) shot = motion.matches ? goal : {...goal,distance:goal.distance*1.22}
    const ease = motion.matches || pointers.size === 2 ? 1 : 1-Math.exp(-glideRate*dt)
    for (const key of ['distance','height','x','y']) shot[key] += (goal[key]-shot[key])*ease
    if (turnTo !== null) {
      yaw += (turnTo-yaw)*ease
      if (Math.abs(turnTo-yaw) < .002) turnTo = null
    } else if (pointers.size === 0) {
      yaw = (yaw+velocity*dt)%cycle
      velocity *= .92**(dt*60)
    }
    parts.turntable.rotation.y = yaw
    const {stageWidth,stageHeight} = region
    camera.aspect = stageWidth/stageHeight
    camera.setViewOffset(stageWidth,stageHeight,stageWidth/2-shot.x,stageHeight/2-shot.y,stageWidth,stageHeight)
    camera.position.set(0,shot.height,shot.distance)
    camera.rotation.set(0,0,0)
  }

  const reset = () => {
    clearTimeout(tapTimer)
    pointers.clear()
    lastTap = null
    velocity = 0
    turnTo = null
    shot = null
    saved = null
    yaw = startYaw
    zoom = 0
    pan = 0
  }

  stage.onpointerdown = handleStart
  stage.onpointermove = handleMove
  stage.onpointerup = handleEnd
  stage.onpointercancel = handleEnd
  stage.onlostpointercapture = handleEnd
  stage.oncontextmenu = event => event.preventDefault()
  stage.onwheel = handleWheel

  const getFrontAngle = () => shortestTurn(yaw)
  return {selectFrame,remember,restore,faceFront,faceAngle,update,reset,getFrontAngle}
}
