import * as T from 'three/webgpu'

export interface SeatingControllerOptions {
  avatar: T.Group
  waist: T.Group
  objects: Map<string, T.Object3D>
  motion: {
    isOnGround: () => boolean
    canStandAt: (x: number, z: number, y: number) => boolean
    advance: (dt: number, vx: number, vz: number) => boolean
  }
  playerAvatar: {
    setStance: (stance: string) => void
    animate: (stride: number, tuck: number, dt: number) => void
  }
  toast: (message: string) => void
  setJumpLabel: (label: string, isReady?: boolean) => void
}

const lieAngle = -Math.PI / 2

const blendYaw = (from: number, to: number, share: number) => {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + difference * share
}

export const createSeatingController = (opts: SeatingControllerOptions) => {
  const { avatar, waist, objects, motion, playerAvatar, toast, setJumpLabel } = opts
  let seat: any = null
  let exitHold = 0
  const seatPathStep = new T.Vector3()

  const getSeatSlots = (object: T.Object3D, bounds: T.Box3, count: number, stance: string) => {
    const authored = object.userData.record.asset.interactionSlots
    const accepted = authored?.filter((slot: any) => (slot.stance ?? 'sit') === stance)
    if (accepted?.length) return accepted
    const center = bounds.getCenter(new T.Vector3())
    const sz = bounds.getSize(new T.Vector3())
    const spacing = sz.x / count
    const isLying = stance === 'lie'
    const lieYaw = sz.x > sz.z ? -Math.PI / 2 : Math.PI
    if (isLying) {
      return [
        {
          id: 'lie',
          entryOffset: [center.x, bounds.min.y, bounds.max.z],
          entryYaw: 0,
          poseOffset: [center.x, bounds.min.y, center.z],
          poseYaw: lieYaw,
          isOccupied: false
        }
      ]
    }
    return Array.from({ length: count }, (_, index) => {
      const x = bounds.min.x + spacing * (index + 0.5)
      return {
        id: 'seat-' + index,
        entryOffset: [x, bounds.min.y, bounds.max.z],
        entryYaw: 0,
        poseOffset: [x, bounds.min.y, center.z],
        poseYaw: 0,
        isOccupied: false
      }
    })
  }

  const getSeatApproach = (object: T.Object3D, bounds: T.Box3, entry: T.Vector3) => {
    const from = avatar.position
    const canTravel = (start: T.Vector3, end: T.Vector3) => {
      const dist = Math.hypot(end.x - start.x, end.z - start.z)
      const divisions = Math.max(1, Math.ceil(dist / 0.24))
      for (const step of Array.from({ length: divisions }, (_, i) => i + 1)) {
        seatPathStep.lerpVectors(start, end, step / divisions)
        if (!motion.canStandAt(seatPathStep.x, seatPathStep.z, entry.y)) return false
      }
      return true
    }
    if (canTravel(from, entry)) return [entry]
    const margin = 0.58 / object.scale.x
    const low = bounds.min.x - margin
    const high = bounds.max.x + margin
    const front = bounds.max.z + margin
    const back = bounds.min.z - margin
    const corners = [
      [low, front],
      [high, front],
      [low, back],
      [high, back]
    ].map(pt => object.localToWorld(new T.Vector3(pt[0], bounds.min.y, pt[1])))

    const routes = [[0], [1], [2, 0], [3, 1]]
    let best: T.Vector3[] | null = null
    let bestDistance = Infinity
    for (const indices of routes) {
      const points = indices.map(i => corners[i])
      points.push(entry)
      let previous = from
      let dist = 0
      for (const point of points) {
        dist += canTravel(previous, point) ? previous.distanceTo(point) : Infinity
        previous = point
      }
      if (dist >= bestDistance) continue
      best = points
      bestDistance = dist
    }
    return best
  }

  const startSeat = (
    record: any,
    stance: string,
    count: number,
    bounds: T.Box3,
    canLie: boolean
  ) => {
    const object = objects.get(record.uid)
    if (!object || (!seat && !motion.isOnGround())) return
    const isLying = stance === 'lie'
    const sz = bounds.getSize(new T.Vector3()).multiply(object.scale)
    const surfaceRise = T.MathUtils.clamp(sz.y * (isLying ? 0.45 : 0.5), 0.28, 0.9)
    const bodyDrop = isLying ? surfaceRise + 0.27 - 1.05 : surfaceRise - 1
    const margin = 0.55 / object.scale.x
    const slots = getSeatSlots(object, bounds, count, stance)
    let chosen: any = null
    let nearest = Infinity
    for (const slot of slots) {
      if (slot.isOccupied) continue
      const entry = new T.Vector3().fromArray(slot.entryOffset)
      entry.x += Math.sin(slot.entryYaw) * margin
      entry.z += Math.cos(slot.entryYaw) * margin
      object.localToWorld(entry)
      const dist = avatar.position.distanceToSquared(entry)
      if (dist >= nearest) continue
      const position = object.localToWorld(
        new T.Vector3().fromArray(slot.poseOffset ?? slot.entryOffset)
      )
      const entryYaw = object.rotation.y + slot.entryYaw
      const yaw = object.rotation.y + (slot.poseYaw ?? slot.entryYaw)
      chosen = { entry, entryYaw, position, yaw, id: slot.id }
      nearest = dist
    }
    if (!chosen) return toast('All spots are occupied')
    const path = seat ? [] : getSeatApproach(object, bounds, chosen.entry)
    if (!path) return toast('Clear a path to the seat')
    seat = {
      ...chosen,
      stance,
      record,
      canLie,
      path,
      bodyDrop,
      transition: true,
      age: 0,
      lastGap: Infinity,
      stall: 0,
      phase: path.length ? 'approach' : 'align',
      from: avatar.position.clone(),
      fromYaw: avatar.rotation.y,
      fromAngle: waist.rotation.x,
      fromHeight: waist.position.y
    }
    if (!path.length) playerAvatar.setStance(stance)
    setJumpLabel('Stand up')
  }

  const standUp = (immediate = false) => {
    if (!seat) return
    if (seat.phase === 'exit' && !immediate) return
    if (seat.phase === 'approach' || immediate) {
      if (seat.phase !== 'approach') avatar.position.copy(seat.entry)
      seat = null
      waist.rotation.x = 0
      waist.position.y = 1.05
      playerAvatar.setStance('stand')
      setJumpLabel('Jump')
      return
    }
    seat.phase = 'exit'
    seat.transition = true
    seat.age = 0
    seat.from.copy(avatar.position)
    seat.fromYaw = avatar.rotation.y
    seat.fromHeight = waist.position.y
    seat.fromAngle = waist.rotation.x
    playerAvatar.setStance('stand')
  }

  const advanceSeatApproach = (dt: number, time: number) => {
    const next = seat.path[0]
    const dx = next.x - avatar.position.x
    const dz = next.z - avatar.position.z
    const gap = Math.hypot(dx, dz)
    if (gap < 0.09) {
      seat.path.shift()
      seat.lastGap = Infinity
      if (seat.path.length) return
      seat.phase = 'align'
      seat.from.copy(avatar.position)
      seat.fromYaw = avatar.rotation.y
      seat.fromHeight = waist.position.y
      seat.fromAngle = waist.rotation.x
      playerAvatar.setStance(seat.stance)
      return
    }
    seat.stall = seat.lastGap - gap < dt * 0.12 ? seat.stall + dt : 0
    seat.lastGap = gap
    if (seat.stall > 0.45) return standUp(true)
    const angle = Math.atan2(dx, dz)
    avatar.rotation.y = blendYaw(avatar.rotation.y, angle, 1 - Math.exp(-dt * 16))
    const pace = Math.min(3, gap / Math.max(dt, 0.001))
    motion.advance(dt, (dx / gap) * pace, (dz / gap) * pace)
    playerAvatar.animate(Math.sin(time * 12) * 0.25, 0, dt)
    setJumpLabel('Stand up')
  }

  const updateSeated = (dt: number, time: number, deflection: number): boolean => {
    if (!seat) {
      exitHold = 0
      return false
    }
    const wantsToStand = deflection > 0.6 && !seat.transition
    exitHold = wantsToStand ? exitHold + dt : 0
    if (exitHold >= 0.2) standUp()
    if (deflection > 0.6 && seat?.phase === 'approach') standUp(true)
    if (!seat) return true
    if (seat.phase === 'approach') {
      advanceSeatApproach(dt, time)
      return true
    }
    const isExiting = seat.phase === 'exit'
    const isLying = seat.stance === 'lie'
    const endAngle = isExiting ? 0 : isLying ? lieAngle : 0
    const endHeight = isExiting ? 1.05 : 1.05 + seat.bodyDrop
    const endPosition = isExiting ? seat.entry : seat.position
    const endYaw = isExiting ? seat.entryYaw : seat.yaw
    seat.age += dt
    const progress = Math.min(1, seat.age / 0.32)
    const share = progress * progress * (3 - 2 * progress)
    avatar.position.lerpVectors(seat.from, endPosition, share)
    avatar.rotation.y = blendYaw(seat.fromYaw, endYaw, share)
    waist.rotation.x = T.MathUtils.lerp(seat.fromAngle, endAngle, share)
    waist.position.y = T.MathUtils.lerp(seat.fromHeight, endHeight, share)
    waist.scale.y = 1
    playerAvatar.animate(0, 0, dt)
    seat.transition = progress < 1
    if (isExiting && !seat.transition) {
      seat = null
      setJumpLabel('Jump')
    }
    return true
  }

  return {
    getSeat: () => seat,
    startSeat,
    standUp,
    updateSeated
  }
}
