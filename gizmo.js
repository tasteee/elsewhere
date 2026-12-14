import * as T from 'three/webgpu'

const getMaterial = color => {
  const material = new T.MeshBasicMaterial({
    color,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,side:T.DoubleSide
  })
  return material
}

export const createGizmo = game => {
  const group = new T.Group()
  const lime = getMaterial(0xb3ff24)
  const outline = getMaterial(0x204333)
  const ring = new T.Group()
  const handles = document.getElementById('handles')
  const bounds = new T.Box3()
  const projected = new T.Vector3()
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  group.add(ring)
  game.scene.add(group)
  group.visible = false
  let radius = 1
  let target = null

  const addPart = (parent,geometry,material,order) => {
    const mesh = new T.Mesh(geometry,material)
    mesh.renderOrder = order
    parent.add(mesh)
    return mesh
  }

  const addBand = (width,material,order) => {
    const geometry = new T.RingGeometry(1-width,1+width,96)
    const mesh = addPart(ring,geometry,material,order)
    mesh.rotation.x = -Math.PI/2
  }
  addBand(.078,outline,22)
  addBand(.046,lime,23)
  const pointerShape = new T.ConeGeometry(.12,.26,3)
  for (const side of [-1,1]) {
    const tip = addPart(ring,pointerShape,lime,24)
    tip.position.x = side
    tip.rotation.x = side*Math.PI/2
  }

  const show = object => {
    target = object
    handles.hidden = !object
    group.visible = Boolean(object)
    if (!object) return
    bounds.setFromObject(object)
    const span = Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z)
    radius = Math.max(.55,span*.61)
    ring.position.copy(object.position)
    ring.position.y += .05
  }

  const update = () => {
    if (!target) return
    const camera = game.camera
    const distance = camera.position.distanceTo(ring.position)
    const unit = distance*2*Math.tan(camera.fov*Math.PI/360)/innerHeight
    const size = Math.max(radius,unit*39)
    ring.scale.setScalar(size)
    projected.copy(target.position)
    projected.y = bounds.max.y
    projected.project(camera)
    const x = (1+projected.x)*innerWidth/2
    const y = (1-projected.y)*innerHeight/2
    const left = T.MathUtils.clamp(x,59,innerWidth-59)
    const panelHeight = document.getElementById('panel').offsetHeight
    const top = T.MathUtils.clamp(y-46,96,innerHeight-panelHeight-48)
    handles.style.transform = 'translate3d('+left+'px,'+top+'px,0) translate(-50%,-50%)'
    group.updateMatrixWorld()
  }

  const pick = event => {
    if (!target) return null
    const camera = game.camera
    const x = event.clientX
    const y = event.clientY
    pointer.set(x/innerWidth*2-1,1-y/innerHeight*2)
    ray.setFromCamera(pointer,camera)
    const plane = new T.Plane(new T.Vector3(0,1,0),-ring.position.y)
    const hit = ray.ray.intersectPlane(plane,projected)
    if (!hit) return null
    const gap = Math.abs(projected.distanceTo(ring.position)-ring.scale.x)
    const tolerance = Math.max(ring.scale.x*.09,camera.position.distanceTo(hit)*12/innerHeight)
    if (gap > tolerance) return null
    const center = ring.position.clone().project(camera)
    const direction = pointer.x < center.x ? -1 : 1
    return {type:'turn',direction}
  }

  const preview = position => {
    target = null
    group.visible = Boolean(position)
    handles.hidden = true
    if (!position) return
    ring.position.copy(position)
    ring.position.y += .04
    ring.scale.setScalar(.78)
  }
  return {show,update,pick,preview}
}
