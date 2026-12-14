// Remembers finished soft-corner bakes between visits, so a reload
// does not bake the island again. Each entry is a list of byte
// arrays (one per mesh), stored under a signature of everything
// the bake depended on. A changed signature is simply a miss.

const databaseName = 'elsewhere-bakes'
const storeName = 'bakes'
const version = 1
const maxEntries = 400

let databasePromise = null

const openDatabase = () => {
  if (databasePromise) return databasePromise

  databasePromise = new Promise(resolve => {
    const hasStorage = typeof indexedDB !== 'undefined'
    if (!hasStorage) return resolve(null)
    const request = indexedDB.open(databaseName,version)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => resolve(null)
    request.onblocked = () => resolve(null)
  })

  return databasePromise
}

const wrapRequest = request => new Promise(resolve => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => resolve(undefined)
})

export const readBake = async signature => {
  const database = await openDatabase()
  if (!database) return null
  const store = database.transaction(storeName,'readonly').objectStore(storeName)
  const found = await wrapRequest(store.get(signature))
  return found ?? null
}

export const writeBake = async (signature,arrays) => {
  const database = await openDatabase()
  if (!database) return
  const stamp = Date.now()
  const store = database.transaction(storeName,'readwrite').objectStore(storeName)
  store.put({stamp,arrays},signature)
}

// Keeps the newest entries. Run once per visit, after the first bakes.
export const pruneBakes = async () => {
  const database = await openDatabase()
  if (!database) return
  const store = database.transaction(storeName,'readwrite').objectStore(storeName)
  const keys = await wrapRequest(store.getAllKeys())
  const overflow = keys.length-maxEntries
  if (overflow <= 0) return
  const entries = await Promise.all(keys.map(async key => ({key,found:await wrapRequest(store.get(key))})))
  const sorted = entries.sort((a,b) => (a.found?.stamp ?? 0)-(b.found?.stamp ?? 0))
  const doomed = sorted.slice(0,overflow)
  for (const entry of doomed) store.delete(entry.key)
}

// Occlusion is 0 to 1; bytes are plenty for shading.
export const packOcclusion = values => {
  const bytes = new Uint8Array(values.length)
  for (const index of values.keys()) bytes[index] = Math.round(values[index]*255)
  return bytes
}

export const unpackOcclusion = (bytes,output) => {
  for (const index of bytes.keys()) output[index] = bytes[index]/255
}
