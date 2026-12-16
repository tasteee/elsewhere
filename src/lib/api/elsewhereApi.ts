const defaultApiUrl = 'https://elsewhere-api.grayrockie.workers.dev'
const configuredApiUrl = import.meta.env.VITE_ELSEWHERE_API_URL as string | undefined
const apiUrl = (configuredApiUrl || defaultApiUrl).replace(/\/+$/, '')
const tokenKey = 'elsewhere.session'

export type UserT = {
  id: string
  email: string | null
  name: string | null
  picture: string | null
}

export type IslandHomesT = {
  version?: number
  walls: any[]
  floors?: any[]
  stairs: any[]
  supports?: any[]
  storeys?: any[]
  decks?: any[]
  railings?: any[]
  paths?: any[]
  holes?: string[]
}

export type IslandSaveT = {
  version: 1
  records: any[]
  homes?: IslandHomesT
}

export type IslandVisibilityT = 'private' | 'public'

export type IslandDetailsT = {
  name?: string
  visibility?: IslandVisibilityT
  thumbnail?: string | null
}

// Matches the Worker's own limit.
export const maxIslandNameLength = 40
export const maxIslandCount = 12

export type IslandSummaryT = {
  id: string
  name: string
  // Missing from Workers that predate visibility; read it as private.
  visibility?: IslandVisibilityT
  thumbnail?: string | null
  revision: number
  hasSave: boolean
  createdAt: string
  updatedAt: string
}

export type IslandT = IslandSummaryT & {
  save: IslandSaveT | null
}

export type ApiErrorT = Error & {
  status: number
}

const buildApiError = (message: string, status: number): ApiErrorT => {
  const error = new Error(message) as ApiErrorT
  error.status = status
  return error
}

export const readToken = (): string | null => localStorage.getItem(tokenKey)
export const clearToken = () => localStorage.removeItem(tokenKey)

// The Worker sends players back with #session=<token> in the URL.
export const takeTokenFromUrl = (): boolean => {
  const fragment = new URLSearchParams(location.hash.slice(1))
  const token = fragment.get('session')
  if (!token) return false
  localStorage.setItem(tokenKey, token)
  history.replaceState(null, '', location.pathname + location.search)
  return true
}

export const startGoogleSignIn = () => {
  const returnTo = location.origin + location.pathname
  location.assign(`${apiUrl}/auth/google?return_to=${encodeURIComponent(returnTo)}`)
}

type RequestOptionsT = {
  method?: string
  body?: unknown
  keepalive?: boolean
}

const requestJson = async (path: string, options: RequestOptionsT = {}) => {
  const headers: Record<string, string> = { Authorization: `Bearer ${readToken()}` }
  const hasBody = options.body !== undefined
  if (hasBody) headers['Content-Type'] = 'application/json'
  const response = await fetch(apiUrl + path, {
    method: options.method ?? 'GET',
    headers,
    body: hasBody ? JSON.stringify(options.body) : undefined,
    keepalive: options.keepalive ?? false
  })
  const wasSignedOut = response.status === 401
  if (wasSignedOut) clearToken()
  if (!response.ok) throw buildApiError(`Request failed (${response.status})`, response.status)
  return response.json()
}

export const fetchUser = async (): Promise<UserT> => requestJson('/me')

export const fetchIslands = async (): Promise<IslandSummaryT[]> => {
  const data = await requestJson('/islands')
  return data.islands
}

export const fetchIsland = async (islandId: string): Promise<IslandT> => {
  const data = await requestJson(`/islands/${islandId}`)
  return data.island
}

export const createIsland = async (name: string, save?: IslandSaveT): Promise<IslandSummaryT> => {
  const data = await requestJson('/islands', { method: 'POST', body: { name, save } })
  return data.island
}

export const patchIsland = async (islandId: string, details: IslandDetailsT) => {
  await requestJson(`/islands/${islandId}`, { method: 'PATCH', body: details })
}

export const deleteIsland = async (islandId: string) => {
  await requestJson(`/islands/${islandId}`, { method: 'DELETE' })
}

export type SaveResultT = {
  revision: number
}

export const putIslandSave = async (
  islandId: string,
  save: IslandSaveT,
  baseRevision: number,
  keepalive: boolean,
  thumbnail?: string
): Promise<SaveResultT> => {
  const body = thumbnail ? { save, revision: baseRevision, thumbnail } : { save, revision: baseRevision }
  return requestJson(`/islands/${islandId}`, { method: 'PUT', body, keepalive })
}
