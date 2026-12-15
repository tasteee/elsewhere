// Quiet reactive save state for the HUD save button.

export type SaveStatusT = 'saved' | 'dirty' | 'saving' | 'offline' | 'failed' | 'conflict'

let settledTimer: ReturnType<typeof setTimeout> | undefined

export const saveStatusState = $state({
  status: 'saved' as SaveStatusT,
  justSaved: false
})

export const setSaveStatus = (next: SaveStatusT, flashSaved = false) => {
  clearTimeout(settledTimer)
  settledTimer = undefined
  saveStatusState.status = next
  saveStatusState.justSaved = next === 'saved' && flashSaved
  if (saveStatusState.justSaved) {
    settledTimer = setTimeout(() => {
      saveStatusState.justSaved = false
    }, 2200)
  }
}
