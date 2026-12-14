// Quality tiers and the crash guard.
// A tier is chosen once per load. Before risky work starts,
// the tier is written to storage as "pending". It is cleared
// only once the bake is done and frames keep coming. If the
// page dies first, or the graphics stop, the next load drops
// one tier. Nothing here ever reloads the page by itself.

const pendingKey = 'elsewhere-look-pending-tier'
const crashedKey = 'elsewhere-look-crashed-tier'
const qualityPrefKey = 'elsewhere-quality-tier'
const healthyDelay = 8000
const tierOrder = ['high','medium','low']
const qualityPrefs = ['auto','low','medium','high']

export const tierSettings = {
  high: {
    label:'High',
    pixelRatioCap:1.75,
    pixelBudget:2200000,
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
    pixelRatioCap:1.25,
    pixelBudget:1800000,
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
    pixelBudget:1200000,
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

// Default safely to Low when hardware capability is unknown or not
// positively identified as a modern mid/high-end discrete GPU.
const guessTier = () => 'low'

export const readQualityPreference = () => {
  const saved = readStorage(qualityPrefKey)
  return qualityPrefs.includes(saved) ? saved : 'auto'
}

export const readSavedTier = () => {
  const pref = readQualityPreference()
  return tierOrder.includes(pref) ? pref : null
}

export const saveQualityPreference = pref => {
  if (!qualityPrefs.includes(pref)) return
  if (pref === 'auto') removeStorage(qualityPrefKey)
  else writeStorage(qualityPrefKey,pref)
  forgetCrash()
}

// Fast WebGPU adapter probe used only when no explicit tier is saved
// in localStorage or URL. Defaults to 'low' for integrated, older
// (e.g. Pascal / 2 GB VRAM), mobile, WebGL2, or hidden GPUs.
export const detectAutoTier = async ({isMobile = false,forceWebGL = false} = {}) => {
  const hasCoarsePointer = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  if (isMobile || hasCoarsePointer || forceWebGL) return 'low'
  const memory = navigator.deviceMemory ?? 8
  if (memory < 4) return 'low'
  if (typeof navigator === 'undefined' || !navigator.gpu?.requestAdapter) return 'low'

  try {
    const timeout = new Promise(resolve => setTimeout(() => resolve(null),300))
    const adapter = await Promise.race([
      navigator.gpu.requestAdapter({powerPreference:'high-performance'}),
      timeout
    ])
    if (!adapter || adapter.isFallbackAdapter) return 'low'

    const info = adapter.info ?? {}
    const arch = String(info.architecture ?? '').toLowerCase()
    const desc = String(info.description ?? '').toLowerCase()
    const vendor = String(info.vendor ?? '').toLowerCase()
    const maxBuffer = adapter.limits?.maxBufferSize ?? 0
    const hasLargeBuffer = maxBuffer >= 1024 * 1024 * 1024

    // Modern high-end discrete architectures (RTX 30/40/50, RX 7000/9000)
    const isHighArch = /\b(ampere|ada|blackwell|hopper|rdna3|rdna4|rdna-3|rdna-4)\b/.test(arch) ||
      /\b(rtx\s*(30|40|50)\d\d|rx\s*(7|9)\d\d\d|m[2-9]\s*(pro|max|ultra))\b/.test(desc)
    if (isHighArch && memory >= 8 && hasLargeBuffer) return 'high'

    // Modern mid-tier GPUs (RTX 20 / GTX 16 Turing, RX 6000 RDNA2, Apple Silicon, Intel Arc)
    const isMediumArch = /\b(turing|rdna|rdna2|rdna-2|xe-hpg|alchemist|battlemage)\b/.test(arch) ||
      (vendor === 'apple' && hasLargeBuffer) ||
      /\b(rtx\s*20\d\d|gtx\s*16\d\d|rx\s*6\d\d\d|arc\s*[ab]\d\d\d)\b/.test(desc)
    if (isMediumArch && memory >= 4) return 'medium'

    return 'low'
  } catch {
    return 'low'
  }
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

/**
 * @param {string | null} [hashTier]
 * @param {string | null} [detectedAutoTier]
 */
export const chooseTier = (hashTier,detectedAutoTier = null) => {
  const params = new URLSearchParams(location.search)
  const requestedTier = hashTier ?? params.get('tier')
  const isKnownRequest = tierOrder.includes(requestedTier)
  const crashedTier = readCrashedTier()
  const didCrash = tierOrder.includes(crashedTier)

  if (requestedTier && isKnownRequest) return {tier:requestedTier,reason:'Chosen by URL',didFallBack:false,source:'url'}

  if (didCrash && crashedTier) {
    const tier = getLowerTier(crashedTier)
    const reason = `Lowered from ${tierSettings[crashedTier].label} after the last visit stopped early`
    return {tier,reason,didFallBack:true,source:'fallback'}
  }

  const savedTier = readSavedTier()
  if (savedTier) return {tier:savedTier,reason:'Saved quality preference',didFallBack:false,source:'saved'}

  const autoTier = detectedAutoTier && tierOrder.includes(detectedAutoTier) ? detectedAutoTier : guessTier()
  const reason = detectedAutoTier ? 'Auto-selected for this GPU' : 'Default quality'
  return {tier:autoTier,reason,didFallBack:false,source:'auto'}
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
