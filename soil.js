import * as T from 'three'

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

// Adjacent shady faces receive the same sky light.
// Keep the east face a little darker to show the corner.
const projectCliff = `
  #include <color_vertex>
  bool isSide = abs(normal.y) < 0.01;
  bool isSoil = isSide && color.r > color.g;
  if (isSide) {
    vColor.rgb *= 1.0 - 0.22 * max(normal.x, 0.0) + 0.08 * max(-normal.z, 0.0);
  }
  float across = position.x + position.z;
  float depth = dot(abs(normal.xz), position.xz);
  vSoil = vec3(across, position.y + depth * 0.63, 0.0);
  vSoil.xy /= 3.2;
  vSoil.z = isSoil ? 1.0 : 0.0;
`

const shadeSoil = `
  #include <color_fragment>
  vec2 dx = dFdx(vSoil.xy);
  vec2 dy = dFdy(vSoil.xy);
  if (vSoil.z > 0.5) {
    float fleck = textureGrad(soilTile, vSoil.xy, dx, dy).r;
    diffuseColor.rgb *= 1.0 + (fleck - 0.502) * 0.46;
  }
`

export const createGroundMaterial = () => {
  const tile = createTile()
  const material = new T.MeshLambertMaterial({vertexColors:true})
  const varying = 'varying vec3 vSoil;\n'

  material.onBeforeCompile = shader => {
    shader.uniforms.soilTile = {value:tile}
    const vertex = shader.vertexShader.replace('#include <color_vertex>',projectCliff)
    const fragment = shader.fragmentShader.replace('#include <color_fragment>',shadeSoil)
    shader.vertexShader = varying+vertex
    shader.fragmentShader = varying+'uniform sampler2D soilTile;\n'+fragment
  }

  return material
}
