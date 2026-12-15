import * as T from 'three/webgpu'
import {mix,screenUV,smoothstep,uniform,vec2} from 'three/tsl'

// The shared look of the fitting room and the tile portraits: a soft
// two-tone backdrop with a light pool behind the subject, and a contact
// shadow under the feet.
export const createBackdrop = (scene,top,bottom,glow) => {
  const colors = {
    top:uniform(new T.Color(top)),
    bottom:uniform(new T.Color(bottom)),
    glow:uniform(new T.Color(glow))
  }
  const fade = mix(colors.bottom,colors.top,screenUV.y.oneMinus())
  const distance = screenUV.sub(vec2(.5,.42)).mul(vec2(1.25,1)).length()
  scene.backgroundNode = mix(colors.glow,fade,smoothstep(0,.62,distance))
  return (nextTop,nextBottom,nextGlow) => {
    colors.top.value.set(nextTop)
    colors.bottom.value.set(nextBottom)
    colors.glow.value.set(nextGlow)
  }
}

const createShadowTexture = () => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'rgba(0,0,0,.55)')
  gradient.addColorStop(.45,'rgba(0,0,0,.28)')
  gradient.addColorStop(1,'rgba(0,0,0,0)')
  context.fillStyle = gradient
  context.fillRect(0,0,128,128)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

export const createContactShadow = (radius = .5) => {
  const material = new T.MeshBasicMaterial({map:createShadowTexture(),transparent:true,depthWrite:false})
  const shadow = new T.Mesh(new T.PlaneGeometry(radius*2,radius*2),material)
  shadow.rotation.x = -Math.PI/2
  shadow.position.y = .001
  return shadow
}
