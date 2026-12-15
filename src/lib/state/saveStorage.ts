// Local save storage with transparent IndexedDB fallback when saves outgrow
// localStorage's ~5MB cap, plus a fast synchronous content hash for deduping.

const databaseName = 'elsewhere-saves'
const storeName = 'saves'
const databaseVersion = 1

let databasePromise: Promise<IDBDatabase | null> | null = null

const openDatabase = (): Promise<IDBDatabase | null> => {
  if (databasePromise) return databasePromise
  databasePromise = new Promise(resolve => {
    if (typeof indexedDB === 'undefined') return resolve(null)
    try {
      const request = indexedDB.open(databaseName, databaseVersion)
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(storeName)) {
          request.result.createObjectStore(storeName)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
      request.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return databasePromise
}

const readIdb = async (key: string): Promise<string | null> => {
  const db = await openDatabase()
  if (!db) return null
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readonly')
      const req = tx.objectStore(storeName).get(key)
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

const writeIdb = async (key: string, value: string): Promise<boolean> => {
  const db = await openDatabase()
  if (!db) return false
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readwrite')
      tx.objectStore(storeName).put(value, key)
      tx.oncomplete = () => resolve(true)
      tx.onerror = () => resolve(false)
      tx.onabort = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

const deleteIdb = async (key: string): Promise<void> => {
  const db = await openDatabase()
  if (!db) return
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readwrite')
      tx.objectStore(storeName).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
      tx.onabort = () => resolve()
    } catch {
      resolve()
    }
  })
}

// Synchronous dual 32-bit FNV-1a hash (16 hex chars) over the serialized text.
export const hashText = (text: string): string => {
  let h1 = 0x811c9dc5
  let h2 = 0x811c9dc5 ^ 0x9e3779b9
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193)
    h2 = Math.imul(h2 ^ ((c + i) & 0xffff), 0x01000193)
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')
}

export const hashSaveRecords = (records: any[]): string => hashText(JSON.stringify(records))

// Writes to localStorage first; falls back to IndexedDB if localStorage throws
// (e.g. QuotaExceededError near the ~5MB cap).
export const writeStoredValue = async (key: string, serialized: string): Promise<boolean> => {
  try {
    localStorage.setItem(key, serialized)
    void deleteIdb(key)
    return true
  } catch {
    try {
      localStorage.removeItem(key)
    } catch {
      // Ignore cleanup errors when storage is locked down.
    }
    return writeIdb(key, serialized)
  }
}

export const readStoredValue = async (key: string): Promise<string | null> => {
  try {
    const local = localStorage.getItem(key)
    if (local !== null) return local
  } catch {
    // Fall through to IndexedDB.
  }
  return readIdb(key)
}

export const removeStoredValue = async (key: string): Promise<void> => {
  try {
    localStorage.removeItem(key)
  } catch {
    // Ignore localStorage errors.
  }
  await deleteIdb(key)
}
