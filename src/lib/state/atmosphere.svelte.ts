import { moodExamples, readMoods, removeMood, renameMood, storeMood } from '../engine/mood-library.js'
import { skyMoodOrder, skyMoods } from '../engine/atmosphere-moods.js'
import type { QualityPreference, QualityTier } from '../engine/rendererSetup'

export interface MoodData {
  label?: string
  sky: { color: string; amount: number }
  light: { color: string; amount: number }
  /** Saved moods remember the sliders they were captured with. */
  intensity?: number
  exposure?: number
  [key: string]: unknown
}

export interface MoodCard {
  id: string
  label: string
  /** Gradient preview: sky tint to light tint. */
  sky: string
  light: string
  intensity: number
  exposure?: number
  isCustom: boolean
}

// How strong each built-in mood is meant to be when first picked.
const moodIntensity: Record<string, number> = {
  natural: 1, golden: 0.9, dreamy: 0.85, misty: 0.8, moonlit: 1, cozy: 0.9, neon: 0.9
}

const toCard = (id: string, mood: MoodData): MoodCard => ({
  id,
  label: mood.label ?? id,
  // Untinted moods preview as a clear daytime sky.
  sky: mood.sky.amount > 0 ? mood.sky.color : '#86cfe6',
  light: mood.light.amount > 0 ? mood.light.color : '#fff4db',
  intensity: mood.intensity ?? moodIntensity[id] ?? 1,
  exposure: mood.exposure,
  isCustom: id.startsWith('custom:')
})

export interface SkyController {
  getTime: () => number
  setTime: (hours: number) => void
  getIsCycling: () => boolean
  toggleCycling: () => void
  getSecondsPerDay: () => number
  setSecondsPerDay: (seconds: number) => void
  getMood: () => string
  setMood: (id: string, levels?: { strength?: number; light?: number }) => void
  getMoodStrength: () => number
  setMoodStrength: (value: number) => void
  getLightStrength: () => number
  setLightStrength: (value: number) => void
  getMoodData: () => MoodData
  tuneMood: (mood: MoodData) => void
  addMood: (name: string, mood: MoodData) => void
  forgetMood: (name: string) => void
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
  { label: 'Paused', detail: '', seconds: 0 },
  { label: 'Slow', detail: '5m', seconds: 300 },
  { label: 'Normal', detail: '2m', seconds: 120 },
  { label: 'Fast', detail: '1m', seconds: 60 }
]

class AtmosphereState {
  ready = $state(false)
  hours = $state(12)
  isCycling = $state(false)
  secondsPerDay = $state(300)
  moodId = $state('natural')
  moodStrength = $state(1)
  lightStrength = $state(1)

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

  moodCards = $state.raw<MoodCard[]>([])
  skyTint = $state('#86cfe6')
  lightTint = $state('#fff4db')
  isTinted = $state(false)

  activeMood = $derived(this.moodCards.find(card => card.id === this.moodId))
  isMoodDirty = $derived(
    this.isTinted ||
      Math.abs(this.moodStrength - (this.activeMood?.intensity ?? 1)) > 0.005 ||
      Math.abs(this.lightStrength - (this.activeMood?.exposure ?? 1)) > 0.005
  )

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
    this.seasons = weather.seasons
    const w = weather.get()
    this.weatherMode = w.mode
    this.weatherSeason = w.season
    this.windDirection = w.direction
    this.hasFlashes = w.hasFlashes
    this.isReduced = w.isReduced
    this.isSoundOn = w.isSoundOn
    this.refreshMoods()
    this.syncFromSky()
    this.readTints()
    this.ready = true
  }

  refreshMoods = () => {
    const builtIn = { ...skyMoods, ...moodExamples } as unknown as Record<string, MoodData>
    const ids = [...(skyMoodOrder as string[]), ...Object.keys(moodExamples)]
    const custom = (readMoods() as { name: string; mood: MoodData }[]).map(item =>
      toCard('custom:' + item.name, { ...item.mood, label: item.name })
    )
    this.moodCards = [...ids.map(id => toCard(id, builtIn[id])), ...custom]
  }

  private readTints = () => {
    const card = this.activeMood
    if (!card) return
    this.skyTint = card.sky
    this.lightTint = card.light
    this.isTinted = false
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

  setMood = (id: string, light?: number) => {
    const card = this.moodCards.find(item => item.id === id)
    if (!card || !this.sky) return
    this.sky.setMood(id, { strength: card.intensity, light: light ?? card.exposure })
    this.syncFromSky()
    this.readTints()
  }

  setTint = (part: 'sky' | 'light', color: string) => {
    if (!this.sky) return
    const shown = part === 'sky' ? this.skyTint : this.lightTint
    if (color.toLowerCase() === shown.toLowerCase()) return
    const mood = this.sky.getMoodData()
    // An untinted part needs some pull before its new color shows.
    const floor = part === 'sky' ? 0.35 : 0.4
    mood[part] = { color, amount: Math.max(floor, mood[part].amount) }
    this.sky.tuneMood(mood)
    if (part === 'sky') this.skyTint = color
    else this.lightTint = color
    this.isTinted = true
  }

  resetMood = () => {
    this.setMood(this.moodId, this.activeMood?.exposure ?? 1)
  }

  private checkName = (name: string): string => {
    if (!name) return 'Enter a name'
    if (this.moodCards.some(card => card.isCustom && card.label === name)) return 'That name is taken'
    return ''
  }

  /** Saves the look on screen. Returns a problem to show, or ''. */
  saveMood = (title: string): string => {
    if (!this.sky) return 'Sky unavailable'
    const name = title.trim()
    const problem = this.checkName(name)
    if (problem) return problem
    const mood: MoodData = {
      ...this.sky.getMoodData(),
      label: name,
      intensity: this.moodStrength,
      exposure: this.lightStrength
    }
    if (!storeMood(name, mood)) return 'Could not save mood'
    this.sky.addMood(name, mood)
    this.refreshMoods()
    this.setMood('custom:' + name)
    return ''
  }

  renameSavedMood = (from: string, title: string): string => {
    if (!this.sky) return 'Sky unavailable'
    const name = title.trim()
    if (name === from) return ''
    const problem = this.checkName(name)
    if (problem) return problem
    const saved = (readMoods() as { name: string; mood: MoodData }[]).find(item => item.name === from)
    if (!saved || !renameMood(from, name)) return 'Could not rename mood'
    this.sky.addMood(name, { ...saved.mood, label: name })
    this.refreshMoods()
    if (this.moodId === 'custom:' + from) this.setMood('custom:' + name)
    this.sky.forgetMood(from)
    return ''
  }

  deleteSavedMood = (name: string) => {
    if (!this.sky || !removeMood(name)) return
    this.refreshMoods()
    if (this.moodId === 'custom:' + name) this.setMood('natural')
    this.sky.forgetMood(name)
  }

  setMoodStrength = (value: number) => {
    this.moodStrength = value
    this.sky?.setMoodStrength(value)
  }

  setLightStrength = (value: number) => {
    this.lightStrength = value
    this.sky?.setLightStrength(value)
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
}

export const atmosphereState = new AtmosphereState()
