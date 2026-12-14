import {weatherUniforms} from './weather.js'
import * as T from 'three/webgpu'
import {attribute,vertexColor,positionLocal,normalLocal,texture,varying,float,vec2,vec3,vec4,abs,max,dot,step,mix,dFdx,dFdy} from 'three/tsl'

const size = 64

const createTile = () => {
  const pixels = new Uint8Array(size*size)
  pixels.fill(128)
  let seed = 712

  const random = () => {
    seed = (seed*1664525+1013904223) >>> 0
    const fraction = seed/4294967296
    return fraction
  }

  const dots = Array.from({length:116})
  for (const dot of dots) {
    const x = Math.floor(random()*size)
    const y = Math.floor(random()*size)
    const width = 1+Math.floor(random()*4)
    const shade = random()>.5 ? 206 : 47
    const isChip = width>2 && random()>.4
    const columns = Array.from({length:width}).keys()
    for (const offset of columns) {
      const column = (x+offset)%size
      pixels[y*size+column] = shade
      const hasLowerEdge = isChip && offset>0
      if (hasLowerEdge) pixels[((y+1)%size)*size+column] = shade
    }
  }

  const texture = new T.DataTexture(pixels,size,size,T.RedFormat)
  texture.wrapS = T.RepeatWrapping
  texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

// Per-vertex work: cliff faces get a darker east side, and every
// vertex gets flat soil coordinates (across the face, and down it).
const buildVertexShading = () => {
  const normal = normalLocal
  const position = positionLocal
  const isSide = step(abs(normal.y),float(.01))
  const color = vertexColor().rgb
  const isRedder = step(color.g,color.r)
  const isSoil = isSide.mul(isRedder)
  const eastDark = max(normal.x,float(0)).mul(.22)
  const northLight = max(normal.z.negate(),float(0)).mul(.08)
  const sideShade = float(1).sub(eastDark).add(northLight)
  const shade = mix(float(1),sideShade,isSide)
  const across = position.x.add(position.z)
  const depth = dot(abs(normal.xz),position.xz)
  const down = position.y.add(depth.mul(.63))
  const soilUv = vec2(across,down).div(3.2)
  return {
    shadedColor:varying(color.mul(shade),'vCliffColor'),
    soilUv:varying(soilUv,'vSoilUv'),
    soilShare:varying(isSoil,'vSoilShare')
  }
}

// Soil fleck. The gradients are taken every pixel, outside any
// branch, so the texture lookup stays valid at soil edges.
const buildSoilColor = (tile,shading) => {
  const slopeX = dFdx(shading.soilUv)
  const slopeY = dFdy(shading.soilUv)
  const fleck = texture(tile,shading.soilUv).grad(slopeX,slopeY).r
  const fleckFactor = fleck.sub(.502).mul(.46).add(1)
  const isSoil = step(float(.5),shading.soilShare)
  const factor = mix(float(1),fleckFactor,isSoil)
  return shading.shadedColor.mul(factor)
}

export const createGroundMaterial = () => {
  const tile = createTile()
  const material = new T.MeshLambertNodeMaterial()
  const shading = buildVertexShading()
  const dry = buildSoilColor(tile,shading)
  const wet = dry.mul(float(1).sub(weatherUniforms.wet.mul(.29)))
  const cover = max(normalLocal.y,0).mul(weatherUniforms.snow.mul(.81))
  material.colorNode = vec4(mix(wet,vec3(.83,.9,.95),cover),1)
  return material
}
