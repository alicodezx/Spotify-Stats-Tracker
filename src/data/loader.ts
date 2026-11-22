import type {
  DataKind,
  FieldProfile,
  JsonRecord,
  LibraryItem,
  ListeningEvent,
  Playlist,
  PlaylistTrack,
  RawDataset,
  SearchRecord,
} from '../types'
import { safeString, sentenceCase, truncate } from './format'
import { isSensitiveField } from './privacy'

const DATE_PATTERN = /(time|date|created|modified|timestamp|day|month|year)$/i

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function getValue(record: JsonRecord, keys: string[]): unknown {
  const wanted = new Set(keys.map(normalizeKey))
  const entry = Object.entries(record).find(([key]) => wanted.has(normalizeKey(key)))
  return entry?.[1]
}

function getString(record: JsonRecord, keys: string[]): string | undefined {
  return safeString(getValue(record, keys))
}

function getNumber(record: JsonRecord, keys: string[]): number | undefined {
  const value = getValue(record, keys)
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

function getBoolean(record: JsonRecord, keys: string[]): boolean | undefined {
  const value = getValue(record, keys)
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    if (value.toLowerCase() === 'true') return true
    if (value.toLowerCase() === 'false') return false
  }
  return undefined
}

export function parseDate(value: unknown): Date | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  if (typeof value === 'number') {
    const millis = value < 10_000_000_000 ? value * 1000 : value
    const date = new Date(millis)
    return Number.isNaN(date.getTime()) ? undefined : date
  }
  if (typeof value !== 'string' || value.trim() === '') return undefined
  const trimmed = value.trim()
  let normalized = trimmed
  if (/^\d{16}$/.test(trimmed)) normalized = String(Math.floor(Number(trimmed) / 1000))
  if (/^\d{13}$/.test(normalized)) {
    const date = new Date(Number(normalized))
    return Number.isNaN(date.getTime()) ? undefined : date
  }
  if (/^\d{4}-\d{2}-\d{2}T.*\[UTC\]$/.test(trimmed)) normalized = trimmed.replace('[UTC]', '')
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(trimmed)) normalized = `${trimmed.replace(' ', 'T')}:00Z`
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) normalized = `${trimmed.replace(' ', 'T')}Z`
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? undefined : date
}

function classifyFile(fileName: string, data: unknown): DataKind {
  const name = fileName.toLowerCase()
  const normalizedName = normalizeKey(name)
  if (normalizedName.includes('streaminghistory') || normalizedName.includes('endsong')) return 'streaming'
  if (name.includes('playlist')) return 'playlists'
  if (name.includes('library') || name.includes('follow')) return 'library'
  if (name.includes('search')) return 'search'
  if (name.includes('inference')) return 'inferences'
  if (name.includes('marquee')) return 'marquee'
  if (name.includes('soundcapsule')) return 'sound-capsule'
  if (/(identity|identifier|attribute|payment|account|subscription)/.test(name)) return 'account'

  const sample = Array.isArray(data) ? data.find(isRecord) : isRecord(data) ? data : undefined
  if (sample) {
    const keys = Object.keys(sample).join(' ').toLowerCase()
    if (/msplayed|ms played|trackname|track name/.test(keys) && /(endtime|timestamp)/.test(keys)) return 'streaming'
    if (/query/.test(keys) && /(search|platform|country)/.test(keys)) return 'search'
  }
  return 'other'
}

function flattenRecords(data: unknown): JsonRecord[] {
  if (Array.isArray(data)) return data.filter(isRecord)
  if (!isRecord(data)) return []

  const arrays = Object.values(data).filter(Array.isArray) as unknown[][]
  if (arrays.length === 1) return arrays[0].filter(isRecord)
  return [data]
}

function profileFields(data: unknown): FieldProfile[] {
  const profiles = new Map<string, { types: Set<string>; present: number; examples: Set<string>; sensitive: boolean }>()
  const records = flattenRecords(data).slice(0, 1_000)

  function visit(value: unknown, path: string): void {
    const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value
    if (path) {
      const profile = profiles.get(path) ?? { types: new Set<string>(), present: 0, examples: new Set<string>(), sensitive: false }
      profile.types.add(type)
      profile.present += 1
      if (isSensitiveField(path, value)) profile.sensitive = true
      if (profile.examples.size < 3 && value !== null && typeof value !== 'object') {
        profile.examples.add(truncate(String(value), 70))
      }
      profiles.set(path, profile)
    }

    if (Array.isArray(value)) {
      value.slice(0, 20).forEach((item) => visit(item, `${path}[]`))
      return
    }
    if (isRecord(value)) {
      Object.entries(value).forEach(([key, nested]) => visit(nested, path ? `${path}.${key}` : key))
    }
  }

  records.forEach((record) => visit(record, ''))
  return Array.from(profiles, ([path, profile]) => ({
    path,
    types: Array.from(profile.types),
    present: profile.present,
    examples: Array.from(profile.examples),
    sensitive: profile.sensitive,
  })).sort((a, b) => a.path.localeCompare(b.path))
}

function deriveDateRange(data: unknown): RawDataset['dateRange'] {
  const dates: Date[] = []
  const records = flattenRecords(data).slice(0, 20_000)

  function visit(value: unknown): void {
    if (Array.isArray(value)) {
      value.slice(0, 20_000).forEach((item) => visit(item))
      return
    }
    if (!isRecord(value)) return
    Object.entries(value).forEach(([key, nested]) => {
      if (DATE_PATTERN.test(key)) {
        const date = parseDate(nested)
        if (date && date.getUTCFullYear() >= 1970 && date.getUTCFullYear() <= 2100) dates.push(date)
      }
      if (isRecord(nested) || Array.isArray(nested)) visit(nested)
    })
  }

  records.forEach((record) => visit(record))
  if (!dates.length) return undefined
  dates.sort((a, b) => a.getTime() - b.getTime())
  return { start: dates[0].toISOString(), end: dates[dates.length - 1].toISOString() }
}

function listSensitiveFields(fields: FieldProfile[]): string[] {
  return fields.filter((field) => field.sensitive).map((field) => field.path)
}

function extractListeningEvents(dataset: RawDataset): ListeningEvent[] {
  const records = flattenRecords(dataset.data)
  return records.flatMap((record, index): ListeningEvent[] => {
    const endTimeRaw = getString(record, ['endTime', 'ts', 'timestamp', 'played_at', 'date'])
    const endTime = parseDate(endTimeRaw)
    const artistName = getString(record, ['artistName', 'master_metadata_album_artist_name', 'artist', 'creator'])
    const trackName = getString(record, ['trackName', 'master_metadata_track_name', 'track', 'title'])
    const episodeName = getString(record, ['episodeName', 'episode_name'])
    const showName = getString(record, ['showName', 'episode_show_name', 'podcastName'])
    const msPlayed = getNumber(record, ['msPlayed', 'ms_played', 'millisecondsPlayed', 'durationMs'])
    const trackUri = getString(record, ['spotifyTrackUri', 'spotify_track_uri', 'trackUri', 'uri'])
    const albumName = getString(record, ['albumName', 'master_metadata_album_album_name', 'album'])

    if (!endTime || msPlayed === undefined || (!trackName && !episodeName)) return []
    if (msPlayed < 0 || msPlayed > 86_400_000) return []
    const safeMs = msPlayed
    return [{
      id: `${dataset.fileName}:${index}:${endTime.getTime()}`,
      endTime,
      endTimeRaw: endTimeRaw ?? endTime.toISOString(),
      artistName: artistName ?? showName ?? 'Unknown artist',
      trackName: trackName ?? episodeName ?? 'Untitled item',
      albumName,
      albumSource: albumName ? 'history' : undefined,
      msPlayed: safeMs,
      trackUri,
      episodeName,
      showName,
      sourceFile: dataset.fileName,
      raw: record,
      isTrack: Boolean(trackName),
    }]
  })
}

function findArrayByKey(data: unknown, pattern: RegExp): unknown[] {
  if (!isRecord(data)) return []
  const match = Object.entries(data).find(([key, value]) => pattern.test(key) && Array.isArray(value))
  return (match?.[1] as unknown[]) ?? []
}

function extractPlaylists(dataset: RawDataset): Playlist[] {
  const discovered = Array.isArray(dataset.data) ? dataset.data : findArrayByKey(dataset.data, /playlist/i)
  const candidates = discovered.length ? discovered : isRecord(dataset.data) ? [dataset.data] : []

  return candidates.filter(isRecord).flatMap((record, index): Playlist[] => {
    const name = getString(record, ['name', 'playlistName', 'title'])
    const rawItems = (getValue(record, ['items', 'tracks', 'contents']) as unknown[]) ?? []
    const tracks = (Array.isArray(rawItems) ? rawItems : []).filter(isRecord).flatMap((item): PlaylistTrack[] => {
      const nested = [getValue(item, ['track']), getValue(item, ['episode']), item].find(isRecord) as JsonRecord | undefined
      if (!nested) return []
      const trackName = getString(nested, ['trackName', 'track', 'name', 'title'])
      const artistName = getString(nested, ['artistName', 'artist', 'creator'])
      if (!trackName && !artistName) return []
      return [{
        trackName: trackName ?? 'Untitled item',
        artistName: artistName ?? 'Unknown artist',
        albumName: getString(nested, ['albumName', 'album']) ?? '',
        uri: getString(nested, ['trackUri', 'spotifyTrackUri', 'uri']),
        addedDate: getString(item, ['addedDate', 'added_at', 'date']),
        localTrack: getBoolean(nested, ['localTrack', 'isLocal']),
        episode: getBoolean(nested, ['episode', 'isEpisode']),
        raw: item,
      }]
    })
    if (!name && !tracks.length) return []
    return [{
      id: `${dataset.fileName}:${index}`,
      name: name ?? `Playlist ${index + 1}`,
      description: getString(record, ['description']),
      lastModifiedDate: getString(record, ['lastModifiedDate', 'modifiedDate', 'updatedAt']),
      tracks,
      raw: record,
    }]
  })
}

function extractLibrary(dataset: RawDataset): LibraryItem[] {
  const items: LibraryItem[] = []
  const source = dataset.data
  if (!isRecord(source)) return items

  Object.entries(source).forEach(([category, value]) => {
    if (!Array.isArray(value)) return
    value.filter(isRecord).forEach((record) => {
      const title = getString(record, ['track', 'trackName', 'album', 'albumName', 'artist', 'artistName', 'name', 'title'])
      if (!title) return
      const artist = getString(record, ['artist', 'artistName', 'creator'])
      const album = getString(record, ['album', 'albumName'])
      items.push({
        category: sentenceCase(category),
        title,
        subtitle: artist && artist !== title ? artist : album,
        album,
        uri: getString(record, ['uri', 'trackUri', 'spotifyTrackUri']),
        raw: record,
      })
    })
  })
  return items
}

function extractSearches(dataset: RawDataset): SearchRecord[] {
  return flattenRecords(dataset.data).flatMap((record, index): SearchRecord[] => {
    const query = getString(record, ['searchQuery', 'query', 'term'])
    if (!query) return []
    const dateValue = getValue(record, ['date', 'timestamp', 'searchTime', 'time'])
    return [{
      id: `${dataset.fileName}:${index}`,
      query,
      date: parseDate(dateValue),
      platform: getString(record, ['platform', 'device']),
      country: getString(record, ['country', 'userCountry']),
      raw: record,
    }]
  })
}

export interface LoadedRawData {
  datasets: RawDataset[]
  events: ListeningEvent[]
  playlists: Playlist[]
  library: LibraryItem[]
  searches: SearchRecord[]
  warnings: string[]
}

export function loadRawSpotifyData(files: Record<string, string>): LoadedRawData {
  const datasets: RawDataset[] = []
  const warnings: string[] = []

  Object.entries(files).forEach(([path, raw]) => {
    const fileName = path.split('/').at(-1) ?? path
    try {
      const data = JSON.parse(raw) as unknown
      const fields = profileFields(data)
      datasets.push({
        path: path.replace('../../', ''),
        fileName,
        kind: classifyFile(fileName, data),
        data,
        recordCount: flattenRecords(data).length,
        fields,
        dateRange: deriveDateRange(data),
        sensitiveFields: listSensitiveFields(fields),
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown JSON parsing error'
      warnings.push(`${fileName} could not be parsed: ${message}`)
      datasets.push({
        path: path.replace('../../', ''),
        fileName,
        kind: 'other',
        data: null,
        recordCount: 0,
        fields: [],
        sensitiveFields: [],
        parseError: message,
      })
    }
  })

  datasets.sort((a, b) => a.fileName.localeCompare(b.fileName))
  const events = datasets.filter((dataset) => dataset.kind === 'streaming').flatMap(extractListeningEvents)
  const playlists = datasets.filter((dataset) => dataset.kind === 'playlists').flatMap(extractPlaylists)
  const library = datasets.filter((dataset) => dataset.kind === 'library').flatMap(extractLibrary)
  const searches = datasets.filter((dataset) => dataset.kind === 'search').flatMap(extractSearches)

  const albumByName = new Map<string, { album: string; source: 'playlist-join' | 'library-join' } | null>()
  function registerAlbum(artist: string, track: string, album: string | undefined, source: 'playlist-join' | 'library-join'): void {
    if (!album) return
    const key = `${artist.trim().toLocaleLowerCase()}::${track.trim().toLocaleLowerCase()}`
    const existing = albumByName.get(key)
    if (existing === undefined) albumByName.set(key, { album, source })
    else if (existing && existing.album !== album) albumByName.set(key, null)
  }
  playlists.forEach((playlist) => playlist.tracks.forEach((track) => registerAlbum(track.artistName, track.trackName, track.albumName, 'playlist-join')))
  library.forEach((item) => {
    if (item.category.toLowerCase() === 'tracks' && item.subtitle) registerAlbum(item.subtitle, item.title, item.album, 'library-join')
  })
  events.forEach((event) => {
    if (event.albumName) {
      event.albumSource = 'history'
      return
    }
    const key = `${event.artistName.trim().toLocaleLowerCase()}::${event.trackName.trim().toLocaleLowerCase()}`
    const joined = albumByName.get(key)
    if (joined) {
      event.albumName = joined.album
      event.albumSource = joined.source
    }
  })

  if (!events.length) warnings.push('No compatible listening-history records were found in the export.')
  return { datasets, events, playlists, library, searches, warnings }
}
