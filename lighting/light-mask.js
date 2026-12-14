import * as T from 'three/webgpu'
import {Fn,If,float,positionWorld,select,smoothstep,uniform,uniformArray,pointShadow} from 'three/tsl'

const wallBudget = 6

export const createMaskBank = count => {
  const walls = Array.from({length:count*wallBudget},() => new T.Vector4())
  return {walls,sections:uniformArray(walls)}
}

export const createLightMask = (light,usesMap,bank,slot) => {
  const anchor = uniform(light.position)
  const facing = uniform(new T.Vector3(0,0,1))
  const beam = uniform(new T.Vector2(-2,-1))
  const roomFloor = uniform(-10000)
  const wallCount = uniform(0,'int')
  const offset = slot*wallBudget
  const mask = Fn(() => {
    const strength = float(1).toVar()
    const ray = positionWorld.sub(anchor)
    If(roomFloor.greaterThan(-1000),() => {
      const height = positionWorld.y.sub(roomFloor)
      const inRoomHeight = height.greaterThan(-.075).and(height.lessThan(3.27))
      strength.mulAssign(select(inRoomHeight,1,0))
    })
    If(beam.x.greaterThan(-1),() => {
      const angle = ray.normalize().dot(facing)
      strength.mulAssign(smoothstep(beam.x,beam.y,angle))
    })

    for (const index of Array.from({length:wallBudget}).keys()) {
      If(wallCount.greaterThan(index),() => {
        const wall = bank.sections.element(offset+index)
        const isX = wall.x.abs().lessThan(1.5)
        const origin = select(isX,anchor.x,anchor.z).sub(wall.y)
        const target = select(isX,positionWorld.x,positionWorld.z).sub(wall.y)
        const crosses = origin.mul(target).lessThan(-.0004)
        If(crosses,() => {
          const share = origin.div(origin.sub(target))
          const hit = anchor.add(ray.mul(share))
          const along = select(isX,hit.z,hit.x).sub(wall.z).abs()
          const height = hit.y.sub(wall.w)
          const halfSpan = wall.x.abs().fract().mul(100).add(.003)
          const inside = along.lessThan(halfSpan).and(height.greaterThan(0)).and(height.lessThan(3.2))
          const inGlass = wall.x.lessThan(0).and(height.greaterThan(.85)).and(height.lessThan(2.72))
          If(inside.and(inGlass.not()),() => { strength.assign(0) })
        })
      })
    }
    return strength
  })

  const clipping = mask()
  light.shadow.shadowNode = usesMap ? pointShadow(light).mul(clipping) : clipping
  light.castShadow = true

  const distanceToWall = (wall,point) => {
    const across = point[wall.axis]-wall.position
    const halfSpan = wall.halfSpan ?? 1
    const along = Math.max(0,Math.abs(point[wall.along]-wall.center)-halfSpan)
    return across*across+along*along
  }

  const set = (emitter,world) => {
    facing.value.copy(emitter.direction)
    roomFloor.value = emitter.cell?.y ?? -10000
    const limits = emitter.beam ?? (emitter.light.kind === 'screen' ? [.10,.68] : [-2,-1])
    beam.value.fromArray(limits)
    const available = world.getLightWalls?.() ?? []
    const floorY = emitter.cell?.y
    const relevant = available.filter(wall => {
      const sameLevel = floorY === undefined || Math.abs(wall.bottom-floorY) < .45
      const near = distanceToWall(wall,emitter.anchor) < 110
      return sameLevel && near && !world.isLightOpening?.(wall)
    })
    const groups = new Map()
    for (const wall of relevant) {
      const isWindow = wall.port?.kind === 'window'
      const key = [wall.axis,wall.position,wall.bottom,isWindow].join('/')
      const spans = groups.get(key) ?? []
      spans.push(wall)
      groups.set(key,spans)
    }

    const merged = []
    for (const panels of groups.values()) {
      panels.sort((first,second) => first.center-second.center)
      let run = null
      for (const wall of panels) {
        const isAdjacent = run && Math.abs(run.center+run.halfSpan-(wall.center-1)) < .03
        const canMerge = isAdjacent && run.halfSpan < 30
        if (canMerge) {
          run.center += 1
          run.halfSpan += 1
          continue
        }
        run = {...wall,halfSpan:1}
        merged.push(run)
      }
    }
    merged.sort((first,second) => distanceToWall(first,emitter.anchor)-distanceToWall(second,emitter.anchor))
    const closest = merged.slice(0,wallBudget)
    for (const [index,wall] of closest.entries()) {
      const axis = wall.axis === 'x' ? 1 : 2
      const span = axis+wall.halfSpan*.01
      const mode = wall.port?.kind === 'window' ? -span : span
      bank.walls[offset+index].set(mode,wall.position,wall.center,wall.bottom)
    }
    wallCount.value = closest.length
  }

  return {set,usesMap}
}
