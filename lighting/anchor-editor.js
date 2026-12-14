import * as T from 'three/webgpu'
import {getFixture} from './fixtures.js'

export const createAnchorEditor = options => {
  const marker = options.marker
  const camera = options.camera
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  const plane = new T.Plane()
  const position = new T.Vector3()
  let drag = null

  const update = () => {
    const object = options.getObject()
    const light = options.getLight()
    const isOpen = object && light && options.isOpen()
    marker.hidden = !isOpen
    if (!isOpen) return
    const fixture = getFixture(object,light)
    object.localToWorld(position.fromArray(fixture.local))
    position.project(camera)
    marker.hidden = position.z < -1 || position.z > 1
    marker.style.left = (position.x*.5+.5)*100+'%'
    marker.style.top = (.5-position.y*.5)*100+'%'
  }

  marker.onpointerdown = event => {
    const object = options.getObject()
    const light = options.getLight()
    if (!object || !light) return
    const fixture = getFixture(object,light)
    const world = object.localToWorld(position.fromArray(fixture.local))
    const forward = camera.getWorldDirection(new T.Vector3())
    plane.setFromNormalAndCoplanarPoint(forward,world)
    drag = {object,id:event.pointerId,previous:object.userData.record.light}
    marker.setPointerCapture(event.pointerId)
  }

  marker.onpointermove = event => {
    if (drag?.id !== event.pointerId) return
    pointer.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2)
    ray.setFromCamera(pointer,camera)
    const hit = ray.ray.intersectPlane(plane,position)
    if (!hit) return
    drag.object.worldToLocal(position)
    const anchor = position.toArray().map(value => Math.round(value*100)/100)
    drag.anchor = anchor
    options.preview(anchor)
  }

  marker.onpointerup = event => {
    if (drag?.id !== event.pointerId) return
    const previous = drag.previous
    const anchor = drag.anchor
    drag.object.userData.record.light = previous
    drag = null
    if (anchor) options.commit(anchor)
  }

  const cancel = () => {
    if (!drag) return
    drag.object.userData.record.light = drag.previous
    drag = null
  }

  marker.onpointercancel = cancel
  marker.onlostpointercapture = cancel
  return {update,cancel}
}
