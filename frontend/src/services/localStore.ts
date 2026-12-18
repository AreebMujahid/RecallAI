const DB_NAME = 'recallai'
const VERSION = 1
const STORES = ['courses', 'documents', 'concepts', 'questions', 'quizzes', 'mastery', 'plans', 'attempts'] as const
export type StoreName = (typeof STORES)[number]

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function listStore<T>(store: StoreName): Promise<T[]> {
  const db = await openDb()
  return requestToPromise(db.transaction(store).objectStore(store).getAll())
}

export async function putStore(store: StoreName, value: { id: string; [key: string]: unknown }) {
  const db = await openDb()
  try {
    await requestToPromise(db.transaction(store, 'readwrite').objectStore(store).put(value))
  } catch (error) {
    if (String(error).includes('Quota') || (error as DOMException)?.name === 'QuotaExceededError') {
      throw new Error('This browser has run out of space for learning data. Export a backup, then remove a large file.')
    }
    throw error
  }
}

export async function deleteStore(store: StoreName, id: string) {
  const db = await openDb()
  await requestToPromise(db.transaction(store, 'readwrite').objectStore(store).delete(id))
}

export function newId(prefix: string) {
  return `${prefix}${crypto.randomUUID().replace(/-/g, '')}`
}

export async function storageUsage() {
  if (!navigator.storage?.estimate) return { used: 0, quota: 0 }
  const estimate = await navigator.storage.estimate()
  return { used: estimate.usage || 0, quota: estimate.quota || 0 }
}

export async function exportLearningData() {
  const data: Record<string, unknown[]> = {}
  for (const store of STORES) data[store] = await listStore(store)
  return data
}

export async function importLearningData(data: Record<string, { id: string }[]>) {
  const db = await openDb()
  const tx = db.transaction(STORES, 'readwrite')
  for (const store of STORES) {
    tx.objectStore(store).clear()
    for (const row of data[store] || []) tx.objectStore(store).put(row)
  }
  await new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(null)
    tx.onerror = () => reject(tx.error)
  })
}

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024
