import {jsonResponse} from './http.js'

const maxRecordsBytes = 1_800_000
const maxIslandsPerUser = 12
const maxNameLength = 40

const cleanName = value => {
  const text = String(value ?? '').trim().slice(0,maxNameLength)
  return text || 'Untitled island'
}

const describeIsland = row => ({
  id: row.id,
  name: row.name,
  itemCount: row.item_count,
  createdAt: row.created_at,
  updatedAt: row.updated_at
})

export const listIslands = async (env,user,headers) => {
  const query = 'SELECT id,name,item_count,created_at,updated_at FROM islands WHERE user_id = ? ORDER BY updated_at DESC'
  const result = await env.DB.prepare(query).bind(user.id).all()
  const islands = result.results.map(describeIsland)
  return jsonResponse({islands},200,headers)
}

export const createIsland = async (request,env,user,headers) => {
  const input = await request.json().catch(() => ({}))
  const countQuery = 'SELECT COUNT(*) AS total FROM islands WHERE user_id = ?'
  const count = await env.DB.prepare(countQuery).bind(user.id).first()
  const isFull = count.total >= maxIslandsPerUser
  if (isFull) return jsonResponse({error:'Island limit reached'},409,headers)
  const id = crypto.randomUUID()
  const now = Date.now()
  const name = cleanName(input.name)
  const insert = 'INSERT INTO islands (id,user_id,name,records,item_count,created_at,updated_at) VALUES (?,?,?,NULL,0,?,?)'
  await env.DB.prepare(insert).bind(id,user.id,name,now,now).run()
  const island = {id,name,itemCount:0,createdAt:now,updatedAt:now}
  return jsonResponse({island},201,headers)
}

export const readIsland = async (env,user,islandId,headers) => {
  const query = 'SELECT * FROM islands WHERE id = ? AND user_id = ?'
  const row = await env.DB.prepare(query).bind(islandId,user.id).first()
  if (!row) return jsonResponse({error:'Island not found'},404,headers)
  const records = row.records ? JSON.parse(row.records) : null
  const island = {...describeIsland(row),records}
  return jsonResponse({island},200,headers)
}

export const saveIsland = async (request,env,user,islandId,headers) => {
  const text = await request.text()
  const isTooLarge = text.length > maxRecordsBytes
  if (isTooLarge) return jsonResponse({error:'Island is too large to save'},413,headers)
  const input = JSON.parse(text)
  const hasRecords = Array.isArray(input.records)
  if (!hasRecords) return jsonResponse({error:'records must be a list'},400,headers)
  const now = Date.now()
  const records = JSON.stringify(input.records)
  const update = 'UPDATE islands SET records = ?, item_count = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  const result = await env.DB.prepare(update).bind(records,input.records.length,now,islandId,user.id).run()
  const wasFound = result.meta.changes > 0
  if (!wasFound) return jsonResponse({error:'Island not found'},404,headers)
  return jsonResponse({updatedAt:now},200,headers)
}

export const deleteIsland = async (env,user,islandId,headers) => {
  const remove = 'DELETE FROM islands WHERE id = ? AND user_id = ?'
  await env.DB.prepare(remove).bind(islandId,user.id).run()
  return jsonResponse({ok:true},200,headers)
}
