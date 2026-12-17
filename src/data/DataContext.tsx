import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { SpotifyData } from '../types'
import { createSpotifyData } from './account'
import {
  deleteStoredUpload,
  listStoredUploads,
  loadStoredUploadFiles,
  requestPersistentStorage,
  saveStoredUpload,
  type StoredUploadMeta,
} from './storage'

interface DataActions {
  importArchive: (file: File) => Promise<void>
  openStoredUpload: (id: string) => Promise<void>
  forgetStoredUpload: (id: string) => Promise<void>
  importing: boolean
  restoring: boolean
  openingUploadId: string | null
  importError: string | null
  storageError: string | null
  recentUploads: StoredUploadMeta[]
  currentUploadId: string | null
}

const DataContext = createContext<SpotifyData | null>(null)
const DataActionsContext = createContext<DataActions | null>(null)

interface ArchiveFile {
  path: string
  file: { name: string; extract: () => Promise<File> }
}

class ImportError extends Error {}

const GENERIC_IMPORT_ERROR = 'Couldn\'t open that file. Choose the ZIP or RAR from Spotify.'
const SAVE_ERROR = 'Opened, but not saved for next time. Remove an older upload and try again.'

function uploadId(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`
}

function createUploadMeta(file: File, files: Record<string, string>, data: SpotifyData): StoredUploadMeta {
  const firstEvent = data.analytics.firstEvent?.endTime
  const lastEvent = data.analytics.lastEvent?.endTime
  return {
    id: uploadId(file),
    fileName: file.name,
    fileSize: file.size,
    importedAt: new Date().toISOString(),
    fileCount: Object.keys(files).length,
    totalPlays: data.analytics.totalPlays,
    totalMs: data.analytics.totalMs,
    trackCount: data.analytics.tracks.length,
    firstEvent: firstEvent?.toISOString(),
    lastEvent: lastEvent?.toISOString(),
  }
}

async function extractArchiveFiles(file: File): Promise<Record<string, string>> {
  if (!/\.(zip|rar)$/i.test(file.name)) throw new ImportError('Choose a Spotify data export saved as a ZIP or RAR file.')
  const { Archive } = await import('libarchive.js')
  Archive.init()
  const archive = await Archive.open(file)
  try {
    if (await archive.hasEncryptedData()) throw new ImportError('This file is password protected. Remove the password and try again.')
    const entries = await archive.getFilesArray() as ArchiveFile[]
    const jsonEntries = entries.filter(({ path, file: entry }) =>
      entry && /\.json$/i.test(`${path}${entry.name ?? ''}`),
    )
    if (!jsonEntries.length) throw new ImportError('No readable Spotify data files were found in this archive.')

    const files: Record<string, string> = Object.create(null) as Record<string, string>
    for (const entry of jsonEntries) {
      const extracted = await entry.file.extract()
      const path = `${entry.path}${extracted.name}`.replace(/^\/+/, '')
      files[path] = await extracted.text()
    }
    return files
  } finally {
    await archive.close()
  }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<SpotifyData | null>(null)
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [recentUploads, setRecentUploads] = useState<StoredUploadMeta[]>([])
  const [currentUploadId, setCurrentUploadId] = useState<string | null>(null)
  const [openingUploadId, setOpeningUploadId] = useState<string | null>(null)
  const [restoring, setRestoring] = useState(true)
  const [storageError, setStorageError] = useState<string | null>(null)
  const userActionRef = useRef(false)

  const persistUpload = useCallback(async (meta: StoredUploadMeta, files: Record<string, string>): Promise<void> => {
    try {
      const uploads = await saveStoredUpload(meta, files)
      setRecentUploads(uploads)
      setCurrentUploadId(meta.id)
      setStorageError(null)
      void requestPersistentStorage()
    } catch {
      setStorageError(SAVE_ERROR)
    }
  }, [])

  const importArchive = useCallback(async (file: File): Promise<void> => {
    userActionRef.current = true
    setImporting(true)
    setImportError(null)
    try {
      const files = await extractArchiveFiles(file)
      const nextData = createSpotifyData(files)
      if (!nextData.analytics.events.length) {
        throw new ImportError('No listening history was found. Choose the ZIP or RAR file you received from Spotify.')
      }
      setData(nextData)
      setCurrentUploadId(null)
      setImporting(false)
      await persistUpload(createUploadMeta(file, files, nextData), files)
    } catch (error) {
      setImportError(error instanceof ImportError ? error.message : GENERIC_IMPORT_ERROR)
    } finally {
      setImporting(false)
    }
  }, [persistUpload])

  const openStoredUpload = useCallback(async (id: string): Promise<void> => {
    userActionRef.current = true
    setOpeningUploadId(id)
    setImportError(null)
    try {
      const files = await loadStoredUploadFiles(id)
      if (!files) throw new ImportError('That saved export is no longer in this browser. Import the archive again to restore it.')
      const nextData = createSpotifyData(files)
      if (!nextData.analytics.events.length) {
        throw new ImportError('That saved export has no listening history. Remove it and import a different archive.')
      }
      setData(nextData)
      setCurrentUploadId(id)
      setStorageError(null)
    } catch (error) {
      setStorageError(error instanceof ImportError ? error.message : 'That saved export could not be reopened. Try importing the archive again.')
    } finally {
      setOpeningUploadId(null)
    }
  }, [])

  const forgetStoredUpload = useCallback(async (id: string): Promise<void> => {
    try {
      await deleteStoredUpload(id)
      setRecentUploads((uploads) => uploads.filter((upload) => upload.id !== id))
      setCurrentUploadId((current) => current === id ? null : current)
      setStorageError(null)
    } catch {
      setStorageError('That saved upload could not be removed from this browser.')
    }
  }, [])

  useEffect(() => {
    let active = true
    let hasSavedUpload = false
    void (async () => {
      try {
        const uploads = await listStoredUploads()
        if (!active || userActionRef.current) return
        setRecentUploads(uploads)
        if (!uploads.length) return

        hasSavedUpload = true
        const latest = uploads[0]
        setOpeningUploadId(latest.id)
        const files = await loadStoredUploadFiles(latest.id)
        if (!active || userActionRef.current) return
        if (!files) throw new Error('Saved files are missing')
        const nextData = createSpotifyData(files)
        if (!nextData.analytics.events.length) throw new Error('Saved files contain no listening history')
        setData(nextData)
        setCurrentUploadId(latest.id)
      } catch (error) {
        if (active && !userActionRef.current) {
          setStorageError(hasSavedUpload
            ? 'Your last saved export could not be reopened. Open it again below, or remove it and import the archive again.'
            : error instanceof Error ? error.message : 'Saved uploads are unavailable in this browser.')
        }
      } finally {
        if (active) {
          setRestoring(false)
          setOpeningUploadId(null)
        }
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const actions = useMemo(() => ({
    importArchive,
    openStoredUpload,
    forgetStoredUpload,
    importing,
    restoring,
    openingUploadId,
    importError,
    storageError,
    recentUploads,
    currentUploadId,
  }), [importArchive, openStoredUpload, forgetStoredUpload, importing, restoring, openingUploadId, importError, storageError, recentUploads, currentUploadId])

  return <DataActionsContext.Provider value={actions}><DataContext.Provider value={data}>{children}</DataContext.Provider></DataActionsContext.Provider>
}

export function useSpotifyData(): SpotifyData {
  const data = useContext(DataContext)
  if (!data) throw new Error('useSpotifyData must be used inside DataProvider with data loaded')
  return data
}

export function useSpotifyDataMaybe(): SpotifyData | null {
  return useContext(DataContext)
}

export function useSpotifyDataActions() {
  const actions = useContext(DataActionsContext)
  if (!actions) throw new Error('useSpotifyDataActions must be used inside DataProvider')
  return actions
}
