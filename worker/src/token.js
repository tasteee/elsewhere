const encoder = new TextEncoder()
const decoder = new TextDecoder()

const toBase64Url = bytes => {
  const text = String.fromCharCode(...bytes)
  return btoa(text).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}

const fromBase64Url = text => {
  const padded = text.replaceAll('-','+').replaceAll('_','/')
  const binary = atob(padded)
  return Uint8Array.from(binary,character => character.charCodeAt(0))
}

const importKey = secret => {
  const keyData = encoder.encode(secret)
  const algorithm = {name:'HMAC',hash:'SHA-256'}
  return crypto.subtle.importKey('raw',keyData,algorithm,false,['sign','verify'])
}

// Signed, expiring tokens: base64url(payload).base64url(signature)
export const signToken = async (payload,secret,lifetimeSeconds) => {
  const expiresAt = Math.floor(Date.now()/1000) + lifetimeSeconds
  const body = JSON.stringify({...payload,exp:expiresAt})
  const encodedBody = toBase64Url(encoder.encode(body))
  const key = await importKey(secret)
  const signature = await crypto.subtle.sign('HMAC',key,encoder.encode(encodedBody))
  return `${encodedBody}.${toBase64Url(new Uint8Array(signature))}`
}

export const verifyToken = async (token,secret) => {
  const parts = String(token).split('.')
  const hasTwoParts = parts.length === 2
  if (!hasTwoParts) return null
  const encodedBody = parts[0]
  const encodedSignature = parts[1]
  try {
    const key = await importKey(secret)
    const signature = fromBase64Url(encodedSignature)
    const isValid = await crypto.subtle.verify('HMAC',key,signature,encoder.encode(encodedBody))
    if (!isValid) return null
    const payload = JSON.parse(decoder.decode(fromBase64Url(encodedBody)))
    const now = Math.floor(Date.now()/1000)
    const isExpired = payload.exp < now
    if (isExpired) return null
    return payload
  } catch {
    return null
  }
}
