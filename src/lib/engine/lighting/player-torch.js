import * as T from 'three/webgpu'
import {createLightMask,createMaskBank} from './light-mask.js'

const color = '#ffc98f'
const range = 5
const power = 9
const maskRefreshInterval = .15

export const createPlayerTorch = (world,waist) => {
  const torch = new T.Group()
  torch.position.set(.38,-.12,.29)
  torch.rotation.z = -.18
  torch.visible = false
  waist.add(torch)

  const handle = new T.Mesh(
    new T.CylinderGeometry(.045,.03,.32,8),
    new T.MeshStandardMaterial({color:'#61412d',roughness:.92})
  )
  const collar = new T.Mesh(
    new T.CylinderGeometry(.073,.047,.085,8),
    new T.MeshStandardMaterial({color:'#806040',roughness:.76})
  )
  collar.position.y = .14

  const flame = new T.Mesh(
    new T.SphereGeometry(.068,8,6),
    new T.MeshBasicMaterial({color:'#ffb65c',toneMapped:false})
  )
  flame.position.y = .235
  flame.scale.y = 1.55
  torch.add(handle,collar,flame)

  const light = new T.PointLight(color,0,range,2)
  world.scene.add(light)

  const maskBank = createMaskBank(1)
  const mask = createLightMask(light,false,maskBank,0)
  const maskEmitter = {anchor:light.position,direction:new T.Vector3(0,0,1),light:{kind:'fire'},cell:null}
  let maskDelay = 0

  const update = (dt,time,night,canShow) => {
    const nightShare = T.MathUtils.smoothstep(night,.45,.9)
    const isLit = canShow && nightShare > .005
    torch.visible = isLit

    if (!isLit) {
      light.intensity = 0
      maskDelay = 0
      return
    }

    const flicker = Math.sin(time*11)*.04+Math.sin(time*17)*.025
    flame.scale.y = 1.55+flicker*2
    flame.getWorldPosition(light.position)
    light.intensity = power*nightShare*(1+flicker)

    maskDelay -= dt
    if (maskDelay > 0) return
    maskEmitter.cell = world.locate?.(world.avatar.position)
    mask.set(maskEmitter,world)
    maskDelay = maskRefreshInterval
  }

  return {update}
}
