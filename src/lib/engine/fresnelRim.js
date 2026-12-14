import * as T from 'three/webgpu'
import {color,materialEmissive,normalView,positionViewDirection,uniform} from 'three/tsl'

/** @typedef {{
 *   color?: T.ColorRepresentation,
 *   power?: number,
 *   strength?: number,
 *   pulseAmplitude?: number
 * }} RimOptionsT */

/** @param {T.Material} source */
const getNodeMaterial = source => {
  if (source.isMeshPhysicalNodeMaterial || source.isMeshStandardNodeMaterial) return source.clone()
  if (source.isMeshLambertNodeMaterial || source.isMeshToonNodeMaterial) return source.clone()
  if (source.isMeshPhysicalMaterial) return T.MeshPhysicalMaterial.prototype.copy.call(new T.MeshPhysicalNodeMaterial(),source)
  if (source.isMeshStandardMaterial) return T.MeshStandardMaterial.prototype.copy.call(new T.MeshStandardNodeMaterial(),source)
  if (source.isMeshLambertMaterial) return T.MeshLambertMaterial.prototype.copy.call(new T.MeshLambertNodeMaterial(),source)
  if (source.isMeshToonMaterial) return T.MeshToonMaterial.prototype.copy.call(new T.MeshToonNodeMaterial(),source)
  return null
}

// WebGPURenderer uses the same TSL path on WebGPU and WebGL2.
/**
 * @param {T.Object3D} root
 * @param {RimOptionsT} [options]
 */
export const attachRimHighlight = (root,options = {}) => {
  const strength = options.strength ?? .12
  const tint = color(options.color ?? 0xffe4bf)
  const power = options.power ?? 2.8
  const intensity = uniform(0)
  const facing = normalView.dot(positionViewDirection).clamp()
  const edge = facing.oneMinus().pow(power)
  const highlight = tint.mul(edge).mul(intensity).mul(strength)
  const materials = new Map()
  const bindings = []
  const pulseDuration = .18
  const pulseAmplitude = options.pulseAmplitude ?? .012
  let pulseAge = Infinity
  let pulseScale = 1

  const patch = source => {
    if (materials.has(source)) return materials.get(source) ?? source
    const material = getNodeMaterial(source)
    materials.set(source,material)
    if (!material) return source
    // Keep catalog palette edits live on focused instances.
    material.color = source.color
    const emission = material.emissiveNode ?? materialEmissive
    material.emissiveNode = emission.add(highlight)
    return material
  }

  root.traverse(mesh => {
    if (!mesh.isMesh) return
    const source = mesh.material
    const patched = Array.isArray(source) ? source.map(patch) : patch(source)
    if (source === patched) return
    mesh.material = patched
    bindings.push({mesh,source,patched})
  })

  const triggerPulse = () => { pulseAge = 0 }

  const setPulseScale = multiplier => {
    if (multiplier === pulseScale) return
    root.scale.multiplyScalar(multiplier/pulseScale)
    pulseScale = multiplier
  }

  const updateRim = (isFocused,dt) => {
    const duration = isFocused ? .12 : .09
    pulseAge += dt
    const pulse = isFocused && pulseAge < pulseDuration ? Math.sin(pulseAge*Math.PI/pulseDuration) : 0
    setPulseScale(1+pulse*pulseAmplitude)
    const goal = isFocused ? 1 : 0
    intensity.value = T.MathUtils.damp(intensity.value,goal,4.6/duration,dt)
    const hasSettled = Math.abs(goal-intensity.value) < .002
    if (hasSettled) intensity.value = goal
    return intensity.value > 0
  }

  const clearRim = () => {
    intensity.value = 0
    pulseAge = Infinity
    setPulseScale(1)
  }

  const disposeRim = () => {
    clearRim()
    for (const binding of bindings) {
      if (binding.mesh.material === binding.patched) binding.mesh.material = binding.source
    }
    for (const material of materials.values()) material?.dispose()
    bindings.length = 0
    materials.clear()
  }

  return {updateRim,triggerPulse,clearRim,disposeRim}
}
