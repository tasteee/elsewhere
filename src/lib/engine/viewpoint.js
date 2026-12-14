import * as T from 'three/webgpu'
import {height} from './landscape.js'

const samples = Array.from({length:220},(_,index) => (index+1)*.25)

const getClearance = (focus,yaw,pitch,range,canShorten) => {
  const east = Math.sin(yaw)
  const south = Math.cos(yaw)
  const reach = range*Math.cos(pitch)
  let minimum = pitch

  for (const step of samples) {
    const pastEnd = step>reach
    if (pastEnd) break
    const x = focus.x+step*east
    const z = focus.z+step*south
    const slope = (height(x,z)-focus.y+.35)/step
    const required = Math.atan(slope)
    const blocked = canShorten && step>5 && required>minimum
    if (blocked) {
      const limit = (step-.3)/Math.cos(minimum)
      return {minimum,limit}
    }
    minimum = Math.max(minimum,required)
  }

  return {minimum,limit:range}
}

export const createViewpoint = camera => {
  let elevation = .78
  let arm = 54
  const target = new T.Vector3()

  const update = (focus,orbit,distance,mapBlend,building,speed) => {
    const follow = 1-T.MathUtils.smoothstep(mapBlend,0,.26)
    const lowAngle = 1-T.MathUtils.smoothstep(orbit.pitch,0,.38)
    const low = building ? 0 : lowAngle*follow
    const close = 4+distance*.22
    const range = T.MathUtils.lerp(distance,close,low)
    const requested = Math.max(0,orbit.pitch)
    const canShorten = low>0 && mapBlend<.01
    const clearance = getClearance(focus,orbit.yaw,requested,range,canShorten)
    const easedArm = T.MathUtils.lerp(arm,clearance.limit,speed)
    arm = Math.min(easedArm,clearance.limit)
    const easedPitch = T.MathUtils.lerp(elevation,clearance.minimum,speed)
    elevation = Math.max(clearance.minimum,easedPitch)
    const pitch = T.MathUtils.lerp(elevation,1.24,mapBlend)
    const reach = arm*Math.cos(pitch)
    const x = focus.x+reach*Math.sin(orbit.yaw)
    const z = focus.z+reach*Math.cos(orbit.yaw)
    const rise = focus.y+arm*Math.sin(pitch)+low*.25
    const floor = height(x,z)+.35
    const y = Math.max(rise,floor)
    camera.position.set(x,y,z)

    // Tilt the gaze independently once the camera is near ground.
    const lookUp = Math.max(0,-orbit.pitch)*low
    const headroom = Math.max(0,.31-Math.atan(.9/Math.max(1,reach)))
    const tilt = Math.min(lookUp,headroom)
    target.copy(focus)
    target.y += low*.25+reach*Math.tan(tilt)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    return arm
  }
  return update
}
