import {signToken,verifyToken} from './token.js'

const authorizeUrl = 'https://accounts.google.com/o/oauth2/v2/auth'
const tokenUrl = 'https://oauth2.googleapis.com/token'
const googleIssuers = ['https://accounts.google.com','accounts.google.com']
const stateLifetimeSeconds = 600

export const buildRedirectUri = request => `${new URL(request.url).origin}/auth/callback`

// The return URL rides inside the signed state, so no cookie is needed.
export const buildAuthorizeUrl = async (request,env,returnUrl) => {
  const nonce = crypto.randomUUID()
  const state = await signToken({returnUrl,nonce},env.SESSION_SECRET,stateLifetimeSeconds)
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: buildRedirectUri(request),
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state
  })
  return `${authorizeUrl}?${params}`
}

export const readState = (state,env) => verifyToken(state,env.SESSION_SECRET)

const decodeIdToken = idToken => {
  const payloadPart = idToken.split('.')[1]
  const padded = payloadPart.replaceAll('-','+').replaceAll('_','/')
  return JSON.parse(atob(padded))
}

// The id token comes straight from Google over TLS in exchange for
// our client secret, so its claims can be trusted after these checks.
export const exchangeCode = async (request,env,code) => {
  const body = new URLSearchParams({
    code,
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: buildRedirectUri(request),
    grant_type: 'authorization_code'
  })
  const response = await fetch(tokenUrl,{method:'POST',body})
  if (!response.ok) return null
  const data = await response.json()
  const claims = decodeIdToken(data.id_token)
  const hasRightAudience = claims.aud === env.GOOGLE_CLIENT_ID
  const hasRightIssuer = googleIssuers.includes(claims.iss)
  const isEmailVerified = claims.email_verified === true
  const isTrusted = hasRightAudience && hasRightIssuer && isEmailVerified
  if (!isTrusted) return null
  return {
    id: claims.sub,
    email: claims.email,
    name: claims.name ?? claims.email,
    picture: claims.picture ?? null
  }
}
