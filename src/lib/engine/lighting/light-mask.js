import * as T from 'three/webgpu'
import { Fn, If, float, positionWorld, select, smoothstep, uniform, uniformArray, pointShadow } from 'three/tsl'
import { distToSegmentSq } from '../plan.js'

const wallBudget = 6

export const createMaskBank = count => {
  const endpoints = Array.from({ length: count * wallBudget }, () => new T.Vector4())
  const spans = Array.from({ length: count * wallBudget }, () => new T.Vector4())
  return {
    endpoints,
    spans,
    endpointNodes: uniformArray(endpoints),
    spanNodes: uniformArray(spans)
  }
}

export const createLightMask = (light, usesMap, bank, slot) => {
  const anchor = uniform(light.position)
  const facing = uniform(new T.Vector3(0, 0, 1))
  const beam = uniform(new T.Vector2(-2, -1))
  const roomFloor = uniform(-10000)
  const roomCeiling = uniform(10000)
  const wallCount = uniform(0, 'int')
  const offset = slot * wallBudget

  const mask = Fn(() => {
    const strength = float(1).toVar()
    const ray = positionWorld.sub(anchor)

    If(roomFloor.greaterThan(-1000), () => {
      const inRoomHeight = positionWorld.y
        .greaterThan(roomFloor.sub(0.08))
        .and(positionWorld.y.lessThan(roomCeiling.add(0.08)))
      strength.mulAssign(select(inRoomHeight, 1, 0))
    })

    If(beam.x.greaterThan(-1), () => {
      const angle = ray.normalize().dot(facing)
      strength.mulAssign(smoothstep(beam.x, beam.y, angle))
    })

    for (const index of Array.from({ length: wallBudget }).keys()) {
      If(wallCount.greaterThan(index), () => {
        const seg = bank.endpointNodes.element(offset + index)
        const sp = bank.spanNodes.element(offset + index)
        const wx = seg.z.sub(seg.x)
        const wz = seg.w.sub(seg.y)
        const denom = ray.x.mul(wz).sub(ray.z.mul(wx))

        If(denom.abs().greaterThan(0.0004), () => {
          const ox = seg.x.sub(anchor.x)
          const oz = seg.y.sub(anchor.z)
          const tRay = ox.mul(wz).sub(oz.mul(wx)).div(denom)
          const uWall = ox.mul(ray.z).sub(oz.mul(ray.x)).div(denom)
          const hitsSeg = tRay
            .greaterThan(0.002)
            .and(tRay.lessThan(0.998))
            .and(uWall.greaterThan(-0.004))
            .and(uWall.lessThan(1.004))

          If(hitsSeg, () => {
            const hitY = anchor.y.add(ray.y.mul(tRay))
            const inHeight = hitY.greaterThan(sp.x).and(hitY.lessThan(sp.y))
            // sp.z > 0.5 indicates window glass between sill (sp.x + sp.w) and lintel (sp.y - 0.35)
            const inGlass = sp.z
              .greaterThan(0.5)
              .and(hitY.greaterThan(sp.x.add(sp.w)))
              .and(hitY.lessThan(sp.y.sub(0.22)))
            If(inHeight.and(inGlass.not()), () => {
              strength.assign(0)
            })
          })
        })
      })
    }
    return strength
  })

  const clipping = mask()
  light.shadow.shadowNode = usesMap ? pointShadow(light).mul(clipping) : clipping
  light.castShadow = true

  const distanceToWall = (wall, point) =>
    distToSegmentSq(point.x, point.z, wall.x1, wall.z1, wall.x2, wall.z2)

  const set = (emitter, world) => {
    facing.value.copy(emitter.direction)
    const floorY = emitter.cell?.y
    roomFloor.value = floorY ?? -10000
    roomCeiling.value = floorY !== undefined ? floorY + (emitter.cell?.height ?? 3.2) : 10000
    const limits = emitter.beam ?? (emitter.light.kind === 'screen' ? [0.1, 0.68] : [-2, -1])
    beam.value.fromArray(limits)

    const available = world.getLightWalls?.() ?? []
    const relevant = available.filter(wall => {
      const sameLevel = floorY === undefined || Math.abs(wall.bottom - floorY) < 0.65
      const near = distanceToWall(wall, emitter.anchor) < 120
      return sameLevel && near && !world.isLightOpening?.(wall)
    })

    // Merge contiguous collinear wall segments sharing height & window mode so long runs take 1 GPU slot
    const merged = []
    const used = new Uint8Array(relevant.length)
    for (let i = 0; i < relevant.length; i++) {
      if (used[i]) continue
      used[i] = 1
      const base = relevant[i]
      let x1 = base.x1
      let z1 = base.z1
      let x2 = base.x2
      let z2 = base.z2
      const dx0 = x2 - x1
      const dz0 = z2 - z1
      const len0 = Math.hypot(dx0, dz0) || 1
      const ux = dx0 / len0
      const uz = dz0 / len0
      const isWin = base.port?.kind === 'window' || base.port?.kind === 'storefront'

      let grew = true
      while (grew) {
        grew = false
        for (let j = i + 1; j < relevant.length; j++) {
          if (used[j]) continue
          const cand = relevant[j]
          const candWin = cand.port?.kind === 'window' || cand.port?.kind === 'storefront'
          if (
            candWin !== isWin ||
            Math.abs(cand.bottom - base.bottom) > 0.03 ||
            Math.abs(cand.top - base.top) > 0.03
          ) {
            continue
          }
          const cdx = cand.x2 - cand.x1
          const cdz = cand.z2 - cand.z1
          const cross = Math.abs(cdx * uz - cdz * ux)
          if (cross > 0.02) continue
          if (Math.hypot(cand.x1 - x2, cand.z1 - z2) < 0.04) {
            x2 = cand.x2
            z2 = cand.z2
            used[j] = 1
            grew = true
          } else if (Math.hypot(cand.x2 - x1, cand.z2 - z1) < 0.04) {
            x1 = cand.x1
            z1 = cand.z1
            used[j] = 1
            grew = true
          }
        }
      }
      merged.push({
        ...base,
        x1,
        z1,
        x2,
        z2
      })
    }

    merged.sort((a, b) => distanceToWall(a, emitter.anchor) - distanceToWall(b, emitter.anchor))
    const closest = merged.slice(0, wallBudget)
    for (const [index, wall] of closest.entries()) {
      const isGlassKind = wall.port?.kind === 'window' || wall.port?.kind === 'storefront'
      const isFullGlass =
        wall.port?.kind === 'storefront' || wall.port?.style === 'Full glass'
      const isHigh = wall.port?.style === 'High'
      const sill = isFullGlass ? 0.1 : isHigh ? 1.95 : 0.83
      bank.endpoints[offset + index].set(wall.x1, wall.z1, wall.x2, wall.z2)
      bank.spans[offset + index].set(wall.bottom, wall.top, isGlassKind ? 1 : 0, sill)
    }
    wallCount.value = closest.length
  }

  return { set, usesMap }
}
