const DB_NAME = 'listening-record-archive'
const DB_VERSION = 1
const META_STORE = 'uploads'
const FILE_STORE = 'archives'

export const MAX_STORED_UPLOADS = 3

export interface StoredUploadMeta {
  id: string
  fileName: string
  fileSize: number
  importedAt: string
  fileCount: number
  totalPlays: number
  totalMs: number
  trackCount: number
  firstEvent?: string
  lastEvent?: string
}

interface StoredArchive {
  id: string
  files: Record<string, string>
}

let databasePromise: Promise<IDBDatabase> | null = null

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('This browser does not support saved uploads.'))
  if (!databasePromise) {
    databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const database = request.result
        if (!database.objectStoreNames.contains(META_STORE)) database.createObjectStore(META_STORE, { keyPath: 'id' })
        if (!database.objectStoreNames.contains(FILE_STORE)) database.createObjectStore(FILE_STORE, { keyPath: 'id' })
      }
      request.onsuccess = () => {
        const database = request.result
        database.onversionchange = () => {
          database.close()
          databasePromise = null
        }
        resolve(database)
      }
      request.onerror = () => {
        databasePromise = null
        reject(request.error ?? new Error('Saved uploads could not be opened in this browser.'))
      }
    })
  }
  return databasePromise
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Saved upload data could not be read.'))
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('Saved upload data could not be changed.'))
    transaction.onerror = () => reject(transaction.error ?? new Error('Saved upload data could not be changed.'))
  })
}

export async function listStoredUploads(): Promise<StoredUploadMeta[]> {
  const database = await openDatabase()
  const transaction = database.transaction(META_STORE, 'readonly')
  const done = transactionDone(transaction)
  const result = await requestResult(transaction.objectStore(META_STORE).getAll() as IDBRequest<StoredUploadMeta[]>)
  await done
  return result.sort((a, b) => Date.parse(b.importedAt) - Date.parse(a.importedAt))
}

export async function loadStoredUploadFiles(id: string): Promise<Record<string, string> | null> {
  const database = await openDatabase()
  const transaction = database.transaction(FILE_STORE, 'readonly')
  const done = transactionDone(transaction)
  const result = await requestResult(transaction.objectStore(FILE_STORE).get(id) as IDBRequest<StoredArchive | undefined>)
  await done
  return result?.files ?? null
}

export async function saveStoredUpload(meta: StoredUploadMeta, files: Record<string, string>): Promise<StoredUploadMeta[]> {
  const database = await openDatabase()
  const transaction = database.transaction([META_STORE, FILE_STORE], 'readwrite')
  transaction.objectStore(META_STORE).put(meta)
  transaction.objectStore(FILE_STORE).put({ id: meta.id, files } satisfies StoredArchive)
  await transactionDone(transaction)

  const uploads = await listStoredUploads()
  const stale = uploads.slice(MAX_STORED_UPLOADS)
  if (stale.length) {
    const pruneTransaction = database.transaction([META_STORE, FILE_STORE], 'readwrite')
    stale.forEach((upload) => {
      pruneTransaction.objectStore(META_STORE).delete(upload.id)
      pruneTransaction.objectStore(FILE_STORE).delete(upload.id)
    })
    await transactionDone(pruneTransaction)
  }
  return uploads.slice(0, MAX_STORED_UPLOADS)
}

export async function deleteStoredUpload(id: string): Promise<void> {
  const database = await openDatabase()
  const transaction = database.transaction([META_STORE, FILE_STORE], 'readwrite')
  transaction.objectStore(META_STORE).delete(id)
  transaction.objectStore(FILE_STORE).delete(id)
  await transactionDone(transaction)
}

export async function requestPersistentStorage(): Promise<void> {
  try {
    await navigator.storage?.persist?.()
  } catch {
    return
  }
}
