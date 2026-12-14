import {request} from './api.js'

const localKey = 'elsewhere-v1'
const saveDelayMs = 1500
const keepaliveLimit = 60000

// Cloud islands save to the API a moment after the last change.
// Offline play keeps writing to this browser, as before.
export const createIslandStore = (choice,onProblem) => {
  let pendingRecords = null
  let timer = 0
  let inFlight = Promise.resolve()

  const writeLocal = records => {
    try {
      localStorage.setItem(localKey,JSON.stringify(records))
    } catch {
      onProblem('Storage full · changes unsaved')
    }
  }

  const writeCloud = async (records,isUnloading) => {
    const body = {records}
    const size = JSON.stringify(body).length
    const keepalive = isUnloading && size < keepaliveLimit
    try {
      await request(`/islands/${choice.island.id}`,{method:'PUT',body,keepalive})
    } catch (error) {
      console.warn('Island save failed',error)
      onProblem('Could not save · check your connection')
    }
  }

  const flush = (isUnloading = false) => {
    clearTimeout(timer)
    const records = pendingRecords
    if (records === null) return inFlight
    pendingRecords = null
    inFlight = inFlight.then(() => writeCloud(records,isUnloading))
    return inFlight
  }

  const queue = records => {
    if (!choice) return writeLocal(records)
    pendingRecords = records
    clearTimeout(timer)
    timer = setTimeout(flush,saveDelayMs)
  }

  const handleVisibility = () => {
    if (document.visibilityState === 'hidden') flush(true)
  }
  if (choice) document.addEventListener('visibilitychange',handleVisibility)

  return {queue,flush}
}
