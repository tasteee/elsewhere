import * as T from 'three/webgpu'
import {
  chooseTier,
  detectAutoTier,
  guardTier,
  readQualityPreference,
  readSavedTier,
  recordCrash,
  saveQualityPreference,
  tierSettings
} from './lighting/tiers.js'
import { readEngine } from './lighting/engine.js'

export type QualityTier = 'low' | 'medium' | 'high'
export type QualityPreference = 'auto' | QualityTier

export interface GraphicsOverrides {
  shadows: boolean
  post: boolean
}

export interface TierSettings {
  pixelRatioCap: number
  pixelBudget?: number
  usesShadows: boolean
  usesComposer: boolean
  usesEnvironment: boolean
  usesBounce: boolean
  lampShadowSize: number
  [key: string]: unknown
}

export interface GraphicsConfig {
  tier: QualityTier
  preference: QualityPreference
  source: 'url' | 'fallback' | 'saved' | 'auto'
  settings: TierSettings
  didFallBack: boolean
  reason: string
  powerPreference: 'low-power' | 'high-performance'
  forceWebGL: boolean
  pixelRatio: number
}

export interface GraphicsInfo {
  renderer: T.WebGPURenderer
  tier: QualityTier
  preference: QualityPreference
  settings: TierSettings
  backend: 'WebGPU' | 'WebGL2'
  didFallBack: boolean
  reason: string
  markHealthy: () => void
  isLost: () => boolean
}

export { readQualityPreference, saveQualityPreference }

const readHashTier = (): string | null => {
  const match = location.hash.match(/^#tier-(high|medium|low)$/)
  return match ? match[1] : null
}

const hasExplicitUrlTier = (): boolean => {
  if (readHashTier()) return true
  const param = new URLSearchParams(location.search).get('tier')
  return param === 'low' || param === 'medium' || param === 'high'
}

const resolveSettings = (tier: string, overrides?: GraphicsOverrides): TierSettings => {
  const base = (tierSettings as Record<string, TierSettings>)[tier]
  if (!overrides) return base
  const lampShadowSize = overrides.shadows ? base.lampShadowSize : 0
  const usesShadows = Boolean(base.usesShadows && overrides.shadows)
  const usesComposer = Boolean(base.usesComposer && overrides.post)
  return { ...base, lampShadowSize, usesShadows, usesComposer }
}

export const computePixelRatio = (
  isMobile: boolean,
  pixelRatioCap: number,
  pixelBudget?: number
): number => {
  const budget = isMobile ? 1_000_000 : (pixelBudget ?? 2_200_000)
  const area = Math.max(1, window.innerWidth * window.innerHeight)
  const maxRatio = Math.sqrt(budget / area)
  return Math.max(1, Math.min(window.devicePixelRatio || 1, pixelRatioCap, maxRatio))
}

const buildConfig = (
  isMobile: boolean,
  overrides: GraphicsOverrides | undefined,
  detectedAutoTier: string | null
): GraphicsConfig => {
  const choice = chooseTier(readHashTier(), detectedAutoTier)
  const settings = resolveSettings(choice.tier, overrides)
  const powerPreference = isMobile ? 'low-power' : 'high-performance'
  const forceWebGL = readEngine() === 'webgl'
  const pixelRatio = computePixelRatio(isMobile, settings.pixelRatioCap, settings.pixelBudget)
  return {
    tier: choice.tier as QualityTier,
    preference: readQualityPreference() as QualityPreference,
    source: (choice.source ?? 'auto') as GraphicsConfig['source'],
    settings,
    didFallBack: choice.didFallBack,
    reason: choice.reason,
    powerPreference,
    forceWebGL,
    pixelRatio
  }
}

export const resolveGraphicsConfig = (
  isMobile: boolean,
  overrides?: GraphicsOverrides
): GraphicsConfig => buildConfig(isMobile, overrides, null)

export const resolveGraphicsConfigAsync = async (
  isMobile: boolean,
  overrides?: GraphicsOverrides
): Promise<GraphicsConfig> => {
  const forceWebGL = readEngine() === 'webgl'
  if (hasExplicitUrlTier() || readSavedTier()) {
    return buildConfig(isMobile, overrides, null)
  }
  const detected = await detectAutoTier({ isMobile, forceWebGL })
  return buildConfig(isMobile, overrides, detected)
}

export const createWebGPURendererForCanvas = (
  canvas: HTMLCanvasElement,
  config: GraphicsConfig,
  onInitError: (message: string) => void
): T.WebGPURenderer => {
  const renderer = new T.WebGPURenderer({
    canvas,
    antialias: true,
    powerPreference: config.powerPreference,
    forceWebGL: config.forceWebGL
  })
  const rawInit = renderer.init.bind(renderer)
  renderer.init = (async () => {
    try {
      return await rawInit()
    } catch (error) {
      console.error(error)
      onInitError(
        'This browser couldn’t start 3D graphics. Open the island in Chrome with graphics acceleration enabled.'
      )
      throw error
    }
  }) as typeof renderer.init
  return renderer
}

export const configureRenderer = (
  renderer: T.WebGPURenderer,
  config: GraphicsConfig,
  probe: ((step: string) => void) | null,
  onLost: (message: string) => void
): GraphicsInfo => {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1

  let lost = false
  renderer.onDeviceLost = () => {
    lost = true
    recordCrash(config.tier)
    probe?.('Graphics context lost')
    onLost('The 3D view stopped. Retry to reopen your saved island.')
  }

  const markHealthy = guardTier(config.tier)
  const backend = (renderer.backend as { isWebGPUBackend?: boolean } | undefined)?.isWebGPUBackend
    ? 'WebGPU'
    : 'WebGL2'

  return {
    renderer,
    tier: config.tier,
    preference: config.preference,
    settings: config.settings,
    backend,
    didFallBack: config.didFallBack,
    reason: config.reason,
    markHealthy,
    isLost: () => lost
  }
}
