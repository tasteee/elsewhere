import * as T from 'three/webgpu'
import {height,land} from './landscape.js'

const radius = .34
const body = 2.12
const step = .8
const gravity = 36
// Launch speeds are matched to gravity. To change how floaty a jump
// feels without changing its height, scale them by the square root.
const jumpSpeed = 13.35
const flipSpeed = 14.2
const boostSpeed = 11.75
const flipDuration = .42
const soft = /bush|shrub|hydrangea|rose|boxwood|hedge|lavender|azalea|tuft|flower bed|teacup|tea cup|rug|carpet/
const wood = /tree|maple|birch|palm|magnolia|cherry|dogwood|apple|oak|spruce|willow|pine|aspen|elm|cedar|sycamore|cypress|figs|banyan/
const structural = /\b(wall|house|cottage|fence|floor|car|truck|van|gate|building|shed|cabin|bench|sofa|rock)\b/

export const getLocalBox = object => {
  const box = new T.Box3()
  const matrix = new T.Matrix4()
  object.updateMatrixWorld(true)
  const inverse = object.matrixWorld.clone().invert()
  object.traverse(part => {
    if (!part.isMesh) return
    const geometry = part.geometry
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    matrix.multiplyMatrices(inverse,part.matrixWorld)
    const local = geometry.boundingBox.clone().applyMatrix4(matrix)
    box.union(local)
  })
  return box
}

export const getCollider = object => {
  if (object.userData.suppressed) return null
  const asset = object.userData.record.asset
  const folder = asset.model?.split('/')[0] || ''
  const name = asset.name.toLowerCase()
  const passable = soft.test(name) || soft.test(folder)
  if (passable) return null
  const box = getLocalBox(object)
  const isCottage = asset.id==='cottage'
  if (isCottage) {
    box.min.set(-1.8,0,-1.5)
    box.max.set(1.8,box.max.y,1.5)
  }
  const empty = box.isEmpty()
  if (empty) return null
  const scale = object.scale.x
  const size = box.getSize(new T.Vector3()).multiplyScalar(scale)
  const vegetation = asset.category === 'vegetation' || asset.local
  const tree = vegetation && (wood.test(folder) || wood.test(name) || size.y > 3)
  if (vegetation && !tree) return null
  const span = Math.max(size.x,size.z)
  const tiny = span < .45 && size.y < .65
  if (tiny) return null
  const solid = tree || structural.test(name) || asset.category === 'vehicles'
  const big = span > .85 && size.y > .52 || size.y > 1.35
  if (!solid && !big) return null
  const center = box.getCenter(new T.Vector3())
  object.localToWorld(center)
  const trunk = T.MathUtils.clamp(size.y*.05,.15,1)
  const x = tree ? object.position.x : center.x
  const z = tree ? object.position.z : center.z
  const angle = object.rotation.y
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const bottom = center.y-size.y/2
  const top = center.y+size.y/2
  const reach = tree ? trunk+radius : Math.hypot(size.x,size.z)/2+radius

  const touches = (east,south) => {
    const dx = east-x
    const dz = south-z
    const outside = dx*dx+dz*dz > reach*reach
    if (outside) return false
    if (tree) return true
    const offsetX = Math.abs(dx*cos-dz*sin)-size.x/2
    const offsetZ = Math.abs(dx*sin+dz*cos)-size.z/2
    const gapX = Math.max(0,offsetX)
    const gapZ = Math.max(0,offsetZ)
    const hit = gapX*gapX+gapZ*gapZ < radius*radius
    return hit
  }
  return {bottom,top,touches}
}

export const createMotion = position => {
  let colliders = []
  let velocity = 0
  let grounded = true
  let queuedPresses = 0
  let hasAirJump = true
  let hasBoost = false
  let flipTime = flipDuration
  let stepOffset = 0
  let grace = 0
  const events = {didTakeoff:false,takeoffY:0,didLand:false,landingSpeed:0}

  const getFloor = (x,z,limit) => {
    let floor = height(x,z)
    for (const item of colliders) {
      const relevant = item.top > floor && item.top <= limit && item.touches(x,z)
      if (relevant) floor = item.top
    }
    return floor
  }

  const blocked = (x,z,y) => {
    const dry = land(x,z)
    if (!dry) return true
    const high = height(x,z) > y+.001
    if (high) return true
    const overlaps = colliders.some(item => {
      const intersects = item.top > y+.001 && item.bottom < y+body-.001 && item.touches(x,z)
      return intersects
    })
    return overlaps
  }

  const refresh = (objects,architecture=[]) => {
    colliders = Array.from(objects.values(),getCollider).filter(Boolean)
    colliders.push(...architecture)
    const floor = getFloor(position.x,position.z,position.y+step)
    position.y = Math.max(position.y,floor)
    const trapped = blocked(position.x,position.z,position.y)
    if (!trapped) return
    // Find a free spot when a build encloses the player.
    for (const index of Array.from({length:2400}).keys()) {
      const reach = .45*Math.sqrt(index)
      const x = position.x+reach*Math.cos(index*2.4)
      const z = position.z+reach*Math.sin(index*2.4)
      const y = height(x,z)
      const occupied = blocked(x,z,y)
      if (occupied) continue
      position.set(x,y,z)
      velocity = 0
      grounded = true
      hasAirJump = true
      hasBoost = false
      queuedPresses = 0
      flipTime = flipDuration
      stepOffset = 0
      return
    }
  }

  const travel = (x,z) => {
    const allowance = grounded ? step : 0
    const floor = getFloor(x,z,position.y+allowance)
    const rise = floor-position.y
    const steep = rise > allowance+.001
    if (steep) return
    const y = Math.max(floor,position.y)
    const occupied = blocked(x,z,y)
    if (occupied) return
    const climbed = y-position.y
    const isStep = grounded && climbed > .12
    if (isStep) stepOffset = Math.min(step,stepOffset+climbed)
    position.set(x,y,z)
  }

  const checkBoostReady = () => {
    const isFlipComplete = flipTime >= flipDuration
    const canBoost = hasBoost && isFlipComplete && !grounded
    return canBoost
  }

  const launch = () => {
    const canBoost = checkBoostReady()
    if (canBoost) {
      hasBoost = false
      velocity = boostSpeed
      return
    }

    const fromGround = grounded || grace > 0
    if (!fromGround && !hasAirJump) return
    if (fromGround) {
      events.didTakeoff = true
      events.takeoffY = position.y
    }
    grounded = false
    grace = 0
    stepOffset = 0
    velocity = fromGround ? jumpSpeed : flipSpeed
    if (fromGround) return
    hasAirJump = false
    hasBoost = true
    flipTime = 0
  }

  const integrate = (dt,vx,vz) => {
    grace = grounded ? .085 : grace-dt
    const pressed = queuedPresses > 0
    if (pressed) {
      queuedPresses -= 1
      launch()
    }
    flipTime = Math.min(flipDuration,flipTime+dt)
    stepOffset *= Math.exp(-dt*25)
    travel(position.x+vx*dt,position.z)
    travel(position.x,position.z+vz*dt)
    velocity = Math.max(-32,velocity-gravity*dt)
    const floor = getFloor(position.x,position.z,position.y+.001)
    let next = position.y+velocity*dt
    for (const item of colliders) {
      const ceiling = item.bottom >= position.y+body-.001 && item.bottom < next+body
      if (!ceiling) continue
      const hit = item.touches(position.x,position.z)
      if (!hit) continue
      next = item.bottom-body
      velocity = 0
    }
    const wasGrounded = grounded
    const preLandVelocity = velocity
    grounded = next <= floor && velocity <= 0
    if (grounded) {
      if (!wasGrounded) {
        events.didLand = true
        events.landingSpeed = Math.max(events.landingSpeed,Math.abs(preLandVelocity))
      }
      velocity = 0
      hasAirJump = true
      hasBoost = false
      queuedPresses = 0
      flipTime = flipDuration
    }
    position.y = Math.max(floor,next)
  }

  const advance = (dt,vx,vz) => {
    events.didTakeoff = false
    events.didLand = false
    events.landingSpeed = 0
    const count = Math.max(1,Math.ceil(dt*120))
    const interval = dt/count
    for (const tick of Array.from({length:count})) integrate(interval,vx,vz)
    return grounded
  }

  const jump = () => {
    const canBoost = checkBoostReady()
    const available = grounded || grace > 0 || hasAirJump || canBoost
    if (!available) return
    queuedPresses = Math.min(2,queuedPresses+1)
  }

  const getPose = () => {
    const progress = flipTime/flipDuration
    const canFlip = !grounded && hasAirJump && grace <= 0
    const canBoost = checkBoostReady()
    const pose = {progress,canFlip,canBoost,stepOffset}
    return pose
  }

  const canStandAt = (x,z,y) => {
    const floor = getFloor(x,z,y+.16)
    const isTooLow = floor < y-.42
    return !isTooLow && !blocked(x,z,Math.max(floor,y))
  }

  const isOnGround = () => grounded
  const getEvents = () => events

  return {refresh,advance,jump,getPose,canStandAt,isOnGround,getEvents}
}
