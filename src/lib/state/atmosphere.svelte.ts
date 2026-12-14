import { moodExamples, readMoods, storeMood } from '../engine/mood-library.js'
import type { QualityPreference, QualityTier } from '../engine/rendererSetup'

export interface SkyController {
  getTime: () => number
  setTime: (hours: number) => void
  getIsCycling: () => boolean
  toggleCycling: () => void
  getSecondsPerDay: () => number
  setSecondsPerDay: (seconds: number) => void
  getMood: () => string
  setMood: (id: string) => void
  getMoodStrength: () => number
  setMoodStrength: (value: number) => void
  getLightStrength: () => number
  setLightStrength: (value: number) => void
  getMoodData: () => {
    label?: string
    sky: { color: string; amount: number }
    light: { color: string; amount: number }
    [key: string]: unknown
  }
  setCustomMood: (name: string, mood: unknown) => void
  resetMood: () => void
}

export interface WeatherController {
  seasons: string[]
  get: () => {
    mode: string
    season: string
    direction: number
    hasFlashes: boolean
    isReduced: boolean
    isSoundOn: boolean
  }
  setMode: (mode: string) => void
  setSeason: (season: string) => void
  setDirection: (degrees: number) => void
  setFlashes: (enabled: boolean) => void
  setReduced: (enabled: boolean) => void
  setSound: (enabled: boolean) => Promise<boolean> | boolean
}

export interface VisualOptions {
  canUseBloom: boolean
  hasBloom: boolean
  qualityPreference: QualityPreference
  activeTier: QualityTier
  backend: 'WebGPU' | 'WebGL2'
  getPalette: () => number
  setPalette: (strength: number) => void
  setBloom: (enabled: boolean) => void
  setQuality: (pref: QualityPreference) => void
}

export const qualityChoices: { id: QualityPreference; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' }
]

export const formatClock = (hours: number): string => {
  const wholeHours = Math.floor(hours)
  const minutes = Math.floor((hours - wholeHours) * 60)
  return String(wholeHours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0')
}

export const timePresets = [
  { label: 'Dawn', hours: 6.5 },
  { label: 'Day', hours: 12 },
  { label: 'Dusk', hours: 17.6 },
  { label: 'Night', hours: 0 }
]

export const cycleChoices = [
  { label: 'Off', seconds: 0 },
  { label: '5 min', seconds: 300 },
  { label: '2 min', seconds: 120 },
  { label: '1 min', seconds: 60 }
]

class AtmosphereState {
  ready = $state(false)
  hours = $state(12)
  isCycling = $state(false)
  secondsPerDay = $state(300)
  moodId = $state('natural')
  moodStrength = $state(1)
  lightStrength = $state(1)
  paletteStrength = $state(0)

  canUseBloom = $state(false)
  hasBloom = $state(false)
  qualityPreference = $state<QualityPreference>('auto')
  activeTier = $state<QualityTier>('low')
  backend = $state<'WebGPU' | 'WebGL2'>('WebGPU')

  weatherMode = $state('clear')
  weatherSeason = $state('spring')
  seasons = $state<string[]>(['spring', 'summer', 'autumn', 'winter'])
  windDirection = $state(0)
  hasFlashes = $state(true)
  isReduced = $state(false)
  isSoundOn = $state(false)

  savedMoodChoices = $state<{ value: string; label: string }[]>([])

  private sky: SkyController | null = null
  private weather: WeatherController | null = null
  private visuals: VisualOptions | null = null

  attach = (sky: SkyController, weather: WeatherController, visuals: VisualOptions) => {
    this.sky = sky
    this.weather = weather
    this.visuals = visuals
    this.canUseBloom = visuals.canUseBloom
    this.hasBloom = visuals.hasBloom
    this.qualityPreference = visuals.qualityPreference
    this.activeTier = visuals.activeTier
    this.backend = visuals.backend
    this.paletteStrength = visuals.getPalette()
    this.seasons = weather.seasons
    const w = weather.get()
    this.weatherMode = w.mode
    this.weatherSeason = w.season
    this.windDirection = w.direction
    this.hasFlashes = w.hasFlashes
    this.isReduced = w.isReduced
    this.isSoundOn = w.isSoundOn
    this.refreshSavedMoods()
    this.syncFromSky()
    this.ready = true
  }

  refreshSavedMoods = () => {
    const examples = Object.entries(moodExamples as Record<string, { label: string }>).map(
      ([id, mood]) => ({ value: id, label: mood.label })
    )
    const custom = (readMoods() as { name: string }[]).map(item => ({
      value: 'custom:' + item.name,
      label: item.name
    }))
    this.savedMoodChoices = [{ value: '', label: 'Choose…' }, ...examples, ...custom]
  }

  syncFromSky = () => {
    if (!this.sky) return
    const hours = this.sky.getTime()
    const isCycling = this.sky.getIsCycling()
    const secondsPerDay = this.sky.getSecondsPerDay()
    const moodId = this.sky.getMood()
    const moodStrength = this.sky.getMoodStrength()
    const lightStrength = this.sky.getLightStrength()
    if (this.hours !== hours) this.hours = hours
    if (this.isCycling !== isCycling) this.isCycling = isCycling
    if (this.secondsPerDay !== secondsPerDay) this.secondsPerDay = secondsPerDay
    if (this.moodId !== moodId) this.moodId = moodId
    if (this.moodStrength !== moodStrength) this.moodStrength = moodStrength
    if (this.lightStrength !== lightStrength) this.lightStrength = lightStrength
  }

  getTimeLabel = (): string => {
    if (!this.sky) return 'Day'
    const hours = this.sky.getTime()
    if (this.sky.getIsCycling()) return formatClock(hours)
    let best = timePresets[0]
    let bestGap = Infinity
    for (const preset of timePresets) {
      const gap = Math.abs(preset.hours - hours)
      const wrapped = Math.min(gap, 24 - gap)
      if (wrapped < bestGap) {
        bestGap = wrapped
        best = preset
      }
    }
    return best.label
  }

  setTime = (hours: number) => {
    this.hours = hours
    this.sky?.setTime(hours)
  }

  chooseCycle = (seconds: number) => {
    if (!this.sky) return
    const shouldCycle = seconds > 0
    if (shouldCycle) this.sky.setSecondsPerDay(seconds)
    if (shouldCycle !== this.sky.getIsCycling()) this.sky.toggleCycling()
    this.syncFromSky()
  }

  setMood = (id: string) => {
    if (!id) return
    this.moodId = id
    this.sky?.setMood(id)
  }

  setMoodStrength = (value: number) => {
    this.moodStrength = value
    this.sky?.setMoodStrength(value)
  }

  setLightStrength = (value: number) => {
    this.lightStrength = value
    this.sky?.setLightStrength(value)
  }

  setPalette = (strength: number) => {
    this.paletteStrength = strength
    this.visuals?.setPalette(strength)
  }

  setBloom = (enabled: boolean) => {
    this.hasBloom = enabled
    this.visuals?.setBloom(enabled)
  }

  setQuality = (pref: QualityPreference) => {
    this.qualityPreference = pref
    this.visuals?.setQuality(pref)
  }

  setWeatherMode = (mode: string) => {
    this.weatherMode = mode
    this.weather?.setMode(mode)
  }

  setWeatherSeason = (season: string) => {
    this.weatherSeason = season
    this.weather?.setSeason(season)
  }

  setWindDirection = (direction: number) => {
    this.windDirection = direction
    this.weather?.setDirection(direction)
  }

  setFlashes = (enabled: boolean) => {
    this.hasFlashes = enabled
    this.weather?.setFlashes(enabled)
  }

  setReduced = (enabled: boolean) => {
    this.isReduced = enabled
    this.weather?.setReduced(enabled)
  }

  setSound = async (enabled: boolean) => {
    if (!this.weather) return
    const result = await this.weather.setSound(enabled)
    this.isSoundOn = typeof result === 'boolean' ? result : enabled
  }

  getMoodData = () => this.sky?.getMoodData() ?? null

  saveCustomMood = (
    title: string,
    skyTint: string,
    lightTint: string,
    baseMood: ReturnType<SkyController['getMoodData']> | null
  ): { ok: boolean; message: string; value?: string } => {
    if (!this.sky) return { ok: false, message: 'Sky unavailable' }
    const trimmed = title.trim()
    if (!trimmed) return { ok: false, message: 'Enter a name' }
    const mood = baseMood ? structuredClone(baseMood) : this.sky.getMoodData()
    mood.label = trimmed
    if (skyTint !== mood.sky.color) {
      mood.sky = { color: skyTint, amount: Math.max(0.35, mood.sky.amount) }
    }
    if (lightTint !== mood.light.color) {
      mood.light = { color: lightTint, amount: Math.max(0.4, mood.light.amount) }
    }
    const stored = storeMood(trimmed, mood)
    if (!stored) return { ok: false, message: 'Could not save mood' }
    this.sky.setCustomMood(trimmed, mood)
    this.refreshSavedMoods()
    this.syncFromSky()
    return { ok: true, message: 'Mood saved', value: 'custom:' + trimmed }
  }

  resetMood = () => {
    this.sky?.resetMood()
    this.syncFromSky()
  }
}

export const atmosphereState = new AtmosphereState()
