import {
  patchIsland,
  putIslandSave,
  type ApiErrorT,
  type IslandHomesT,
  type IslandSaveT,
  type IslandT
} from '../api/elsewhereApi'
import { gameState } from './game.svelte'
import { setSaveStatus } from './saveStatus.svelte'
import {
  hashSaveRecords,
  hashText,
  readStoredValue,
  removeStoredValue,
  writeStoredValue
} from './saveStorage'

// Local-first autosave. Every edit is written to this browser right away
// (coalesced for a moment). The cloud copy follows 30 seconds after the last
// edit, and never later than 2 minutes after the first unsynced edit.
const localDelayMs = 700
const cloudQuietMs = 30_000
const cloudMaxWaitMs = 120_000
const retryStartMs = 15_000
const retryLimitMs = 300_000
const keepaliveLimit = 60_000
const thumbWidth = 640
const thumbHeight = 400
// Tried in order until the preview fits under the size limit.
const thumbQualities = [0.78, 0.64, 0.5, 0.36]
const thumbMaxChars = 90_000
const thumbInitialDelayMs = 2_500
const thumbMinIntervalMs = 15_000
const thumbFlushTimeoutMs = 250

const guestKey = 'elsewhere-v1'
const guestHomesKey = 'elsewhere.homes.1'
const guestMetaKey = 'elsewhere-v1.meta'
const islandKey = (islandId: string) => `elsewhere.island.${islandId}`
const conflictKey = (islandId: string) => `elsewhere.island.${islandId}.conflict`
const thumbKey = (islandId: string) => `elsewhere.island.${islandId}.thumb`

const emptyHomes = (): IslandHomesT => ({ walls: [], stairs: [] })

type LocalCopyT = {
  islandId?: string
  records: any[]
  homes?: IslandHomesT
  baseRevision: number
  isDirty: boolean
  updatedAt?: string
  contentHash?: string
}

type OpenIslandT = {
  id: string
  baseRevision: number
}

let openIsland: OpenIslandT | null = null
let latestRecords: any[] | null = null
let latestHomes: IslandHomesT | null = null
let latestHash: string | null = null
let latestUpdatedAt = ''
let lastSyncedHash: string | null = null
let isLocalWritePending = false
let isCloudDirty = false
let isSyncing = false
let isStopped = false
let retryDelayMs = retryStartMs
let localTimer: ReturnType<typeof setTimeout> | undefined
let quietTimer: ReturnType<typeof setTimeout> | undefined
let maxWaitTimer: ReturnType<typeof setTimeout> | undefined
let retryTimer: ReturnType<typeof setTimeout> | undefined
let thumbTimer: ReturnType<typeof setTimeout> | undefined
let hasListeners = false
let wantsThumbnail = false
let lastThumbCapturedAt = 0
let latestThumbnail: string | null = null
let isThumbnailDirty = false
let thumbCanvas: HTMLCanvasElement | null = null
let thumbnailWaiters: Array<(thumb: string | null) => void> = []

export const readLocalThumbnail = (islandId: string): string | null => {
  try {
    return localStorage.getItem(thumbKey(islandId))
  } catch {
    return null
  }
}

const removeLocalThumbnail = (islandId: string) => {
  try {
    localStorage.removeItem(thumbKey(islandId))
  } catch {
    // Ignore storage errors on cleanup.
  }
}

export const removeLocalIslandData = async (islandId: string) => {
  removeLocalThumbnail(islandId)
  await Promise.all([
    removeStoredValue(islandKey(islandId)),
    removeStoredValue(conflictKey(islandId))
  ])
}

const writeLocalThumbnail = (islandId: string, thumb: string) => {
  try {
    localStorage.setItem(thumbKey(islandId), thumb)
  } catch {
    // Thumbnails are best-effort; never disrupt saving.
  }
}

const captureCanvasThumbnail = (surface: HTMLCanvasElement): string | null => {
  if (surface.width === 0 || surface.height === 0) return null
  if (!thumbCanvas) {
    thumbCanvas = document.createElement('canvas')
    thumbCanvas.width = thumbWidth
    thumbCanvas.height = thumbHeight
  }
  const ctx = thumbCanvas.getContext('2d')
  if (!ctx) return null
  const targetAspect = thumbWidth / thumbHeight
  const sourceAspect = surface.width / surface.height
  let sx = 0
  let sy = 0
  let sw = surface.width
  let sh = surface.height
  if (sourceAspect > targetAspect) {
    sw = Math.round(surface.height * targetAspect)
    sx = Math.round((surface.width - sw) / 2)
  } else {
    sh = Math.round(surface.width / targetAspect)
    sy = Math.round((surface.height - sh) / 2)
  }
  try {
    ctx.drawImage(surface, sx, sy, sw, sh, 0, 0, thumbWidth, thumbHeight)
    for (const quality of thumbQualities) {
      let dataUrl = thumbCanvas.toDataURL('image/webp', quality)
      if (!dataUrl.startsWith('data:image/webp;base64,')) {
        dataUrl = thumbCanvas.toDataURL('image/jpeg', quality)
      }
      const fits = dataUrl.startsWith('data:image/') && dataUrl.length <= thumbMaxChars
      if (fits) return dataUrl
    }
    return null
  } catch {
    return null
  }
}

const resolveThumbnailWaiters = (thumb: string | null) => {
  if (thumbnailWaiters.length === 0) return
  const waiters = thumbnailWaiters
  thumbnailWaiters = []
  for (const resolve of waiters) resolve(thumb)
}

// Called synchronously right after the 3D scene renders a frame.
export const capturePendingThumbnail = (surface: HTMLCanvasElement) => {
  if (!wantsThumbnail || !openIsland) return
  wantsThumbnail = false
  lastThumbCapturedAt = Date.now()
  const thumb = captureCanvasThumbnail(surface)
  if (thumb) {
    latestThumbnail = thumb
    isThumbnailDirty = true
    writeLocalThumbnail(openIsland.id, thumb)
  }
  resolveThumbnailWaiters(thumb)
}

const requestFreshThumbnail = (): Promise<string | null> => {
  if (!openIsland || document.visibilityState === 'hidden') return Promise.resolve(latestThumbnail)
  wantsThumbnail = true
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      thumbnailWaiters = thumbnailWaiters.filter(fn => fn !== done)
      resolve(latestThumbnail)
    }, thumbFlushTimeoutMs)
    const done = (thumb: string | null) => {
      clearTimeout(timer)
      resolve(thumb ?? latestThumbnail)
    }
    thumbnailWaiters.push(done)
  })
}

const readLocalCopy = async (islandId: string): Promise<LocalCopyT | null> => {
  try {
    const text = await readStoredValue(islandKey(islandId))
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

const hashPayload = (records: any[], homes: IslandHomesT | null | undefined): string =>
  homes ? hashText(JSON.stringify({ records, homes })) : hashSaveRecords(records)

const writeLocalCopy = async () => {
  isLocalWritePending = false
  const hasIsland = openIsland !== null && latestRecords !== null
  if (!hasIsland) return
  const contentHash = latestHash ?? hashPayload(latestRecords!, latestHomes)
  const updatedAt = latestUpdatedAt || new Date().toISOString()
  const copy: LocalCopyT = {
    islandId: openIsland!.id,
    records: latestRecords!,
    ...(latestHomes ? { homes: latestHomes } : {}),
    baseRevision: openIsland!.baseRevision,
    isDirty: isCloudDirty,
    updatedAt,
    contentHash
  }
  const ok = await writeStoredValue(islandKey(openIsland!.id), JSON.stringify(copy))
  if (!ok) gameState.toast('Storage full · changes unsaved')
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
  setSaveStatus('conflict')
  gameState.showProblem('This island was changed on another device. Reload to continue.')
}

const isOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false

const syncToCloud = async (isUnloading = false): Promise<boolean> => {
  const hasWork = openIsland !== null && latestRecords !== null && isCloudDirty
  if (!hasWork || isSyncing || isStopped) return true
  const uploadedHash = latestHash ?? hashPayload(latestRecords!, latestHomes)
  if (lastSyncedHash !== null && uploadedHash === lastSyncedHash) {
    clearTimers()
    isCloudDirty = false
    setSaveStatus('saved')
    await writeLocalCopy()
    return true
  }
  clearTimers()
  isSyncing = true
  setSaveStatus('saving')
  const target = openIsland!
  const records = latestRecords!
  const homes = latestHomes
  isCloudDirty = false
  const save: IslandSaveT = homes ? { version: 1, records, homes } : { version: 1, records }
  // A closing page sends the save alone: a preview could push it past the keepalive limit.
  const canSendThumbnail = isThumbnailDirty && !isUnloading
  const thumbnail = canSendThumbnail ? (latestThumbnail ?? undefined) : undefined
  const payload = thumbnail ? { save, revision: target.baseRevision, thumbnail } : { save, revision: target.baseRevision }
  const size = isUnloading ? JSON.stringify(payload).length : 0
  const canKeepAlive = isUnloading && size < keepaliveLimit
  let succeeded = false
  try {
    const result = await putIslandSave(target.id, save, target.baseRevision, canKeepAlive, thumbnail)
    target.baseRevision = result.revision
    lastSyncedHash = uploadedHash
    if (thumbnail && latestThumbnail === thumbnail) isThumbnailDirty = false
    retryDelayMs = retryStartMs
    succeeded = true
  } catch (error) {
    isCloudDirty = true
    const status = (error as ApiErrorT).status
    if (status === 409) {
      handleConflict()
      return false
    }
    console.warn('Island sync failed', error)
    setSaveStatus(isOffline() ? 'offline' : 'failed')
    retryTimer = setTimeout(() => syncToCloud(), retryDelayMs)
    retryDelayMs = Math.min(retryDelayMs * 2, retryLimitMs)
  } finally {
    isSyncing = false
    void writeLocalCopy()
    const editedDuringSync = isCloudDirty && retryTimer === undefined && !isStopped
    if (editedDuringSync) {
      setSaveStatus(isOffline() ? 'offline' : 'dirty')
      scheduleCloudSync()
    } else if (succeeded && !isStopped) {
      setSaveStatus('saved', true)
    }
  }
  return succeeded
}

const scheduleCloudSync = () => {
  clearTimeout(quietTimer)
  quietTimer = setTimeout(() => syncToCloud(), cloudQuietMs)
  const hasMaxWait = maxWaitTimer !== undefined
  if (hasMaxWait) return
  maxWaitTimer = setTimeout(() => syncToCloud(), cloudMaxWaitMs)
}

export const hasUnsyncedEdits = (): boolean => isCloudDirty || isSyncing

export type ManualSaveResultT = 'saved' | 'up-to-date' | 'failed' | 'conflict'

export const manualSaveIsland = async (): Promise<ManualSaveResultT> => {
  if (!openIsland) return 'up-to-date'
  if (isStopped) return 'conflict'
  clearTimeout(localTimer)
  if (isLocalWritePending) await writeLocalCopy()
  if (!isCloudDirty && !isThumbnailDirty) return 'up-to-date'
  if (isCloudDirty) {
    await requestFreshThumbnail()
    const ok = await syncToCloud()
    if (isStopped) return 'conflict'
    return ok ? 'saved' : 'failed'
  }
  if (isThumbnailDirty && latestThumbnail) {
    const thumb = latestThumbnail
    setSaveStatus('saving')
    try {
      await patchIsland(openIsland.id, { thumbnail: thumb })
      if (latestThumbnail === thumb) isThumbnailDirty = false
      setSaveStatus('saved', true)
      return 'saved'
    } catch {
      setSaveStatus(isOffline() ? 'offline' : 'failed')
      return 'failed'
    }
  }
  return 'up-to-date'
}

export const flushIslandSave = async () => {
  clearTimeout(localTimer)
  if (isLocalWritePending) await writeLocalCopy()
  await requestFreshThumbnail()
  await syncToCloud()
  if (openIsland && isThumbnailDirty && latestThumbnail && !isStopped) {
    const thumb = latestThumbnail
    try {
      await patchIsland(openIsland.id, { thumbnail: thumb })
      if (latestThumbnail === thumb) isThumbnailDirty = false
    } catch {
      // Best-effort: local cache still has the thumbnail if offline or Worker is older.
    }
  }
}

const handleVisibility = () => {
  const isHidden = document.visibilityState === 'hidden'
  if (!isHidden || !openIsland) return
  clearTimeout(localTimer)
  if (isLocalWritePending) void writeLocalCopy()
  syncToCloud(true)
}

const handlePageHide = () => {
  if (!openIsland) return
  clearTimeout(localTimer)
  if (isLocalWritePending) void writeLocalCopy()
  syncToCloud(true)
}

const handleOnline = () => {
  if (!openIsland || isStopped) return
  if (isCloudDirty) {
    retryDelayMs = retryStartMs
    void syncToCloud()
  }
}

const handleOffline = () => {
  if (!openIsland || isStopped) return
  if (isCloudDirty) setSaveStatus('offline')
}

export type OpenedIslandDataT = {
  records: any[] | null
  homes: IslandHomesT | null
}

// Picks the records & homes to start from. Unsynced local edits win only when
// they were made on top of the same cloud revision; otherwise the cloud copy
// wins and the local copy is kept aside so nothing is lost.
export const startIslandSync = async (island: IslandT): Promise<OpenedIslandDataT> => {
  openIsland = { id: island.id, baseRevision: island.revision }
  latestRecords = null
  latestHomes = null
  latestHash = null
  latestUpdatedAt = island.updatedAt
  isCloudDirty = false
  isStopped = false
  retryDelayMs = retryStartMs
  setSaveStatus('saved')
  wantsThumbnail = false
  lastThumbCapturedAt = 0
  latestThumbnail = null
  isThumbnailDirty = false
  clearTimeout(thumbTimer)
  thumbTimer = setTimeout(() => {
    if (openIsland) wantsThumbnail = true
  }, thumbInitialDelayMs)
  if (!hasListeners) {
    hasListeners = true
    document.addEventListener('visibilitychange', handleVisibility)
    addEventListener('pagehide', handlePageHide)
    addEventListener('online', handleOnline)
    addEventListener('offline', handleOffline)
  }
  const cloudRecords = island.save?.records ?? null
  const cloudHomes = island.save?.homes ?? null
  const cloudHash = cloudRecords ? hashPayload(cloudRecords, cloudHomes) : null
  lastSyncedHash = cloudHash
  latestHomes = cloudHomes ?? emptyHomes()
  const local = await readLocalCopy(island.id)
  const hasUnsyncedEdits = local !== null && local.isDirty
  if (!hasUnsyncedEdits) return { records: cloudRecords, homes: cloudHomes }
  const localHomes = local!.homes ?? cloudHomes
  const localHash = local!.contentHash ?? hashPayload(local!.records, localHomes)
  if (cloudHash !== null && localHash === cloudHash) {
    await removeStoredValue(islandKey(island.id))
    return { records: cloudRecords, homes: cloudHomes }
  }
  const isSameBase = local!.baseRevision === island.revision
  if (isSameBase) {
    latestRecords = local!.records
    latestHomes = localHomes ?? emptyHomes()
    latestHash = localHash
    latestUpdatedAt = local!.updatedAt ?? new Date().toISOString()
    isCloudDirty = true
    setSaveStatus(isOffline() ? 'offline' : 'dirty')
    scheduleCloudSync()
    gameState.toast('Restored edits that had not synced')
    return { records: local!.records, homes: localHomes ?? null }
  }
  await writeStoredValue(conflictKey(island.id), JSON.stringify(local))
  await removeStoredValue(islandKey(island.id))
  gameState.toast('Another device changed this island · your older edits were kept aside')
  return { records: cloudRecords, homes: cloudHomes }
}

export const stopIslandSync = () => {
  clearTimers()
  clearTimeout(localTimer)
  clearTimeout(thumbTimer)
  thumbTimer = undefined
  wantsThumbnail = false
  latestThumbnail = null
  isThumbnailDirty = false
  resolveThumbnailWaiters(null)
  openIsland = null
  latestRecords = null
  latestHomes = null
  latestHash = null
  latestUpdatedAt = ''
  lastSyncedHash = null
  setSaveStatus('saved')
}

const markCloudChange = (records: any[], homes: IslandHomesT | null) => {
  const hasIsland = openIsland !== null
  if (!hasIsland || isStopped) return
  latestRecords = records
  if (homes) latestHomes = homes
  const hash = hashPayload(latestRecords, latestHomes)
  latestHash = hash
  latestUpdatedAt = new Date().toISOString()
  if (lastSyncedHash !== null && hash === lastSyncedHash) {
    clearTimers()
    isCloudDirty = false
    setSaveStatus('saved')
    isLocalWritePending = true
    clearTimeout(localTimer)
    localTimer = setTimeout(() => void writeLocalCopy(), localDelayMs)
    return
  }
  isCloudDirty = true
  isLocalWritePending = true
  if (!isSyncing) setSaveStatus(isOffline() ? 'offline' : 'dirty')
  if (Date.now() - lastThumbCapturedAt > thumbMinIntervalMs) wantsThumbnail = true
  clearTimeout(localTimer)
  localTimer = setTimeout(() => void writeLocalCopy(), localDelayMs)
  scheduleCloudSync()
}

// Called by the scene after every furniture/plant/light edit.
export const saveIslandRecords = (records: any[], isGuest: boolean, homes?: IslandHomesT | null) => {
  if (isGuest) {
    const serialized = JSON.stringify(records)
    const meta = { updatedAt: new Date().toISOString(), contentHash: hashText(serialized) }
    void writeStoredValue(guestKey, serialized).then(ok => {
      if (!ok) {
        setSaveStatus('failed')
        gameState.toast('Storage full · changes unsaved')
        return
      }
      setSaveStatus('saved', true)
      try {
        localStorage.setItem(guestMetaKey, JSON.stringify(meta))
      } catch {
        // Metadata is best-effort for guest saves.
      }
    })
    return
  }
  markCloudChange(records, homes ?? null)
}

// Called by the scene after every wall/opening/stair/surface edit.
export const saveIslandHomes = (homes: IslandHomesT, isGuest: boolean, records: any[]) => {
  if (isGuest) {
    const serialized = JSON.stringify(homes)
    void writeStoredValue(guestHomesKey, serialized).then(ok => {
      if (!ok) {
        setSaveStatus('failed')
        gameState.toast('House storage unavailable')
        return
      }
      setSaveStatus('saved', true)
    })
    return
  }
  markCloudChange(records, homes)
}

export const readGuestHomesAsync = async (): Promise<IslandHomesT | null> => {
  try {
    const text = await readStoredValue(guestHomesKey)
    if (!text) return null
    const parsed = JSON.parse(text)
    if (parsed && Array.isArray(parsed.walls) && Array.isArray(parsed.stairs)) return parsed
    return null
  } catch {
    return null
  }
}
