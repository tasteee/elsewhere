import * as T from 'three/webgpu'
import { isOpeningAsset } from './openings.js'

// Sockets let structural pieces (walls, floors, fences, rails, stairs, platforms…) click
// together. Every connectable model exposes its footprint as four flush faces; a ghost that
// comes near another piece's face jumps so the two share that face, lines its edges up, and
// matches its rotation (to the nearest quarter turn). Free-standing props never snap.

const HALF_PI = Math.PI / 2

const STRUCTURAL =
  /\b(wall|fence|rail|railing|floor|flooring|stair|stairs|step|steps|platform|tile|slab|pillar|column|beam|deck|plank|panel|gate|foundation|curb|paver|span)\b/i

// Doors and windows sit wherever the grid puts them; they never jump to another piece.
export const isConnectable = asset =>
  Boolean(asset) &&
  !isOpeningAsset(asset) &&
  (asset.category === 'architecture' ||
    asset.category === 'building-materials' ||
    STRUCTURAL.test(asset.name || ''))

const box = new T.Box3()

// Local-space bounds of an object at identity transform, cached on the object.
export const getLocalBox = object => {
  if (object.userData.localBox) return object.userData.localBox
  const { position, quaternion, scale } = object
  const saved = [position.clone(), quaternion.clone(), scale.clone()]
  position.set(0, 0, 0)
  quaternion.identity()
  scale.set(1, 1, 1)
  object.updateMatrixWorld(true)
  box.setFromObject(object)
  const local = box.clone()
  position.copy(saved[0])
  quaternion.copy(saved[1])
  scale.copy(saved[2])
  object.updateMatrixWorld(true)
  if (local.isEmpty()) return null
  object.userData.localBox = local
  return local
}

// Rotate (x, z) by r about Y the way three.js does, and back.
const rot = (x, z, r) => [x * Math.cos(r) + z * Math.sin(r), -x * Math.sin(r) + z * Math.cos(r)]
const unrot = (x, z, r) => [x * Math.cos(r) - z * Math.sin(r), x * Math.sin(r) + z * Math.cos(r)]

// World-space footprint centre and half sizes for a box placed at (x, z) with rotation r.
const footprint = (localBox, x, z, r, scale) => {
  const cx = ((localBox.min.x + localBox.max.x) / 2) * scale
  const cz = ((localBox.min.z + localBox.max.z) / 2) * scale
  const [ox, oz] = rot(cx, cz, r)
  return {
    cx: x + ox,
    cz: z + oz,
    ox,
    oz,
    hx: ((localBox.max.x - localBox.min.x) / 2) * scale,
    hz: ((localBox.max.z - localBox.min.z) / 2) * scale
  }
}

const FLUSH_RANGE = 0.3

// Returns { x, z, r, targetTop, marker } for the nearest face the ghost should join, or null.
//   spot    { x, z, r, scale }   where the ghost would otherwise go
//   ghost   local Box3 of the ghost model
//   targets [{ x, z, r, scale, box, baseY }]   connectable pieces already placed
export const snapToSockets = (spot, ghost, targets, threshold = 0.7) => {
  const scale = spot.scale || 1
  let best = null

  for (const target of targets) {
    const targetScale = target.scale || 1
    const targetRot = target.r || 0
    const tf = footprint(target.box, target.x, target.z, targetRot, targetScale)

    const quarterTurns = Math.round(((spot.r || 0) - targetRot) / HALF_PI)
    const r = targetRot + quarterTurns * HALF_PI
    const gf = footprint(ghost, spot.x, spot.z, r, scale)
    const isSwapped = Math.abs(quarterTurns) % 2 === 1
    const gx = isSwapped ? gf.hz : gf.hx
    const gz = isSwapped ? gf.hx : gf.hz

    const [dx, dz] = unrot(gf.cx - tf.cx, gf.cz - tf.cz, targetRot)
    if (Math.hypot(dx, dz) > tf.hx + tf.hz + gx + gz + threshold) continue

    for (const axis of ['x', 'z']) {
      const isX = axis === 'x'
      const along = isX ? dx : dz
      const across = isX ? dz : dx
      const hAlong = isX ? tf.hx : tf.hz
      const hAcross = isX ? tf.hz : tf.hx
      const eAlong = isX ? gx : gz
      const eAcross = isX ? gz : gx
      const sign = along >= 0 ? 1 : -1

      // Touch faces; along the face prefer flush edges or centred, otherwise keep the grid spot.
      const alongSnap = sign * (hAlong + eAlong)
      let acrossSnap = across
      let nearest = FLUSH_RANGE
      for (const option of [hAcross - eAcross, -(hAcross - eAcross), 0]) {
        const gap = Math.abs(option - across)
        if (gap < nearest) {
          nearest = gap
          acrossSnap = option
        }
      }

      // The faces have to actually meet, not just share a plane.
      if (Math.abs(acrossSnap) > hAcross + eAcross - 0.05) continue

      const cx = isX ? alongSnap : acrossSnap
      const cz = isX ? acrossSnap : alongSnap
      const distance = Math.hypot(cx - dx, cz - dz)
      if (distance >= threshold || (best && distance >= best.distance)) continue
      best = { distance, target, tf, targetRot, r, cx, cz, isX, sign, hAlong, hAcross, eAcross, acrossSnap }
    }
  }

  if (!best) return null

  const [wx, wz] = rot(best.cx, best.cz, best.targetRot)
  const ghostAtOrigin = footprint(ghost, 0, 0, best.r, scale)
  const x = best.tf.cx + wx - ghostAtOrigin.ox
  const z = best.tf.cz + wz - ghostAtOrigin.oz

  // The shared face, as a world-space segment, for the placement cue.
  const faceAlong = best.sign * best.hAlong
  const lo = Math.max(-best.hAcross, best.acrossSnap - best.eAcross)
  const hi = Math.min(best.hAcross, best.acrossSnap + best.eAcross)
  const end = tangent => {
    const [fx, fz] = rot(best.isX ? faceAlong : tangent, best.isX ? tangent : faceAlong, best.targetRot)
    return [best.tf.cx + fx, best.tf.cz + fz]
  }
  const [x1, z1] = end(lo)
  const [x2, z2] = end(hi)

  return {
    x,
    z,
    r: best.r,
    targetTop: best.target.baseY + best.target.box.max.y * (best.target.scale || 1),
    marker: { x1, z1, x2, z2 }
  }
}
