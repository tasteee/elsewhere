import { putIslandSave, type ApiErrorT, type IslandT } from '../api/elsewhereApi'
import { gameState } from './game.svelte'

// Local-first autosave. Every edit is written to this browser right away
// (coalesced for a moment). The cloud copy follows 30 seconds after the last
// edit, and never later than 2 minutes after the first unsynced edit.
const localDelayMs = 700
const cloudQuietMs = 30_000
const cloudMaxWaitMs = 120_000
const retryStartMs = 15_000
const retryLimitMs = 300_000
const keepaliveLimit = 60_000

const guestKey = 'elsewhere-v1'
const islandKey = (islandId: string) => `elsewhere.island.${islandId}`
const conflictKey = (islandId: string) => `elsewhere.island.${islandId}.conflict`

type LocalCopyT = {
  records: any[]
  baseRevision: number
  isDirty: boolean
}

type OpenIslandT = {
  id: string
  baseRevision: number
}

let openIsland: OpenIslandT | null = null
let latestRecords: any[] | null = null
let isLocalWritePending = false
let isCloudDirty = false
let isSyncing = false
let isStopped = false
let retryDelayMs = retryStartMs
let localTimer: ReturnType<typeof setTimeout> | undefined
let quietTimer: ReturnType<typeof setTimeout> | undefined
let maxWaitTimer: ReturnType<typeof setTimeout> | undefined
let retryTimer: ReturnType<typeof setTimeout> | undefined
let hasListeners = false

const readLocalCopy = (islandId: string): LocalCopyT | null => {
  try {
    const text = localStorage.getItem(islandKey(islandId))
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

const writeLocalCopy = () => {
  isLocalWritePending = false
  const hasIsland = openIsland !== null && latestRecords !== null
  if (!hasIsland) return
  const copy: LocalCopyT = {
    records: latestRecords!,
    baseRevision: openIsland!.baseRevision,
    isDirty: isCloudDirty
  }
  try {
    localStorage.setItem(islandKey(openIsland!.id), JSON.stringify(copy))
  } catch {
    gameState.toast('Storage full · changes unsaved')
  }
}

const clearTimers = () => {
  clearTimeout(quietTimer)
  clearTimeout(maxWaitTimer)
  clearTimeout(retryTimer)
  quietTimer = undefined
  maxWaitTimer = undefined
  retryTimer = undefined
}

const handleConflict = () => {
  isStopped = true
  clearTimers()
  gameState.showProblem('This island was changed on another device. Reload to continue.')
}

const syncToCloud = async (isUnloading = false) => {
  const hasWork = openIsland !== null && latestRecords !== null && isCloudDirty
  if (!hasWork || isSyncing || isStopped) return
  clearTimers()
  isSyncing = true
  const target = openIsland!
  const records = latestRecords!
  isCloudDirty = false
  const save = { version: 1 as const, records }
  const size = isUnloading ? JSON.stringify(save).length : 0
  const canKeepAlive = isUnloading && size < keepaliveLimit
  try {
    const result = await putIslandSave(target.id, save, target.baseRevision, canKeepAlive)
    target.baseRevision = result.revision
    retryDelayMs = retryStartMs
  } catch (error) {
    isCloudDirty = true
    const status = (error as ApiErrorT).status
    if (status === 409) return handleConflict()
    console.warn('Island sync failed', error)
    retryTimer = setTimeout(() => syncToCloud(), retryDelayMs)
    retryDelayMs = Math.min(retryDelayMs * 2, retryLimitMs)
  } finally {
    isSyncing = false
    writeLocalCopy()
    const editedDuringSync = isCloudDirty && retryTimer === undefined && !isStopped
    if (editedDuringSync) scheduleCloudSync()
  }
}

const scheduleCloudSync = () => {
  clearTimeout(quietTimer)
  quietTimer = setTimeout(() => syncToCloud(), cloudQuietMs)
  const hasMaxWait = maxWaitTimer !== undefined
  if (hasMaxWait) return
  maxWaitTimer = setTimeout(() => syncToCloud(), cloudMaxWaitMs)
}

export const hasUnsyncedEdits = (): boolean => isCloudDirty || isSyncing

export const flushIslandSave = async () => {
  clearTimeout(localTimer)
  if (isLocalWritePending) writeLocalCopy()
  await syncToCloud()
}

const handleVisibility = () => {
  const isHidden = document.visibilityState === 'hidden'
  if (!isHidden || !openIsland) return
  clearTimeout(localTimer)
  if (isLocalWritePending) writeLocalCopy()
  syncToCloud(true)
}

const handlePageHide = () => {
  if (!openIsland) return
  clearTimeout(localTimer)
  if (isLocalWritePending) writeLocalCopy()
  syncToCloud(true)
}

// Picks the records to start from. Unsynced local edits win only when they
// were made on top of the same cloud revision; otherwise the cloud copy wins
// and the local copy is kept aside so nothing is lost.
export const startIslandSync = (island: IslandT): any[] | null => {
  openIsland = { id: island.id, baseRevision: island.revision }
  latestRecords = null
  isCloudDirty = false
  isStopped = false
  retryDelayMs = retryStartMs
  if (!hasListeners) {
    hasListeners = true
    document.addEventListener('visibilitychange', handleVisibility)
    addEventListener('pagehide', handlePageHide)
  }
  const cloudRecords = island.save?.records ?? null
  const local = readLocalCopy(island.id)
  const hasUnsyncedEdits = local !== null && local.isDirty
  if (!hasUnsyncedEdits) return cloudRecords
  const isSameBase = local!.baseRevision === island.revision
  if (isSameBase) {
    latestRecords = local!.records
    isCloudDirty = true
    scheduleCloudSync()
    gameState.toast('Restored edits that had not synced')
    return local!.records
  }
  localStorage.setItem(conflictKey(island.id), JSON.stringify(local))
  localStorage.removeItem(islandKey(island.id))
  gameState.toast('Another device changed this island · your older edits were kept aside')
  return cloudRecords
}

export const stopIslandSync = () => {
  clearTimers()
  clearTimeout(localTimer)
  openIsland = null
  latestRecords = null
}

// Called by the scene after every edit.
export const saveIslandRecords = (records: any[], isGuest: boolean) => {
  if (isGuest) {
    try {
      localStorage.setItem(guestKey, JSON.stringify(records))
    } catch {
      gameState.toast('Storage full · changes unsaved')
    }
    return
  }
  const hasIsland = openIsland !== null
  if (!hasIsland || isStopped) return
  latestRecords = records
  isCloudDirty = true
  isLocalWritePending = true
  clearTimeout(localTimer)
  localTimer = setTimeout(writeLocalCopy, localDelayMs)
  scheduleCloudSync()
}
