// The Time flow speeds. The panel labels, the saved value and the sky
// simulation all read this list.
export type TimeFlowKeyT = 'paused' | 'slow' | 'normal' | 'fast'

export interface TimeFlowPresetT {
  key: TimeFlowKeyT
  label: string
  /** Real seconds per in-game day; 0 freezes the clock. */
  dayDurationSeconds: number
}

export const timeFlowPresets: TimeFlowPresetT[] = [
  { key: 'paused', label: 'Paused', dayDurationSeconds: 0 },
  { key: 'slow', label: 'Slow', dayDurationSeconds: 3600 },
  { key: 'normal', label: 'Normal', dayDurationSeconds: 1440 },
  { key: 'fast', label: 'Fast', dayDurationSeconds: 300 }
]

export const defaultDayDurationSeconds = 1440

// Older saves hold the 1, 2 and 5 minute speeds.
const legacyDurations: Record<number, number> = { 60: 300, 120: 1440 }

const isPresetDuration = (seconds: number) =>
  timeFlowPresets.some(preset => preset.dayDurationSeconds > 0 && preset.dayDurationSeconds === seconds)

/** Turns a saved day length into a current one. */
export const migrateDayDuration = (saved: unknown): number => {
  const seconds = legacyDurations[Number(saved)] ?? Number(saved)
  if (!isPresetDuration(seconds)) return defaultDayDurationSeconds
  return seconds
}
