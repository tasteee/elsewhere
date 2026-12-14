// Quality tiers and the crash guard.
// A tier is chosen once per load. Before risky work starts,
// the tier is written to storage as "pending". It is cleared
// only once the bake is done and frames keep coming. If the
// page dies first, or the graphics stop, the next load drops
// one tier. Nothing here ever reloads the page by itself.

const pendingKey = 'elsewhere-look-pending-tier'
const crashedKey = 'elsewhere-look-crashed-tier'
const healthyDelay = 8000
const tierOrder = ['high','medium','low']

export const tierSettings = {
  high: {
    label:'High',
    pixelRatioCap:2,
    usesComposer:true,
    usesShadows:true,
    usesEnvironment:true,
    usesBounce:true,
    stringLightCount:4,
    lightPool:16,
    lampShadowSize:512,
    occlusionRays:10,
    tessellationEdge:.162
  },
  medium: {
    label:'Medium',
    pixelRatioCap:1.5,
    usesComposer:false,
    usesShadows:false,
    usesEnvironment:false,
    usesBounce:true,
    stringLightCount:2,
    lightPool:8,
    lampShadowSize:256,
    occlusionRays:10,
    tessellationEdge:.16
  },
  low: {
    label:'Low',
    pixelRatioCap:1,
    usesComposer:false,
    usesShadows:false,
    usesEnvironment:false,
    usesBounce:false,
    stringLightCount:1,
    lightPool:4,
    lampShadowSize:0,
    occlusionRays:8,
    tessellationEdge:.2
  }
}

const readStorage = key => {
  try {
    return localStorage.getItem(key)
  } catch (error) {
    console.warn('Storage is unavailable',error)
    return null
  }
}

const writeStorage = (key,value) => {
  try {
    localStorage.setItem(key,value)
  } catch (error) {
    console.warn('Storage is unavailable',error)
  }
}

const removeStorage = key => {
  try {
    localStorage.removeItem(key)
  } catch (error) {
    console.warn('Storage is unavailable',error)
  }
}

const getLowerTier = tier => {
  const position = tierOrder.indexOf(tier)
  const lowestPosition = tierOrder.length-1
  const nextPosition = Math.min(position+1,lowestPosition)
  return tierOrder[nextPosition]
}

const guessTier = () => {
  const hasCoarsePointer = matchMedia('(pointer: coarse)').matches
  if (hasCoarsePointer) return 'medium'
  const memory = navigator.deviceMemory ?? 8
  const hasLowMemory = memory < 4
  if (hasLowMemory) return 'medium'
  return 'high'
}

// A recorded crash wins over a pending mark: it survives a
// normal reload, which clears the pending mark on the way out.
const readCrashedTier = () => {
  const recordedTier = readStorage(crashedKey)
  const pendingTier = readStorage(pendingKey)
  removeStorage(crashedKey)
  removeStorage(pendingKey)
  const hasRecordedTier = tierOrder.includes(recordedTier)
  if (hasRecordedTier) return recordedTier
  return pendingTier
}

export const getLowerTierId = tier => getLowerTier(tier)

export const chooseTier = hashTier => {
  const params = new URLSearchParams(location.search)
  const requestedTier = hashTier ?? params.get('tier')
  const isKnownRequest = tierOrder.includes(requestedTier)
  const crashedTier = readCrashedTier()
  const didCrash = tierOrder.includes(crashedTier)

  if (didCrash) {
    const tier = getLowerTier(crashedTier)
    const reason = `Lowered from ${tierSettings[crashedTier].label} after the last visit stopped early`
    return {tier,reason,didFallBack:true}
  }

  if (isKnownRequest) return {tier:requestedTier,reason:'Chosen by you',didFallBack:false}
  return {tier:guessTier(),reason:'Picked for this device',didFallBack:false}
}

export const forgetCrash = () => {
  removeStorage(pendingKey)
  removeStorage(crashedKey)
}

// Call when the graphics stop. Kept through any reload, so
// the next load drops one tier.
export const recordCrash = tier => {
  writeStorage(crashedKey,tier)
}

// Call right before the first frame. Returns markHealthy:
// call it once the heavy work is done. The mark then clears
// after a stretch of healthy frames. A normal page exit also
// clears it; a recorded crash is not touched by that.
export const guardTier = tier => {
  writeStorage(pendingKey,tier)
  const clearMark = () => removeStorage(pendingKey)
  addEventListener('pagehide',clearMark)

  let wasMarked = false

  const markHealthy = () => {
    if (wasMarked) return
    wasMarked = true
    setTimeout(clearMark,healthyDelay)
  }

  return markHealthy
}

const describeWebGPU = backend => {
  const info = backend.device?.adapterInfo ?? backend.adapter?.info
  if (!info) return 'GPU name hidden by the browser'
  const parts = [info.vendor,info.architecture,info.description]
  const knownParts = parts.filter(part => Boolean(part))
  const hasParts = knownParts.length > 0
  if (!hasParts) return 'GPU name hidden by the browser'
  return knownParts.join(' ')
}

const describeWebGL = backend => {
  const context = backend.gl
  const debugInfo = context.getExtension('WEBGL_debug_renderer_info')
  if (!debugInfo) return 'GPU name hidden by the browser'
  const name = context.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
  return String(name)
}

export const describeGpu = renderer => {
  const backend = renderer.backend
  const isWebGPU = backend.isWebGPUBackend === true
  if (isWebGPU) return describeWebGPU(backend)
  return describeWebGL(backend)
}
