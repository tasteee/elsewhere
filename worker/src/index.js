import {verifyToken,signToken} from './token.js'
import {buildCorsHeaders,getAllowedOrigins,jsonResponse} from './http.js'
import {buildAuthorizeUrl,exchangeCode,readState} from './google.js'
import {createIsland,deleteIsland,listIslands,readIsland,saveIsland} from './islands.js'

const sessionLifetimeSeconds = 60*60*24*30

const upsertUser = async (env,profile) => {
  const now = Date.now()
  const query = `INSERT INTO users (id,email,name,picture,created_at) VALUES (?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture`
  await env.DB.prepare(query).bind(profile.id,profile.email,profile.name,profile.picture,now).run()
}

const isAllowedReturn = (returnUrl,env) => {
  try {
    const origin = new URL(returnUrl).origin
    return getAllowedOrigins(env).includes(origin)
  } catch {
    return false
  }
}

const startSignIn = async (request,env) => {
  const url = new URL(request.url)
  const returnUrl = url.searchParams.get('return')
  const canReturn = isAllowedReturn(returnUrl,env)
  if (!canReturn) return new Response('Unknown return address',{status:400})
  const target = await buildAuthorizeUrl(request,env,returnUrl)
  return Response.redirect(target,302)
}

const buildReturnAddress = (returnUrl,fragment) => {
  const address = new URL(returnUrl)
  address.hash = fragment
  return address.toString()
}

const finishSignIn = async (request,env) => {
  const url = new URL(request.url)
  const state = await readState(url.searchParams.get('state'),env)
  if (!state) return new Response('Sign-in expired. Please try again.',{status:400})
  const canReturn = isAllowedReturn(state.returnUrl,env)
  if (!canReturn) return new Response('Unknown return address',{status:400})
  const wasDenied = url.searchParams.has('error')
  const code = url.searchParams.get('code')
  const failedAddress = buildReturnAddress(state.returnUrl,'error=signin')
  if (wasDenied || !code) return Response.redirect(failedAddress,302)
  const profile = await exchangeCode(request,env,code)
  if (!profile) return Response.redirect(failedAddress,302)
  await upsertUser(env,profile)
  const token = await signToken({sub:profile.id},env.SESSION_SECRET,sessionLifetimeSeconds)
  const successAddress = buildReturnAddress(state.returnUrl,`token=${token}`)
  return Response.redirect(successAddress,302)
}

const findSignedInUser = async (request,env) => {
  const header = request.headers.get('Authorization') ?? ''
  const hasBearer = header.startsWith('Bearer ')
  if (!hasBearer) return null
  const payload = await verifyToken(header.slice(7),env.SESSION_SECRET)
  if (!payload) return null
  const query = 'SELECT id,email,name,picture FROM users WHERE id = ?'
  return env.DB.prepare(query).bind(payload.sub).first()
}

const routeSignedIn = async (request,env,user,headers) => {
  const path = new URL(request.url).pathname
  const method = request.method
  if (path === '/me') return jsonResponse({user},200,headers)
  if (path === '/islands' && method === 'GET') return listIslands(env,user,headers)
  if (path === '/islands' && method === 'POST') return createIsland(request,env,user,headers)
  const islandMatch = path.match(/^\/islands\/([\w-]+)$/)
  if (!islandMatch) return jsonResponse({error:'Not found'},404,headers)
  const islandId = islandMatch[1]
  if (method === 'GET') return readIsland(env,user,islandId,headers)
  if (method === 'PUT') return saveIsland(request,env,user,islandId,headers)
  if (method === 'DELETE') return deleteIsland(env,user,islandId,headers)
  return jsonResponse({error:'Method not allowed'},405,headers)
}

const handleRequest = async (request,env) => {
  const path = new URL(request.url).pathname
  const headers = buildCorsHeaders(request,env)
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers})
  if (path === '/auth/google') return startSignIn(request,env)
  if (path === '/auth/callback') return finishSignIn(request,env)
  const user = await findSignedInUser(request,env)
  if (!user) return jsonResponse({error:'Not signed in'},401,headers)
  return routeSignedIn(request,env,user,headers)
}

export default {
  fetch: async (request,env) => {
    try {
      return await handleRequest(request,env)
    } catch (error) {
      console.error(error)
      return new Response('Something went wrong',{status:500})
    }
  }
}
