import * as T from 'three/webgpu'
import {chooseTier,guardTier,recordCrash,tierSettings} from './lighting/tiers.js'
import {readEngine} from './lighting/engine.js'

const notice = document.getElementById('notice')
const reason = document.getElementById('reason')
const retry = document.getElementById('retry')
retry.onclick = () => location.reload()

let isLost = false

export const showProblem = message => {
  reason.textContent = message
  notice.hidden = false
}

export const isGraphicsLost = () => isLost

const readHashTier = () => {
  const match = location.hash.match(/^#tier-(high|medium|low)$/)
  if (!match) return null
  return match[1]
}

// WebGPU when the browser has it, WebGL2 otherwise. The engine
// choice from the look test (WebGL2 forces the fallback) is
// shared, so one device can be compared in both places.
const startRenderer = async isMobile => {
  const powerPreference = isMobile ? 'low-power' : 'high-performance'
  const forceWebGL = readEngine() === 'webgl'

  try {
    const renderer = new T.WebGPURenderer({antialias:true,powerPreference,forceWebGL})
    await renderer.init()
    return renderer
  } catch (error) {
    console.error(error)
    showProblem('This browser couldn’t start 3D graphics. Open the island in Chrome with graphics acceleration enabled.')
    return null
  }
}

const getBackendLabel = renderer => {
  const isWebGPU = renderer.backend.isWebGPUBackend === true
  if (isWebGPU) return 'WebGPU'
  return 'WebGL2'
}

// Returns {renderer, tier, settings, backend, didFallBack, reason,
// markHealthy} or null when graphics could not start.
const getSettings = (tier,overrides) => {
  const settings = tierSettings[tier]
  if (!overrides) return settings
  const lampShadowSize = overrides.shadows ? settings.lampShadowSize : 0
  const usesShadows = settings.usesShadows && overrides.shadows
  const usesComposer = settings.usesComposer && overrides.post
  return {...settings,lampShadowSize,usesShadows,usesComposer}
}

export const createGraphics = async (isMobile,overrides,probe) => {
  const choice = chooseTier(readHashTier())
  const settings = getSettings(choice.tier,overrides)
  const renderer = await startRenderer(isMobile)
  if (!renderer) return null

  document.body.prepend(renderer.domElement)
  const budget = isMobile ? 1000000 : 3200000
  const maxRatio = Math.sqrt(budget/(innerWidth*innerHeight))
  const resolution = Math.max(1,Math.min(devicePixelRatio,1.5,maxRatio))
  renderer.setPixelRatio(resolution)
  renderer.setSize(innerWidth,innerHeight)
  // The sun shadow is High only. One lamp shadow runs on Medium too.
  const hasLampShadow = settings.lampShadowSize > 0
  renderer.shadowMap.enabled = settings.usesShadows || hasLampShadow
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1

  // Fires for a lost WebGPU device and a lost WebGL context.
  // The tier is recorded, so the next load drops one level.
  renderer.onDeviceLost = () => {
    isLost = true
    recordCrash(choice.tier)
    probe?.('Graphics context lost')
    showProblem('The 3D view stopped. Retry to reopen your saved island.')
  }

  const markHealthy = guardTier(choice.tier)
  const backend = getBackendLabel(renderer)
  const info = {renderer,tier:choice.tier,settings,backend,didFallBack:choice.didFallBack,reason:choice.reason,markHealthy}
  return info
}
