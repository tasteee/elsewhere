import * as T from 'three/webgpu'

/** @typedef {typeof defaults} FocusConfigT */
/** @typedef {{
 *   id: string,
 *   root: T.Object3D,
 *   anchorOffset: T.Vector3,
 *   interactRadius: number,
 *   isEnabled: boolean,
 *   distance?: number
 * }} FocusCandidateT */
/** @typedef {{
 *   avatarPosition: T.Vector3,
 *   avatarForward: T.Vector3,
 *   camera: T.Camera,
 *   candidates: FocusCandidateT[],
 *   occluders?: T.Object3D[],
 *   isBlocked?: (from: T.Vector3, to: T.Vector3) => boolean,
 *   nowMs: number,
 *   forcedTargetId: string | null
 * }} FocusFrameInputT */
/** @typedef {{
 *   activeTarget: FocusCandidateT | null,
 *   activeScore: number,
 *   nearbyCandidates: FocusCandidateT[],
 *   didActiveChange: boolean
 * }} FocusResultT */

const defaults = {
  detectRadius:2.8,facingWeight:.5,distanceWeight:.35,screenWeight:.15,
  screenBiasRadius:.75,hysteresisMultiplier:1.15,switchCooldownMs:120,
  eyeHeightOffset:1.1,occlusionPadding:.15
}

// The result and its candidate list are reused on the next resolve.
/** @param {Partial<FocusConfigT>} [overrides] */
export const createFocusResolver = (overrides = {}) => {
  const config = {...defaults,...overrides}
  const raycaster = new T.Raycaster()
  const forward = new T.Vector3()
  const eye = new T.Vector3()
  const anchor = new T.Vector3()
  const direction = new T.Vector3()
  const projected = new T.Vector3()
  const hits = []
  /** @type {FocusResultT} */
  const result = {activeTarget:null,activeScore:0,nearbyCandidates:[],didActiveChange:false}
  let activeId = null
  let lastSwitchMs = -Infinity

  const isOccluded = input => {
    const hasBlockedPath = input.isBlocked?.(eye,anchor)
    if (hasBlockedPath) return true
    const rayDistance = direction.length()
    const maxDistance = rayDistance-config.occlusionPadding
    const canCast = input.occluders?.length && maxDistance > .05
    if (!canCast) return false
    direction.divideScalar(rayDistance)
    raycaster.set(eye,direction)
    raycaster.near = .05
    raycaster.far = maxDistance
    hits.length = 0
    raycaster.intersectObjects(input.occluders,true,hits)
    return hits.length > 0
  }

  const getScreenScore = camera => {
    projected.copy(anchor).project(camera)
    const isClipped = projected.z < -1 || projected.z > 1
    if (isClipped) return 0
    const radius = Math.hypot(projected.x,projected.y)
    return Math.max(0,1-radius/config.screenBiasRadius)
  }

  /** @param {FocusFrameInputT} input */
  const resolveFocus = input => {
    forward.copy(input.avatarForward).setY(0).normalize()
    eye.copy(input.avatarPosition)
    eye.y += config.eyeHeightOffset
    result.nearbyCandidates.length = 0
    let bestScore = -1
    let bestTarget = null
    let currentTarget = null
    let currentScore = -1

    for (const candidate of input.candidates) {
      if (!candidate.isEnabled) continue
      candidate.root.localToWorld(anchor.copy(candidate.anchorOffset))
      direction.subVectors(anchor,eye)
      const planarLength = Math.hypot(direction.x,direction.z)
      const reachDistance = candidate.distance ?? planarLength
      const isDetected = reachDistance <= config.detectRadius
      if (!isDetected) continue
      const isForced = candidate.id === input.forcedTargetId
      const planarDot = direction.x*forward.x+direction.z*forward.z
      const facing = planarLength > .001 ? planarDot/planarLength : 1
      const isBehind = facing < 0 && !isForced
      if (isBehind) continue
      const hasWall = isOccluded(input)
      if (hasWall) continue
      result.nearbyCandidates.push(candidate)
      const isInReach = reachDistance <= candidate.interactRadius
      if (!isInReach) continue

      const distanceScore = 1-reachDistance/config.detectRadius
      const screenScore = getScreenScore(input.camera)
      const rawScore = facing*config.facingWeight+distanceScore*config.distanceWeight+screenScore*config.screenWeight
      const isCurrent = candidate.id === activeId
      const weightedScore = isCurrent ? rawScore*config.hysteresisMultiplier : rawScore
      const score = isForced ? 2 : weightedScore
      if (isCurrent) {
        currentTarget = candidate
        currentScore = score
      }
      const isBest = score > bestScore
      if (!isBest) continue
      bestTarget = candidate
      bestScore = score
    }

    const isCoolingDown = input.nowMs-lastSwitchMs < config.switchCooldownMs
    const shouldRetain = isCoolingDown && currentTarget && bestScore !== 2
    if (shouldRetain) {
      bestTarget = currentTarget
      bestScore = currentScore
    }
    const nextId = bestTarget?.id ?? null
    result.didActiveChange = nextId !== activeId
    if (result.didActiveChange) lastSwitchMs = input.nowMs
    activeId = nextId
    result.activeTarget = bestTarget
    result.activeScore = bestTarget ? bestScore : 0
    return result
  }

  const resetFocus = () => {
    activeId = null
    lastSwitchMs = -Infinity
    result.activeTarget = null
    result.activeScore = 0
    result.didActiveChange = false
    result.nearbyCandidates.length = 0
  }

  return {resolveFocus,resetFocus}
}
