import * as T from 'three'
import {harmonizeColor} from './palette.js'

// One uniforms object shared by every material. Setting a value
// here updates all materials at once, with no recompiles.
export const sharedUniforms = {
  bakedStrength:{value:0},
  bakedDirect:{value:.45},
  gradeShadowTint:{value:new T.Color(1,1,1)},
  gradeHighlightTint:{value:new T.Color(1,1,1)},
  gradeSaturation:{value:1},
  gradeContrast:{value:1}
}

const vertexHeader = `
attribute float bakedOcclusion;
varying float vBakedOcclusion;
`

const fragmentHeader = `
uniform float bakedStrength;
uniform float bakedDirect;
varying float vBakedOcclusion;
`

// Baked occlusion darkens bounce light fully and direct light
// partly. The partial direct share gives the soft contact
// shading seen in stylized diorama renders.
const occlusionChunk = `
#include <aomap_fragment>
float bakedAmount = mix( 1.0, vBakedOcclusion, bakedStrength );
reflectedLight.indirectDiffuse *= bakedAmount;
reflectedLight.indirectSpecular *= bakedAmount;
float bakedDirectAmount = mix( 1.0, bakedAmount, bakedDirect );
reflectedLight.directDiffuse *= bakedDirectAmount;
reflectedLight.directSpecular *= bakedDirectAmount;
`

const patchShader = shader => {
  for (const name of Object.keys(sharedUniforms)) shader.uniforms[name] = sharedUniforms[name]
  const passOcclusion = '#include <begin_vertex>\nvBakedOcclusion = bakedOcclusion;'
  const vertexBody = shader.vertexShader.replace('#include <begin_vertex>',passOcclusion)
  const fragmentBody = shader.fragmentShader.replace('#include <aomap_fragment>',occlusionChunk)
  shader.vertexShader = vertexHeader+vertexBody
  shader.fragmentShader = fragmentHeader+fragmentBody
}

export const patchMaterial = material => {
  material.onBeforeCompile = patchShader
  material.customProgramCacheKey = () => 'elsewhere-look'
  return material
}

// Every patched mesh needs the attribute, or the shader reads 0
// and the mesh turns black. Start fully open.
export const addOpenOcclusion = geometry => {
  const count = geometry.attributes.position.count
  const values = new Float32Array(count).fill(1)
  const attribute = new T.BufferAttribute(values,1)
  geometry.setAttribute('bakedOcclusion',attribute)
}

const getCraftedRoughness = source => {
  const isAuthoredShiny = source.roughness < .35
  if (isAuthoredShiny) return T.MathUtils.clamp(source.roughness,.2,.4)
  return Math.max(source.roughness,.74)
}

const getCraftedMetalness = (source,canReflect) => {
  if (canReflect) return Math.min(source.metalness,.85)
  return Math.min(source.metalness,.1)
}

const createCrafted = (source,canReflect) => {
  const material = new T.MeshStandardMaterial({
    color:source.color.clone(),
    map:source.map,
    vertexColors:source.vertexColors,
    roughness:getCraftedRoughness(source),
    metalness:getCraftedMetalness(source,canReflect),
    transparent:source.transparent,
    opacity:source.opacity,
    alphaTest:source.alphaTest,
    side:source.side,
    emissive:source.emissive.clone(),
    emissiveIntensity:source.emissiveIntensity
  })

  material.name = source.name
  return patchMaterial(material)
}

const createFlat = source => {
  const material = new T.MeshLambertMaterial({
    color:source.color.clone(),
    map:source.map,
    vertexColors:source.vertexColors,
    transparent:source.transparent,
    opacity:source.opacity,
    alphaTest:source.alphaTest,
    side:source.side
  })

  material.name = source.name
  return patchMaterial(material)
}

const rememberOriginal = (material,source) => {
  material.userData.originalColor = source.color.clone()
  material.userData.originalEmissive = source.emissive?.clone() ?? new T.Color(0)
}

export const createMaterialPair = (source,canReflect) => {
  const crafted = createCrafted(source,canReflect)
  const flat = createFlat(source)
  rememberOriginal(crafted,source)
  rememberOriginal(flat,source)
  return {crafted,flat}
}

// Gives every mesh in a model a crafted (PBR) and a flat
// (current game) material, so the look test can swap them.
export const craftModel = (model,canReflect) => {
  const meshes = []

  model.traverse(object => {
    if (!object.isMesh) return
    const pair = createMaterialPair(object.material,canReflect)
    object.userData.craftedMaterial = pair.crafted
    object.userData.flatMaterial = pair.flat
    object.material = pair.crafted
    object.castShadow = true
    object.receiveShadow = true
    addOpenOcclusion(object.geometry)
    meshes.push(object)
  })

  return meshes
}

export const setMaterialMode = (meshes,mode) => {
  const useFlat = mode === 'flat'
  for (const mesh of meshes) {
    const material = useFlat ? mesh.userData.flatMaterial : mesh.userData.craftedMaterial
    mesh.material = material
  }
}

const recolor = (material,usePalette) => {
  const isTextured = Boolean(material.map)
  const original = material.userData.originalColor
  if (isTextured) return
  if (!usePalette) return material.color.copy(original)
  harmonizeColor(original,material.color)
}

export const applyPalette = (meshes,usePalette) => {
  for (const mesh of meshes) {
    recolor(mesh.userData.craftedMaterial,usePalette)
    recolor(mesh.userData.flatMaterial,usePalette)
  }
}
