import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { SpotifyData } from '../types'
import { createSpotifyData } from './account'

const DataContext = createContext<SpotifyData | null>(null)
const DataActionsContext = createContext<{ importArchive: (file: File) => Promise<void>; importing: boolean; importError: string | null } | null>(null)

interface ArchiveFile {
  path: string
  file: { name: string; extract: () => Promise<File> }
}

class ImportError extends Error {}

const GENERIC_IMPORT_ERROR = 'That file could not be opened as a Spotify export. Choose the ZIP or RAR file you downloaded from Spotify.'

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<SpotifyData | null>(null)
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)

  async function importArchive(file: File): Promise<void> {
    setImporting(true)
    setImportError(null)
    try {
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

        const nextData = createSpotifyData(files)
        if (!nextData.analytics.events.length) {
          throw new ImportError('No listening history was found. Choose the ZIP or RAR file you received from Spotify.')
        }
        setData(nextData)
      } finally {
        await archive.close()
      }
    } catch (error) {
      setImportError(error instanceof ImportError ? error.message : GENERIC_IMPORT_ERROR)
    } finally {
      setImporting(false)
    }
  }

  const actions = useMemo(() => ({ importArchive, importing, importError }), [importing, importError])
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
