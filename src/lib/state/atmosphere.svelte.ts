import { insertMood, moodExamples, readMoods, removeMood, renameMood, storeMood } from '../engine/mood-library.js'
import { skyMoodOrder, skyMoods } from '../engine/atmosphere-moods.js'
import type { QualityPreference, QualityTier } from '../engine/rendererSetup'
import { defaultDayDurationSeconds, timeFlowPresets, type TimeFlowKeyT } from '../engine/timeFlow'

export interface MoodData {
  label?: string
  sky: { color: string; amount: number }
  light: { color: string; amount: number }
  /** Saved moods remember the sliders they were captured with. */
  intensity?: number
  exposure?: number
  [key: string]: unknown
}

export interface NameCheckT {
  problem: string
  /** Saving would overwrite a mood the player already has. */
  isReplace: boolean
  canSubmit: boolean
}

export interface DeletedMoodT {
  name: string
  mood: MoodData
  index: number
  wasActive: boolean
}

type SavedMoodT = { name: string; mood: MoodData }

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

class AtmosphereState {
  ready = $state(false)
  hours = $state(12)
  isCycling = $state(false)
  secondsPerDay = $state(defaultDayDurationSeconds)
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

  /** HH:MM; only changes when the in-game minute does. */
  clock = $derived(formatClock(this.hours))
  timeFlow = $derived<TimeFlowKeyT>(
    this.isCycling
      ? (timeFlowPresets.find(preset => preset.dayDurationSeconds === this.secondsPerDay)?.key ?? 'paused')
      : 'paused'
  )

  activeMood = $derived(this.moodCards.find(card => card.id === this.moodId))
  isMoodDirty = $derived(
    this.isTinted ||
      Math.abs(this.moodStrength - (this.activeMood?.intensity ?? 1)) > 0.005 ||
      Math.abs(this.lightStrength - (this.activeMood?.exposure ?? 1)) > 0.005
  )

  /** A saved mood whose look has been edited since it was last saved. */
  canUpdateMood = $derived(Boolean(this.activeMood?.isCustom) && this.isMoodDirty)

  private previousMoodId = 'natural'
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

  setTime = (hours: number) => {
    this.hours = hours
    this.sky?.setTime(hours)
  }

  chooseTimeFlow = (key: string) => {
    const preset = timeFlowPresets.find(item => item.key === key)
    if (!preset || !this.sky) return
    const seconds = preset.dayDurationSeconds
    const shouldCycle = seconds > 0
    if (shouldCycle) this.sky.setSecondsPerDay(seconds)
    if (shouldCycle !== this.sky.getIsCycling()) this.sky.toggleCycling()
    this.syncFromSky()
  }

  setMood = (id: string) => {
    const card = this.moodCards.find(item => item.id === id)
    if (!card || !this.sky) return
    if (id !== this.moodId) this.previousMoodId = this.moodId
    this.sky.setMood(id, { strength: card.intensity, light: card.exposure ?? 1 })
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
    this.setMood(this.moodId)
  }

  private findSavedCard = (name: string, except: string | null) =>
    this.moodCards.find(
      card => card.isCustom && card.label !== except && card.label.toLowerCase() === name.toLowerCase()
    )

  /** Rules for a typed name; `from` is the mood being renamed, or null for a new one. */
  checkMoodName = (title: string, from: string | null): NameCheckT => {
    const name = title.trim()
    const blocked = { problem: '', isReplace: false, canSubmit: false }
    const allowed = { problem: '', isReplace: false, canSubmit: true }
    if (!name) return blocked
    const isReserved = this.moodCards.some(
      card => !card.isCustom && card.label.toLowerCase() === name.toLowerCase()
    )
    if (isReserved) return { ...blocked, problem: 'Reserved preset name' }
    const match = this.findSavedCard(name, from)
    if (from === null) return { ...allowed, isReplace: Boolean(match) }
    if (name === from) return blocked
    if (match) return { ...blocked, problem: 'That name is taken' }
    return allowed
  }

  private writeLook = (name: string): string => {
    if (!this.sky) return 'Sky unavailable'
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

  /** Saves the look on screen, replacing a mood of the same name. Returns a problem, or ''. */
  saveMood = (title: string): string => {
    const check = this.checkMoodName(title, null)
    if (!check.canSubmit) return check.problem || 'Enter a name'
    const name = title.trim()
    return this.writeLook(this.findSavedCard(name, null)?.label ?? name)
  }

  updateSavedMood = (name: string): string => this.writeLook(name)

  renameSavedMood = (from: string, title: string): string => {
    if (!this.sky) return 'Sky unavailable'
    const check = this.checkMoodName(title, from)
    if (!check.canSubmit) return check.problem
    const name = title.trim()
    const saved = (readMoods() as SavedMoodT[]).find(item => item.name === from)
    if (!saved || !renameMood(from, name)) return 'Could not rename mood'
    this.sky.addMood(name, { ...saved.mood, label: name })
    this.refreshMoods()
    if (this.moodId === 'custom:' + from) this.relabelActive('custom:' + name)
    if (this.previousMoodId === 'custom:' + from) this.previousMoodId = 'custom:' + name
    this.sky.forgetMood(from)
    return ''
  }

  // A rename must not throw away unsaved edits to the look on screen.
  private relabelActive = (id: string) => {
    if (!this.sky) return
    const look = this.sky.getMoodData()
    const strength = this.moodStrength
    const light = this.lightStrength
    const tints = this.isTinted ? { sky: this.skyTint, light: this.lightTint } : null
    const previous = this.previousMoodId
    this.setMood(id)
    // The same mood under a new name is not a step back to return to.
    this.previousMoodId = previous
    this.setMoodStrength(strength)
    this.setLightStrength(light)
    if (!tints) return
    this.sky.tuneMood(look)
    this.skyTint = tints.sky
    this.lightTint = tints.light
    this.isTinted = true
  }

  /** Removes a saved mood and returns what Undo needs to put it back. */
  deleteSavedMood = (name: string): DeletedMoodT | null => {
    if (!this.sky) return null
    const list = readMoods() as SavedMoodT[]
    const index = list.findIndex(item => item.name === name)
    if (index < 0 || !removeMood(name)) return null
    const wasActive = this.moodId === 'custom:' + name
    this.refreshMoods()
    if (wasActive) {
      const hasPrevious = this.moodCards.some(card => card.id === this.previousMoodId)
      this.setMood(hasPrevious ? this.previousMoodId : 'natural')
    }
    this.sky.forgetMood(name)
    return { name, mood: list[index].mood, index, wasActive }
  }

  restoreMood = ({ name, mood, index, wasActive }: DeletedMoodT): boolean => {
    // A mood saved under the same name since the delete wins.
    if (!this.sky || this.findSavedCard(name, null)) return false
    if (!insertMood(name, mood, index)) return false
    this.sky.addMood(name, mood)
    this.refreshMoods()
    if (wasActive) this.setMood('custom:' + name)
    return true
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
