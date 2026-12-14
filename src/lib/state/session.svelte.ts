import { toaster } from '@tasteee/zest/z-toaster'
import {
  clearToken,
  createIsland,
  deleteIsland,
  fetchIsland,
  fetchIslands,
  fetchUser,
  patchIsland,
  readToken,
  startGoogleSignIn,
  takeTokenFromUrl,
  type ApiErrorT,
  type IslandDetailsT,
  type IslandSummaryT,
  type IslandVisibilityT,
  type UserT
} from '../api/elsewhereApi'
import { readSavedIsland } from '../engine/islandData'
import { flushIslandSave, startIslandSync, stopIslandSync } from './islandSync'

export type ScreenT = 'checking' | 'signedOut' | 'islands' | 'playing'
export type PlayModeT = 'cloud' | 'guest'

type SessionStateT = {
  screen: ScreenT
  playMode: PlayModeT
  islandName: string
  // The cloud island being played. Null for guests.
  islandId: string | null
  // Islands with a visibility change still on its way to the server.
  savingVisibilityIds: string[]
  // The island whose Rename dialog is open.
  renamingId: string | null
  user: UserT | null
  islands: IslandSummaryT[]
  hasLocalIsland: boolean
  isBusy: boolean
  message: string
  // The records the scene should start from. Null means a fresh island.
  openingRecords: any[] | null
}

export const sessionState = $state<SessionStateT>({
  screen: 'checking',
  playMode: 'cloud',
  islandName: '',
  islandId: null,
  savingVisibilityIds: [],
  renamingId: null,
  user: null,
  islands: [],
  hasLocalIsland: false,
  isBusy: false,
  message: '',
  openingRecords: null
})

const checkForLocalIsland = (): boolean => readSavedIsland() !== null

const showSignedOut = (message = '') => {
  sessionState.user = null
  sessionState.islands = []
  sessionState.screen = 'signedOut'
  sessionState.message = message
}

const loadIslandList = async () => {
  sessionState.islands = await fetchIslands()
  sessionState.hasLocalIsland = checkForLocalIsland()
  sessionState.screen = 'islands'
}

const describeFailure = (error: unknown): string => {
  const status = (error as ApiErrorT).status
  if (status === 401) return 'Your session ended. Please sign in again.'
  return 'Could not reach Elsewhere. Check your connection and try again.'
}

export const loadSession = async () => {
  takeTokenFromUrl()
  const hasToken = readToken() !== null
  if (!hasToken) return showSignedOut()
  sessionState.screen = 'checking'
  try {
    sessionState.user = await fetchUser()
    await loadIslandList()
  } catch (error) {
    console.warn('Could not load session', error)
    const wasSignedOut = (error as ApiErrorT).status === 401
    if (wasSignedOut) return showSignedOut(describeFailure(error))
    sessionState.screen = 'signedOut'
    sessionState.message = describeFailure(error)
  }
}

export const signInWithGoogle = () => startGoogleSignIn()

export const playAsGuest = () => {
  sessionState.playMode = 'guest'
  sessionState.islandName = 'Guest island'
  sessionState.openingRecords = readSavedIsland()
  sessionState.screen = 'playing'
}

const enterPlaying = () => {
  sessionState.playMode = 'cloud'
  sessionState.screen = 'playing'
  history.pushState({ elsewhereIsland: true }, '')
}

export const openIsland = async (summary: IslandSummaryT) => {
  sessionState.isBusy = true
  sessionState.message = ''
  try {
    const island = await fetchIsland(summary.id)
    sessionState.openingRecords = startIslandSync(island)
    sessionState.islandName = summary.name
    sessionState.islandId = summary.id
    enterPlaying()
  } catch (error) {
    console.warn('Could not open island', error)
    sessionState.message = 'That island would not open. Try again.'
  }
  sessionState.isBusy = false
}

export const createNewIsland = async (name: string) => {
  sessionState.isBusy = true
  sessionState.message = ''
  try {
    const summary = await createIsland(name)
    sessionState.isBusy = false
    await openIsland(summary)
  } catch (error) {
    console.warn('Could not create island', error)
    const isFull = (error as ApiErrorT).status === 409
    sessionState.message = isFull ? 'You have reached the island limit.' : 'Could not create the island.'
    sessionState.isBusy = false
  }
}

// Copies the island saved in this browser into the account.
export const uploadLocalIsland = async () => {
  const records = readSavedIsland()
  if (records === null) return
  sessionState.isBusy = true
  sessionState.message = ''
  try {
    await createIsland('My first island', { version: 1, records })
    await loadIslandList()
  } catch (error) {
    console.warn('Could not upload island', error)
    sessionState.message = 'Could not upload your island. Try again.'
  }
  sessionState.isBusy = false
}

export const findIsland = (islandId: string | null): IslandSummaryT | null =>
  sessionState.islands.find(island => island.id === islandId) ?? null

const applyIslandDetails = (islandId: string, details: IslandDetailsT) => {
  const island = findIsland(islandId)
  if (!island) return
  Object.assign(island, details)
  const isActiveName = islandId === sessionState.islandId && details.name !== undefined
  if (isActiveName) sessionState.islandName = details.name!
}

// The new name shows only once the server has it, so a failure has nothing to undo.
export const renameIsland = async (islandId: string, name: string): Promise<boolean> => {
  try {
    await patchIsland(islandId, { name })
    applyIslandDetails(islandId, { name })
    return true
  } catch (error) {
    console.warn('Could not rename island', error)
    toaster.show({ title: 'Could not rename the island', tone: 'danger' })
    return false
  }
}

// Shows the new visibility at once and puts the old one back if saving fails.
export const setIslandVisibility = async (islandId: string, visibility: IslandVisibilityT) => {
  const island = findIsland(islandId)
  const previous = island?.visibility ?? 'private'
  const isSaving = sessionState.savingVisibilityIds.includes(islandId)
  if (!island || isSaving || previous === visibility) return
  sessionState.savingVisibilityIds.push(islandId)
  applyIslandDetails(islandId, { visibility })
  try {
    await patchIsland(islandId, { visibility })
    toaster.show({ title: `"${island.name}" is now ${visibility}`, tone: 'success' })
  } catch (error) {
    console.warn('Could not change island visibility', error)
    applyIslandDetails(islandId, { visibility: previous })
    toaster.show({ title: `Could not make "${island.name}" ${visibility}`, tone: 'danger' })
  }
  sessionState.savingVisibilityIds = sessionState.savingVisibilityIds.filter(id => id !== islandId)
}

export const removeIsland = async (summary: IslandSummaryT) => {
  sessionState.isBusy = true
  try {
    await deleteIsland(summary.id)
    await loadIslandList()
  } catch (error) {
    console.warn('Could not delete island', error)
    sessionState.message = 'Could not delete that island.'
  }
  sessionState.isBusy = false
}

// Reloading is the cleanest way to reset the 3D scene.
export const leaveIsland = async () => {
  await flushIslandSave()
  stopIslandSync()
  location.reload()
}

export const signOut = async () => {
  await flushIslandSave()
  stopIslandSync()
  clearToken()
  location.reload()
}

export const watchBackButton = () => {
  addEventListener('popstate', () => {
    const isPlayingCloud = sessionState.screen === 'playing' && sessionState.playMode === 'cloud'
    if (isPlayingCloud) leaveIsland()
  })
}
