const tokenKey = 'elsewhere.session'

export const getApiUrl = () => {
  const configured = window.elsewhereConfig?.apiUrl ?? ''
  return configured.replace(/\/+$/,'')
}

export const isCloudEnabled = () => getApiUrl() !== ''

export const readToken = () => localStorage.getItem(tokenKey)
export const clearToken = () => localStorage.removeItem(tokenKey)

// The Worker sends people back with #token=... or #error=signin.
export const consumeSignInResult = () => {
  const fragment = new URLSearchParams(location.hash.slice(1))
  const token = fragment.get('token')
  const error = fragment.get('error')
  const hasResult = token !== null || error !== null
  if (!hasResult) return {didFail:false}
  if (token) localStorage.setItem(tokenKey,token)
  history.replaceState(null,'',location.pathname + location.search)
  return {didFail:error !== null}
}

export const startSignIn = () => {
  const returnUrl = location.origin + location.pathname
  const target = `${getApiUrl()}/auth/google?return=${encodeURIComponent(returnUrl)}`
  location.assign(target)
}

const buildHttpError = (message,status) => {
  const error = new Error(message)
  error.status = status
  return error
}

export const request = async (path,options = {}) => {
  const headers = {Authorization:`Bearer ${readToken()}`}
  const hasBody = options.body !== undefined
  if (hasBody) headers['Content-Type'] = 'application/json'
  const response = await fetch(getApiUrl() + path,{
    method: options.method ?? 'GET',
    headers,
    body: hasBody ? JSON.stringify(options.body) : undefined,
    keepalive: options.keepalive ?? false
  })
  const wasRejected = response.status === 401
  if (wasRejected) clearToken()
  if (!response.ok) throw buildHttpError(`Request failed (${response.status})`,response.status)
  return response.json()
}

export const fetchMe = async () => (await request('/me')).user
export const listIslands = async () => (await request('/islands')).islands
export const createIsland = async name => (await request('/islands',{method:'POST',body:{name}})).island
export const loadIsland = async islandId => (await request(`/islands/${islandId}`)).island
export const deleteIsland = islandId => request(`/islands/${islandId}`,{method:'DELETE'})
