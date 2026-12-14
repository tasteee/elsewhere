import * as T from 'three/webgpu'

const getMaterial = (color,opacity) => new T.MeshBasicMaterial({
  color,opacity,transparent:true,depthTest:true,depthWrite:false,toneMapped:false,side:T.DoubleSide
})

export const createGizmo = game => {
  const handles = document.getElementById('handles')
  const rotationHandle = document.getElementById('rotateHandle')
  const panel = document.getElementById('panel')
  const ring = new T.Group()
  const bounds = new T.Box3()
  const center = new T.Vector3()
  const projected = new T.Vector3()
  const radial = new T.Vector3()
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  const plane = new T.Plane(new T.Vector3(0,1,0))
  const segments = Array.from({length:65},(_,index) => {
    const angle = index*Math.PI/32
    return {x:Math.sin(angle),z:Math.cos(angle)}
  })
  let radius = 1
  let target = null

  const addBand = (color,opacity,order) => {
    const geometry = new T.RingGeometry(.98,1.02,64)
    const band = new T.Mesh(geometry,getMaterial(color,opacity))
    band.renderOrder = order
    band.rotation.x = -Math.PI/2
    band.frustumCulled = false
    ring.add(band)
    return geometry.attributes.position
  }

  const shadow = addBand(0x302821,.6,23)
  const outline = addBand(0xffffff,.85,24)
  game.scene.add(ring)
  ring.visible = false

  const resizeBand = (vertices,halfWidth) => {
    for (const [index,direction] of segments.entries()) {
      const inner = radius-halfWidth
      const outer = radius+halfWidth
      vertices.setXY(index,direction.x*inner,direction.z*inner)
      vertices.setXY(index+segments.length,direction.x*outer,direction.z*outer)
    }
    vertices.needsUpdate = true
  }

  const project = point => {
    projected.copy(point).project(game.camera)
    projected.x = (1+projected.x)*innerWidth/2
    projected.y = (1-projected.y)*innerHeight/2
  }

  const moveControl = (node,x,y) => {
    const left = T.MathUtils.clamp(x,25,innerWidth-25)
    const bottom = panel.getBoundingClientRect().top-28
    const top = T.MathUtils.clamp(y,92,Math.max(92,bottom))
    node.style.transform = 'translate3d('+left+'px,'+top+'px,0) translate(-50%,-50%)'
  }

  const setVisible = value => {
    handles.hidden = !value
    rotationHandle.hidden = !value
    ring.visible = value
  }

  const show = object => {
    target = object
    setVisible(Boolean(object))
    if (!object) return
    bounds.setFromObject(object)
    bounds.getCenter(center)
    ring.position.set(center.x,bounds.min.y+.055,center.z)
  }

  const update = () => {
    if (!target) return
    const camera = game.camera
    const distance = camera.position.distanceTo(ring.position)
    const unit = distance*2*Math.tan(camera.fov*Math.PI/360)/innerHeight
    const width = bounds.max.x-bounds.min.x
    const depth = bounds.max.z-bounds.min.z
    radius = Math.max(Math.hypot(width,depth)*.53,unit*39)
    resizeBand(shadow,unit*1.85)
    resizeBand(outline,unit*.95)

    let left = Infinity
    let right = -Infinity
    let top = Infinity
    let bottom = -Infinity
    for (const x of [bounds.min.x,bounds.max.x]) {
      for (const y of [bounds.min.y,bounds.max.y]) {
        for (const z of [bounds.min.z,bounds.max.z]) {
          radial.set(x,y,z)
          project(radial)
          left = Math.min(left,projected.x)
          right = Math.max(right,projected.x)
          top = Math.min(top,projected.y)
          bottom = Math.max(bottom,projected.y)
        }
      }
    }
    const mid = (left+right)/2
    const fitsAbove = top > 127
    const fitsRight = right < innerWidth-80
    const side = fitsRight ? right+31 : left-31
    moveControl(handles,fitsAbove ? mid : side,fitsAbove ? top-31 : (top+bottom)/2)

    radial.subVectors(camera.position,ring.position).setY(0).normalize()
    radial.multiplyScalar(radius).add(ring.position)
    project(radial)
    moveControl(rotationHandle,projected.x,projected.y)
  }

  const getRotation = event => {
    pointer.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2)
    ray.setFromCamera(pointer,game.camera)
    plane.constant = -ring.position.y
    const hit = ray.ray.intersectPlane(plane,radial)
    if (!hit) return null
    radial.sub(ring.position)
    const angle = Math.atan2(radial.x,radial.z)
    return {angle,isFree:radial.length() > radius*1.35}
  }

  return {show,update,getRotation,setVisible}
}
