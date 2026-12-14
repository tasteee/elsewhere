import * as T from 'three/webgpu'
import {attribute,uniform,float,mix,max,vec4,varying,materialColor,materialAO} from 'three/tsl'
import {harmonizeColor} from './palette.js'

// One uniforms object shared by every material. Setting a value
// here updates all materials at once, with no recompiles.
export const sharedUniforms = {
  bakedStrength:uniform(0),
  bakedDirect:uniform(.45)
}

// Baked occlusion darkens bounce light fully and direct light
// partly. The partial direct share gives the soft contact
// shading seen in stylized diorama renders.
//
// Node materials have one hook for bounce light (aoNode) and
// none for direct light. So the base color takes the direct
// share, and aoNode takes the rest, which keeps bounce light
// at the full baked amount.
//
// Both amounts are worked out per vertex and passed down as
// separate varyings. Sharing one node between the color and
// aoNode left it unset in some shader paths (stray bright
// pixels), so each gets its own graph.
const buildBakedAmount = () => {
  const baked = attribute('bakedOcclusion','float')
  return mix(float(1),baked,sharedUniforms.bakedStrength)
}

const buildDirectAmount = bakedAmount => mix(float(1),bakedAmount,sharedUniforms.bakedDirect)

const buildDirectVarying = () => {
  const bakedAmount = buildBakedAmount()
  return varying(buildDirectAmount(bakedAmount),'vBakedDirect')
}

const buildBounceVarying = () => {
  const bakedAmount = buildBakedAmount()
  const directAmount = max(buildDirectAmount(bakedAmount),float(.001))
  return varying(bakedAmount.div(directAmount),'vBakedBounce')
}

// Vertex colors are applied by three after this color, so the
// scale reaches them too. Alpha is kept as authored.
export const patchMaterial = material => {
  const shadedColor = materialColor.rgb.mul(buildDirectVarying())
  material.colorNode = vec4(shadedColor,materialColor.a)
  material.aoNode = materialAO.mul(buildBounceVarying())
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

const finishes = {
  fabric:{roughness:.93,metalness:0},
  wood:{roughness:.68,metalness:0},
  paint:{roughness:.78,metalness:0},
  tile:{roughness:.32,metalness:0},
  metal:{roughness:.39,metalness:.72},
  glass:{roughness:.19,metalness:0},
  display:{roughness:.27,metalness:.04},
  matte:{roughness:.85,metalness:0}
}

const finishPatterns = [
  ['display',/screen|display|monitor|tv[_ -]?panel/],
  ['glass',/glass|window.?pane/],
  ['metal',/brass|chrome|steel|copper|alumini?um|metal|hardware|gold/],
  ['fabric',/fabric|linen|cotton|cloth|rug|velvet|upholster|leather/],
  ['wood',/wood|oak|walnut|plywood|timber|cedar|pine/],
  ['tile',/polished|glaze|ceramic|tile|porcelain/],
  ['paint',/paint|enamel|lacquer/]
]

export const getFinish = (source,asset) => {
  const explicit = asset?.materialFinishes?.[source.name] ?? source.userData?.finish ?? asset?.finish
  if (Object.hasOwn(finishes,explicit)) return explicit
  const name = source.name.toLowerCase()
  const match = finishPatterns.find(entry => entry[1].test(name))
  if (match) return match[0]
  const isMetal = source.metalness >= .5
  if (isMetal) return 'metal'
  const isGlass = source.transmission > .05
  if (isGlass) return 'glass'
  return 'matte'
}

const createCrafted = (source,canReflect,asset) => {
  if (source.isMeshBasicMaterial) {
    const material = new T.MeshBasicNodeMaterial()
    T.MeshBasicMaterial.prototype.copy.call(material,source)
    return patchMaterial(material)
  }

  const isPhysical = source.isMeshPhysicalMaterial
  const Type = isPhysical ? T.MeshPhysicalNodeMaterial : T.MeshStandardNodeMaterial
  const Base = isPhysical ? T.MeshPhysicalMaterial : T.MeshStandardMaterial
  const material = new Type()
  Base.prototype.copy.call(material,source)
  const finish = getFinish(source,asset)
  const target = finishes[finish]
  const mixAmount = finish === 'matte' ? .3 : .72
  material.roughness = T.MathUtils.lerp(source.roughness,target.roughness,mixAmount)
  const authoredMetal = Math.max(source.metalness,target.metalness)
  material.metalness = canReflect ? authoredMetal : authoredMetal*.24
  material.userData.finish = finish
  return patchMaterial(material)
}

const catalogMaterials = new Map()

export const prepareCatalogModel = (model,asset,canReflect) => {
  model.traverse(mesh => {
    if (!mesh.isMesh) return
    const convert = source => {
      const name = getFinish(source,asset)
      const key = [source.uuid,name,canReflect].join('/')
      const known = catalogMaterials.get(key)
      if (known) return known
      const material = createCrafted(source,canReflect,asset)
      rememberOriginal(material,source)
      material.userData.softCorners = true
      catalogMaterials.set(key,material)
      return material
    }

    addOpenOcclusion(mesh.geometry)
    const isMulti = Array.isArray(mesh.material)
    mesh.material = isMulti ? mesh.material.map(convert) : convert(mesh.material)
    mesh.castShadow = true
    mesh.receiveShadow = true
  })
}

export const setCatalogPalette = strength => {
  for (const material of catalogMaterials.values()) {
    if (material.map) continue
    const original = material.userData.originalColor
    harmonizeColor(original,material.color)
    material.color.lerp(original,1-strength)
  }
}

const createFlat = source => {
  const material = new T.MeshLambertNodeMaterial({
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
