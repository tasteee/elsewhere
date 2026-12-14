import {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js'
import {addOpenOcclusion} from './materials.js'
export {bakeOcclusion} from './occlusion-kernel.js'

const tessellationPasses = 9

// Safe to call again: a mesh that was already split is left alone.
export const prepareReceiver = (mesh,maxEdge) => {
  const wasPrepared = Boolean(mesh.userData.occluderGeometry)
  if (wasPrepared) return
  const source = mesh.geometry
  const modifier = new TessellateModifier(maxEdge,tessellationPasses)
  const dense = modifier.modify(source)
  addOpenOcclusion(dense)
  mesh.userData.occluderGeometry = source
  mesh.geometry = dense
  source.dispose()
}
