import * as T from 'three/webgpu'
import {createAvatar} from './wardrobe.js'
import {createBackdrop,createContactShadow} from './studio-set.js'

// Both sides are multiples of 64 so a WebGPU readback has no row padding.
const width = 192
const height = 256
const fov = 22

// One camera per category: middle height, half height and turn.
const crops = {
  look:{y:.88,h:.94,yaw:.3},
  top:{y:1.05,h:.23,yaw:.35},
  dress:{y:.83,h:.52,yaw:.3},
  bottom:{y:.68,h:.33,yaw:.35},
  feet:{y:.2,h:.29,yaw:.75},
  hosiery:{y:.37,h:.43,yaw:.4},
  tights:{y:.5,h:.5,yaw:.3},
  legLeft:{y:.37,h:.43,yaw:.4},
  legRight:{y:.37,h:.43,yaw:-.4},
  hands:{y:.92,h:.22,yaw:1.35},
  hat:{y:1.55,h:.3,yaw:.45},
  accessory:{y:1.51,h:.25,yaw:.5},
  earrings:{y:1.37,h:.21,yaw:.55},
  neck:{y:1.2,h:.21,yaw:.25},
  hair:{y:1.37,h:.42,yaw:.55},
  face:{y:1.44,h:.23,yaw:.12},
  eyes:{y:1.4,h:.15,yaw:0},
  Build:{y:.88,h:.94,yaw:.3},
  Shoulders:{y:1.13,h:.29,yaw:0},
  StraightChest:{y:1.08,h:.2,yaw:.95},
  Waist:{y:.97,h:.22,yaw:0},
  Hips:{y:.82,h:.25,yaw:0},
  underwear:{y:.92,h:.46,yaw:.3}
}

// Renders each tile on the player's own character with the live renderer,
// one per frame, so portraits always match their colors and shapes.
export const createThumbnailer = parts => {
  const scene = new T.Scene()
  createBackdrop(scene,'#4a4c59','#2b2c34','#6a6d7e')
  const camera = new T.PerspectiveCamera(fov,width/height,.1,30)
  const turntable = new T.Group()
  const fill = new T.HemisphereLight('#ffffff','#b9bfd6',1.7)
  const key = new T.DirectionalLight('#fff1dd',2.3)
  key.position.set(1.8,2.8,3)
  const rim = new T.DirectionalLight('#c8d8ff',1.6)
  rim.position.set(-2.6,2,-2)
  scene.add(turntable,fill,key,rim,createContactShadow(.45))

  const target = new T.RenderTarget(width,height,{samples:4})
  const cache = new Map()
  let queue = []
  let avatar = null
  let isBusy = false
  let deliver = () => {}

  const draw = () => {
    const renderer = parts.renderer
    const previousTarget = renderer.getRenderTarget()
    const previousOutput = renderer.getOutputRenderTarget()
    const exposure = renderer.toneMappingExposure
    renderer.toneMappingExposure = 1
    renderer.setRenderTarget(null)
    renderer.setOutputRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setOutputRenderTarget(previousOutput)
    renderer.setRenderTarget(previousTarget)
    renderer.toneMappingExposure = exposure
  }

  const readImage = async () => {
    const pixels = await parts.renderer.readRenderTargetPixelsAsync(target,0,0,width,height)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    const image = context.createImageData(width,height)
    const isBottomUp = parts.renderer.backend?.isWebGPUBackend !== true
    const row = width*4
    for (let line = 0; line < height; line++) {
      const from = (isBottomUp ? height-1-line : line)*row
      image.data.set(pixels.subarray(from,from+row),line*row)
    }
    for (let alpha = 3; alpha < image.data.length; alpha += 4) image.data[alpha] = 255
    context.putImageData(image,0,0)
    return canvas.toDataURL('image/webp',.9)
  }

  const shoot = async request => {
    if (!avatar) {
      avatar = createAvatar(parts.catalog(),await parts.baseScene())
      turntable.add(avatar.root)
    }
    const {appearance,crop} = request
    await avatar.setLook(appearance)
    avatar.setStance('stand')
    avatar.pose(0,0,0)
    const shot = crops[crop] ?? crops.look
    turntable.rotation.y = shot.yaw
    const distance = shot.h/Math.tan(fov*Math.PI/360)
    camera.position.set(0,shot.y,distance)
    camera.lookAt(0,shot.y,0)
    draw()
    return readImage()
  }

  const pump = async () => {
    if (isBusy) return
    isBusy = true
    while (queue.length) {
      await new Promise(requestAnimationFrame)
      const request = queue.shift()
      if (!request) break
      try {
        const url = cache.get(request.key) ?? await shoot(request)
        cache.set(request.key,url)
        // Old portraits fall out once a player has tried many colors.
        if (cache.size > 240) cache.delete(cache.keys().next().value)
        deliver(request.id,request.key,url)
      } catch (error) {
        console.warn('Unable to draw a wardrobe portrait',error)
      }
    }
    isBusy = false
  }

  // The newest request list wins, so scrolling ahead never waits behind
  // portraits that are no longer on screen.
  const request = list => {
    queue = []
    for (const {id,appearance,crop} of list) {
      const key = JSON.stringify([crop,appearance])
      const known = cache.get(key)
      if (known) deliver(id,key,known)
      else queue.push({id,key,crop,appearance})
    }
    pump()
  }

  const onReady = handler => {
    deliver = handler
  }

  return {request,onReady}
}
