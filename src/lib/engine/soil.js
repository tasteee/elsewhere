import {weatherUniforms} from './weather.js'
import {pathMapTexture,pathStyleMaskTexture,pathStyleMaskBTexture,PATH_MAP_HALF,PATH_MAP_SIZE} from './paths.js'
import {createPathTextureSets} from './pathTextures.js'
import * as T from 'three/webgpu'
import {
  vertexColor,positionLocal,normalLocal,texture,varying,
  float,vec2,vec3,vec4,abs,max,dot,step,smoothstep,clamp,mix,
  dFdx,dFdy,normalize,transformNormalToView
} from 'three/tsl'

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
// vertex gets flat soil coordinates + world-space path UVs.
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
  const pathUv = clamp(position.xz.add(PATH_MAP_HALF).div(PATH_MAP_SIZE),float(0),float(1))
  const upShare = smoothstep(float(.45),float(.75),normal.y)
  return {
    shadedColor:varying(color.mul(shade),'vCliffColor'),
    soilUv:varying(soilUv,'vSoilUv'),
    soilShare:varying(isSoil,'vSoilShare'),
    pathUv:varying(pathUv,'vPathUv'),
    worldXZ:varying(position.xz,'vWorldXZ'),
    upShare:varying(upShare,'vUpShare')
  }
}

const decodeWorldUpNormal = sample => vec3(
  sample.x.mul(2).sub(1),
  sample.z.mul(2).sub(1),
  sample.y.mul(2).sub(1)
)

// Evaluate both albedo and 3D surface normal for terrain + ground-painted paths.
const buildTerrainSurface = (tile,sets,shading) => {
  const slopeX = dFdx(shading.soilUv)
  const slopeY = dFdy(shading.soilUv)
  const fleck = texture(tile,shading.soilUv).grad(slopeX,slopeY).r
  const fleckFactor = fleck.sub(.502).mul(.46).add(1)
  const isSoil = step(float(.5),shading.soilShare)
  const factor = mix(float(1),fleckFactor,isSoil)
  const baseGrass = shading.shadedColor.mul(factor)

  // SDF coverage (0 outside -> ~0.5 edge -> 1 inside) and opaque style masks
  const sdf = texture(pathMapTexture,shading.pathUv).a
  const maskA = texture(pathStyleMaskTexture,shading.pathUv)
  const maskB = texture(pathStyleMaskBTexture,shading.pathUv)

  const wStone = maskA.r
  const wGravel = maskA.g
  const wConcrete = maskA.b
  const wAsphalt = maskB.r
  const wPlankBed = maskB.g

  // Sample crisp high-res tiled albedo (+ height in alpha) and matching normal maps
  const stoneUv = shading.worldXZ.div(2.5)
  const gravelUv = shading.worldXZ.div(1.45)
  const concreteUv = shading.worldXZ.div(3.2)
  const asphaltUv = shading.worldXZ.div(2.1)
  const dirtUv = shading.worldXZ.div(2.3)

  const stoneSample = texture(sets.stone.albedo,stoneUv)
  const gravelSample = texture(sets.gravel.albedo,gravelUv)
  const concreteSample = texture(sets.concrete.albedo,concreteUv)
  const asphaltSample = texture(sets.asphalt.albedo,asphaltUv)
  const dirtSample = texture(sets.dirt.albedo,dirtUv)

  const stoneN = decodeWorldUpNormal(texture(sets.stone.normal,stoneUv))
  const gravelN = decodeWorldUpNormal(texture(sets.gravel.normal,gravelUv))
  const concreteN = decodeWorldUpNormal(texture(sets.concrete.normal,concreteUv))
  const asphaltN = decodeWorldUpNormal(texture(sets.asphalt.normal,asphaltUv))
  const dirtN = decodeWorldUpNormal(texture(sets.dirt.normal,dirtUv))

  // Style-specific crisp edge functions (zero blurry airbrush edges!):
  // - Dirt: organic soil-clod height breakup + darker damp border
  const dirtEdge = smoothstep(float(.24),float(.60),sdf.add(dirtSample.a.sub(.5).mul(.46)))
  const dirtRim = smoothstep(float(.16),float(.48),sdf).sub(smoothstep(float(.48),float(.78),sdf))
  const dirtColor = dirtSample.rgb.mul(float(1).sub(dirtRim.mul(.14)))

  // - Stone: whole-stone height cutout so individual flagstones pop crisply out of grass
  const stoneSignal = sdf.add(stoneSample.a.mul(.48)).sub(.16)
  const stoneEdge = smoothstep(float(.39),float(.50),stoneSignal)
  const stoneContact = smoothstep(float(.27),float(.41),stoneSignal).mul(float(1).sub(stoneEdge))
  const stoneColor = stoneSample.rgb

  // - Gravel: scattered pebble height breakup at the border
  const gravelSignal = sdf.add(gravelSample.a.mul(.38)).sub(.13)
  const gravelEdge = smoothstep(float(.34),float(.50),gravelSignal)
  const gravelContact = smoothstep(float(.24),float(.38),gravelSignal).mul(float(1).sub(gravelEdge))
  const gravelColor = gravelSample.rgb

  // - Concrete: razor-sharp SDF edge + recessed grass-contact AO + bright architectural curb lip
  const concreteEdge = smoothstep(float(.46),float(.53),sdf)
  const concreteContact = smoothstep(float(.35),float(.47),sdf).mul(float(1).sub(concreteEdge))
  const concreteCurb = smoothstep(float(.52),float(.57),sdf).mul(float(1).sub(smoothstep(float(.60),float(.67),sdf)))
  const concreteColor = concreteSample.rgb.mul(float(1).add(concreteCurb.mul(.09)))

  // - Asphalt: razor-sharp SDF edge + dark recessed shoulder/curb shadow
  const asphaltEdge = smoothstep(float(.46),float(.53),sdf)
  const asphaltContact = smoothstep(float(.35),float(.47),sdf).mul(float(1).sub(asphaltEdge))
  const asphaltShoulder = smoothstep(float(.51),float(.56),sdf).mul(float(1).sub(smoothstep(float(.58),float(.65),sdf)))
  const asphaltColor = asphaltSample.rgb.mul(float(1).sub(asphaltShoulder.mul(.18)))

  // - Planks under-bed: soft shaded dark earth beneath 3D boardwalk
  const plankBedEdge = smoothstep(float(.18),float(.58),sdf)
  const plankBedColor = dirtSample.rgb.mul(.66)

  // Select active style color, edge mask, contact AO, and 3D normal
  let pathColor = dirtColor
  let pathEdge = dirtEdge
  let contactAO = float(0)
  let pathNormal = dirtN
  let normalStrength = float(.55)

  pathColor = mix(pathColor,stoneColor,wStone)
  pathEdge = mix(pathEdge,stoneEdge,wStone)
  contactAO = mix(contactAO,stoneContact.mul(.34),wStone)
  pathNormal = mix(pathNormal,stoneN,wStone)
  normalStrength = mix(normalStrength,float(.92),wStone)

  pathColor = mix(pathColor,gravelColor,wGravel)
  pathEdge = mix(pathEdge,gravelEdge,wGravel)
  contactAO = mix(contactAO,gravelContact.mul(.24),wGravel)
  pathNormal = mix(pathNormal,gravelN,wGravel)
  normalStrength = mix(normalStrength,float(.82),wGravel)

  pathColor = mix(pathColor,concreteColor,wConcrete)
  pathEdge = mix(pathEdge,concreteEdge,wConcrete)
  contactAO = mix(contactAO,concreteContact.mul(.30),wConcrete)
  pathNormal = mix(pathNormal,concreteN,wConcrete)
  normalStrength = mix(normalStrength,float(.75),wConcrete)

  pathColor = mix(pathColor,asphaltColor,wAsphalt)
  pathEdge = mix(pathEdge,asphaltEdge,wAsphalt)
  contactAO = mix(contactAO,asphaltContact.mul(.32),wAsphalt)
  pathNormal = mix(pathNormal,asphaltN,wAsphalt)
  normalStrength = mix(normalStrength,float(.78),wAsphalt)

  pathColor = mix(pathColor,plankBedColor,wPlankBed)
  pathEdge = mix(pathEdge,plankBedEdge,wPlankBed)
  contactAO = mix(contactAO,float(0),wPlankBed)
  pathNormal = mix(pathNormal,dirtN,wPlankBed)
  normalStrength = mix(normalStrength,float(.35),wPlankBed)

  const mask = pathEdge.mul(shading.upShare)
  const grassWithAO = baseGrass.mul(float(1).sub(contactAO.mul(shading.upShare)))
  const albedo = mix(grassWithAO,pathColor,mask)
  const normalBlend = mask.mul(normalStrength)
  const blendedLocalNormal = normalize(mix(normalLocal,pathNormal,normalBlend))

  return {
    albedo,
    normalView:normalize(transformNormalToView(blendedLocalNormal))
  }
}

export const createGroundMaterial = () => {
  const tile = createTile()
  const pathSets = createPathTextureSets()
  const material = new T.MeshLambertNodeMaterial()
  const shading = buildVertexShading()
  const surface = buildTerrainSurface(tile,pathSets,shading)
  const wet = surface.albedo.mul(float(1).sub(weatherUniforms.wet.mul(.29)))
  const cover = max(normalLocal.y,0).mul(weatherUniforms.snow.mul(.81))
  material.colorNode = vec4(mix(wet,vec3(.83,.9,.95),cover),1)
  material.normalNode = surface.normalView
  return material
}
