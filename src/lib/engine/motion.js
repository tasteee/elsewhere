import * as T from 'three/webgpu'
import {height,land} from './landscape.js'
import {isOpeningAsset,walkThroughSill} from './openings.js'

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
const glideGravity = 24
const glideTrimSpeed = 10.6
const glideBaseLift = glideGravity/(glideTrimSpeed*glideTrimSpeed)
const glideDrag = .0065
const glideClimbBrake = .012
const glideEntrySpeed = 5.2
const glideEntryPitch = -.45
const glideMinSpeed = 2.6
const glideMaxSpeed = 26
const glideMinPitch = -1.12
const glideMaxPitch = .98
const wrapAngle = angle => Math.atan2(Math.sin(angle),Math.cos(angle))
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

// Models you can walk up: the collider follows their real surface instead of a flat box top.
const climbable = /\b(stairs?|staircase|ramps?|bleachers|boardwalk|dock|steps?)\b/
const notClimbable = /railing|rail\b|pickup|ramp channel|remnant|footing|bearing/
const isClimbable = name => climbable.test(name) && !notClimbable.test(name)

const maxCells = 64

// Highest surface point per cell over the model's footprint, in the object's local space.
// Computed once per object; scale is applied at lookup so resizing stays cheap.
const getHeightfield = (object,box) => {
  const cached = object.userData.heightfield
  if (cached) return cached
  const size = box.getSize(new T.Vector3())
  const cell = Math.max(.1,Math.max(size.x,size.z)/maxCells)
  const nx = Math.max(1,Math.ceil(size.x/cell))
  const nz = Math.max(1,Math.ceil(size.z/cell))
  const data = new Float32Array(nx*nz).fill(-Infinity)
  const matrix = new T.Matrix4()
  const inverse = object.matrixWorld.clone().invert()
  const a = new T.Vector3()
  const b = new T.Vector3()
  const c = new T.Vector3()
  const raster = (p,q,r) => {
    const minX = Math.min(p.x,q.x,r.x)
    const maxX = Math.max(p.x,q.x,r.x)
    const minZ = Math.min(p.z,q.z,r.z)
    const maxZ = Math.max(p.z,q.z,r.z)
    const ix0 = Math.max(0,Math.floor((minX-box.min.x)/cell))
    const ix1 = Math.min(nx-1,Math.floor((maxX-box.min.x)/cell))
    const iz0 = Math.max(0,Math.floor((minZ-box.min.z)/cell))
    const iz1 = Math.min(nz-1,Math.floor((maxZ-box.min.z)/cell))
    const det = (q.z-r.z)*(p.x-r.x)+(r.x-q.x)*(p.z-r.z)
    if (Math.abs(det) < 1e-9) return
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const px = box.min.x+(ix+.5)*cell
        const pz = box.min.z+(iz+.5)*cell
        const l1 = ((q.z-r.z)*(px-r.x)+(r.x-q.x)*(pz-r.z))/det
        const l2 = ((r.z-p.z)*(px-r.x)+(p.x-r.x)*(pz-r.z))/det
        const l3 = 1-l1-l2
        const e = -1e-4
        if (l1 < e || l2 < e || l3 < e) continue
        const y = l1*p.y+l2*q.y+l3*r.y
        const index = iz*nx+ix
        if (y > data[index]) data[index] = y
      }
    }
  }
  object.updateMatrixWorld(true)
  object.traverse(part => {
    if (!part.isMesh) return
    const geometry = part.geometry
    const position = geometry.attributes.position
    if (!position) return
    matrix.multiplyMatrices(inverse,part.matrixWorld)
    const index = geometry.index
    const count = index ? index.count : position.count
    for (let i = 0; i < count; i += 3) {
      const i0 = index ? index.getX(i) : i
      const i1 = index ? index.getX(i+1) : i+1
      const i2 = index ? index.getX(i+2) : i+2
      a.fromBufferAttribute(position,i0).applyMatrix4(matrix)
      b.fromBufferAttribute(position,i1).applyMatrix4(matrix)
      c.fromBufferAttribute(position,i2).applyMatrix4(matrix)
      raster(a,b,c)
    }
  })
  const field = {cell,nx,nz,minX:box.min.x,minZ:box.min.z,data}
  object.userData.heightfield = field
  return field
}

// A solid part of a wall item, as a local box. Walls with holes give several.
const wallPartCollider = (object,box) => {
  const scale = object.scale.x
  const size = box.getSize(new T.Vector3()).multiplyScalar(scale)
  const center = object.localToWorld(box.getCenter(new T.Vector3()))
  const angle = object.rotation.y
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const reach = Math.hypot(size.x,size.z)/2+radius
  const touches = (east,south) => {
    const dx = east-center.x
    const dz = south-center.z
    if (dx*dx+dz*dz > reach*reach) return false
    const gapX = Math.max(0,Math.abs(dx*cos-dz*sin)-size.x/2)
    const gapZ = Math.max(0,Math.abs(dx*sin+dz*cos)-size.z/2)
    return gapX*gapX+gapZ*gapZ < radius*radius
  }
  return {bottom:center.y-size.y/2,top:center.y+size.y/2,touches}
}

export const getCollider = object => {
  if (object.userData.suppressed) return null
  if (object.userData.wallBoxes) {
    object.updateMatrixWorld(true)
    return object.userData.wallBoxes.map(box => wallPartCollider(object,box))
  }
  const asset = object.userData.record.asset
  const folder = asset.model?.split('/')[0] || ''
  const name = asset.name.toLowerCase()
  const passable = soft.test(name) || soft.test(folder)
  if (passable) return null
  const box = getLocalBox(object)
  // Door frames and leaves reaching the floor are walk-through; windows stay solid.
  if (isOpeningAsset(asset) && box.min.y*object.scale.x < walkThroughSill) return null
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
  if (!isClimbable(name)) return {bottom,top,touches}

  const field = getHeightfield(object,box)
  const base = object.position.y
  // Surface height under a world point; the lookup clamps to the edge so the avatar's own
  // radius behaves like it does for flat boxes. Cells with no geometry give -Infinity.
  const topAt = (east,south) => {
    const dx = east-object.position.x
    const dz = south-object.position.z
    const localX = (dx*cos-dz*sin)/scale
    const localZ = (dx*sin+dz*cos)/scale
    const ix = T.MathUtils.clamp(Math.floor((localX-field.minX)/field.cell),0,field.nx-1)
    const iz = T.MathUtils.clamp(Math.floor((localZ-field.minZ)/field.cell),0,field.nz-1)
    const surface = field.data[iz*field.nx+ix]
    return surface === -Infinity ? -Infinity : base+surface*scale
  }
  return {bottom,top,touches,topAt}
}

export const createMotion = position => {
  let colliders = []
  let velocity = 0
  let grounded = true
  let queuedPresses = 0
  let hasAirJump = true
  let hasBoost = false
  let glideArmed = false
  let gliding = false
  let glideSpeed = 0
  let glidePitch = 0
  let glideHeading = 0
  let glideBank = 0
  let flipTime = flipDuration
  let stepOffset = 0
  let grace = 0
  const events = {
    didTakeoff:false,
    takeoffY:0,
    didLand:false,
    landingSpeed:0,
    didStartGlide:false,
    didPullUp:false
  }

  const resetGlide = () => {
    glideArmed = false
    gliding = false
    glideSpeed = 0
    glidePitch = 0
    glideBank = 0
  }

  const getFloor = (x,z,limit) => {
    let floor = height(x,z)
    for (const item of colliders) {
      const top = item.topAt ? item.topAt(x,z) : item.top
      const relevant = top > floor && top <= limit && item.touches(x,z)
      if (relevant) floor = top
    }
    return floor
  }

  const blocked = (x,z,y) => {
    const dry = land(x,z)
    if (!dry) return true
    const high = height(x,z) > y+.001
    if (high) return true
    const overlaps = colliders.some(item => {
      const top = item.topAt ? item.topAt(x,z) : item.top
      const intersects = top > y+.001 && item.bottom < y+body-.001 && item.touches(x,z)
      return intersects
    })
    return overlaps
  }

  const refresh = (objects,architecture=[]) => {
    colliders = Array.from(objects.values(),getCollider).flat().filter(Boolean)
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
      resetGlide()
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
      glideArmed = true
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

  const integrate = (dt,vx,vz,glideInput) => {
    grace = grounded ? .085 : grace-dt
    const pressed = queuedPresses > 0
    if (pressed) {
      queuedPresses -= 1
      launch()
    }
    flipTime = Math.min(flipDuration,flipTime+dt)
    stepOffset *= Math.exp(-dt*25)

    const wantsGlide = Boolean(glideInput?.hold)
    if (!grounded && glideArmed && !gliding && wantsGlide && velocity <= 0) {
      gliding = true
      glideHeading = glideInput.heading ?? Math.atan2(vx,vz)
      glideSpeed = Math.max(glideEntrySpeed,Math.hypot(vx,vz))
      glidePitch = glideEntryPitch
      glideBank = 0
      events.didStartGlide = true
    } else if (gliding && !wantsGlide) {
      gliding = false
      glideBank = 0
    }

    if (gliding) {
      const prevVy = glideSpeed*Math.sin(glidePitch)
      const turnInput = glideInput?.turnInput ?? 0
      const pitchInput = glideInput?.pitchInput ?? 0
      const desiredHeading = (glideInput?.heading ?? glideHeading) - turnInput*.45
      const headingError = wrapAngle(desiredHeading-glideHeading)
      const turnStep = headingError*(1-Math.exp(-dt*3.8))
      glideHeading = wrapAngle(glideHeading+turnStep)
      const turnRate = dt > 0 ? turnStep/dt : 0
      const bankTarget = T.MathUtils.clamp(-turnRate*.45+turnInput*.45,-1,1)
      glideBank += (bankTarget-glideBank)*(1-Math.exp(-dt*8))

      const liftScale = pitchInput < 0 ? .92 : pitchInput > 0 ? 1.15 : 1
      const climbBrake = glidePitch > 0 ? glideClimbBrake*Math.sin(glidePitch)*glideSpeed*glideSpeed : 0
      const accel = -glideGravity*Math.sin(glidePitch)-glideDrag*glideSpeed*glideSpeed-climbBrake
      glideSpeed = T.MathUtils.clamp(glideSpeed+accel*dt,glideMinSpeed,glideMaxSpeed)
      const pitchRate = glideBaseLift*liftScale*glideSpeed-(glideGravity*Math.cos(glidePitch))/glideSpeed
      glidePitch = T.MathUtils.clamp(glidePitch+pitchRate*dt,glideMinPitch,glideMaxPitch)

      const horizSpeed = glideSpeed*Math.cos(glidePitch)
      const gvx = Math.sin(glideHeading)*horizSpeed
      const gvz = Math.cos(glideHeading)*horizSpeed
      const startX = position.x
      const startZ = position.z
      travel(position.x+gvx*dt,position.z)
      travel(position.x,position.z+gvz*dt)
      const moved = Math.hypot(position.x-startX,position.z-startZ)
      const requested = horizSpeed*dt
      if (requested > .001 && moved < requested*.4) {
        glideSpeed = Math.max(glideMinSpeed,glideSpeed*Math.exp(-dt*6))
      }
      velocity = glideSpeed*Math.sin(glidePitch)
      if (prevVy < 0 && velocity >= 0) events.didPullUp = true
    } else {
      travel(position.x+vx*dt,position.z)
      travel(position.x,position.z+vz*dt)
      velocity = Math.max(-32,velocity-gravity*dt)
    }

    const floor = getFloor(position.x,position.z,position.y+.001)
    let next = position.y+velocity*dt
    for (const item of colliders) {
      const ceiling = item.bottom >= position.y+body-.001 && item.bottom < next+body
      if (!ceiling) continue
      const hit = item.touches(position.x,position.z)
      if (!hit) continue
      next = item.bottom-body
      velocity = 0
      if (gliding) glidePitch = Math.min(glidePitch,0)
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
      resetGlide()
      queuedPresses = 0
      flipTime = flipDuration
    }
    position.y = Math.max(floor,next)
  }

  /**
   * @param {number} dt
   * @param {number} vx
   * @param {number} vz
   * @param {{ hold?: boolean, heading?: number, pitchInput?: number, turnInput?: number } | null} [glideInput]
   */
  const advance = (dt,vx,vz,glideInput=null) => {
    events.didTakeoff = false
    events.didLand = false
    events.landingSpeed = 0
    events.didStartGlide = false
    events.didPullUp = false
    const count = Math.max(1,Math.ceil(dt*120))
    const interval = dt/count
    for (const tick of Array.from({length:count})) integrate(interval,vx,vz,glideInput)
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
    const pose = {
      progress,
      canFlip,
      canBoost,
      stepOffset,
      gliding,
      glideArmed,
      glideSpeed,
      glidePitch,
      glideBank
    }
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
