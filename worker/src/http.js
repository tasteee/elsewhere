export const getAllowedOrigins = env => {
  const list = String(env.ALLOWED_ORIGINS ?? '').split(',')
  return list.map(origin => origin.trim()).filter(Boolean)
}

export const buildCorsHeaders = (request,env) => {
  const origin = request.headers.get('Origin')
  const allowed = getAllowedOrigins(env)
  const isAllowed = allowed.includes(origin)
  if (!isAllowed) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  }
}

export const jsonResponse = (data,status,headers) => {
  const body = JSON.stringify(data)
  const allHeaders = {'Content-Type':'application/json',...headers}
  return new Response(body,{status,headers:allHeaders})
}
