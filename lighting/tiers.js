// Quality tiers and the crash guard.
// A tier is chosen once per load. Before risky work starts,
// the tier is written to storage as "pending". If the page
// dies before it is cleared, the next load drops one tier.
// Nothing here ever reloads the page by itself.

const pendingKey = 'elsewhere-look-pending-tier'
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
    occlusionRays:20,
    tessellationEdge:.08
  },
  medium: {
    label:'Medium',
    pixelRatioCap:1.5,
    usesComposer:false,
    usesShadows:false,
    usesEnvironment:false,
    usesBounce:true,
    stringLightCount:2,
    occlusionRays:14,
    tessellationEdge:.1
  },
  low: {
    label:'Low',
    pixelRatioCap:1,
    usesComposer:false,
    usesShadows:false,
    usesEnvironment:false,
    usesBounce:false,
    stringLightCount:1,
    occlusionRays:10,
    tessellationEdge:.14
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

export const chooseTier = hashTier => {
  const params = new URLSearchParams(location.search)
  const requestedTier = hashTier ?? params.get('tier')
  const isKnownRequest = tierOrder.includes(requestedTier)
  const crashedTier = readStorage(pendingKey)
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
}

// Call right before the first frame. The mark clears itself
// after a stretch of healthy frames or a normal page exit.
export const guardTier = tier => {
  writeStorage(pendingKey,tier)
  const clearMark = () => removeStorage(pendingKey)
  setTimeout(clearMark,healthyDelay)
  addEventListener('pagehide',clearMark)
}

export const describeGpu = renderer => {
  const context = renderer.getContext()
  const debugInfo = context.getExtension('WEBGL_debug_renderer_info')
  if (!debugInfo) return 'GPU name hidden by the browser'
  const name = context.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
  return String(name)
}
