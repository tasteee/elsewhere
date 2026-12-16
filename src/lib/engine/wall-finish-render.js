import * as T from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { addOpenOcclusion, patchMaterial } from './lighting/materials.js'

const cache = new Map()
const fallback = new T.MeshStandardNodeMaterial({ visible: false })
const loader = new T.TextureLoader()

const loadTexture = async (path, colorSpace) => {
  const texture = await loader.loadAsync(import.meta.env.BASE_URL + 'wall-finishes/' + path)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.colorSpace = colorSpace
  texture.anisotropy = 4
  return texture
}

const wallMaterialFor = finish => {
  if (cache.has(finish.id)) return cache.get(finish.id)
  const promise = Promise.allSettled([
    loadTexture(finish.color, T.SRGBColorSpace),
    finish.normal ? loadTexture(finish.normal, T.NoColorSpace) : null
  ]).then(([color, normal]) => {
    if (color.status === 'rejected' || normal.status === 'rejected') {
      if (color.status === 'fulfilled') color.value.dispose()
      if (normal.status === 'fulfilled') normal.value?.dispose()
      cache.delete(finish.id)
      return null
    }
    return patchMaterial(new T.MeshStandardNodeMaterial({
      map: color.value, normalMap: normal.value, roughness: finish.roughness, vertexColors: true
    }))
  })
  cache.set(finish.id, promise)
  return promise
}

export const makePatternFace = (finish, tint, face, panels, runOffset, z = 0.114) => {
  if (!panels.length) return null
  const geos = panels.map(panel =>
    makeSolidPanelUVGeometry(T, finish, { ...panel, face, runOffset, z })
  )
  const geometry = geos.length === 1 ? geos[0] : mergeGeometries(geos)
  if (geos.length > 1) for (const source of geos) source.dispose()
  const color = new T.Color(tint ?? '#ffffff')
  const colors = new Float32Array(geometry.attributes.position.count * 3)
  for (let i = 0; i < colors.length; i += 3) colors.set([color.r, color.g, color.b], i)
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  addOpenOcclusion(geometry)
  const mesh = new T.Mesh(geometry, fallback)
  mesh.receiveShadow = true
  mesh.userData.isWallFinish = true
  geometry.addEventListener('dispose', () => { mesh.userData.isDisposed = true })
  wallMaterialFor(finish).then(material => {
    if (material && !mesh.userData.isDisposed) mesh.material = material
  })
  return mesh
}

export function makeSolidPanelUVGeometry(THREE, finish, {
  x, y, width, height, face = 1, z = 0.102, runOffset = 0, heightOffset = 0,
}) {
  if (![1, -1].includes(face) || width <= 0 || height <= 0) throw new RangeError('Invalid solid wall panel');
  const [rw, rh] = finish.tileMeters;
  const l = x - width/2, r = x + width/2, b = y - height/2, t = y + height/2;
  const p = [l,b,face*z, r,b,face*z, r,t,face*z, l,t,face*z];
  const u = (a) => face * (runOffset + a)/rw;
  const v = (a) => (heightOffset + a)/rh;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([u(l),v(b),u(r),v(b),u(r),v(t),u(l),v(t)],2));
  g.setIndex(face===1 ? [0,1,2,0,2,3] : [0,2,1,0,3,2]);
  g.computeVertexNormals();
  return g;
}
