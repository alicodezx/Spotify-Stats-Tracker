export type DataKind =
  | 'streaming'
  | 'playlists'
  | 'library'
  | 'search'
  | 'account'
  | 'inferences'
  | 'marquee'
  | 'sound-capsule'
  | 'other'

export type JsonRecord = Record<string, unknown>

export interface RawDataset {
  path: string
  fileName: string
  kind: DataKind
  data: unknown
  recordCount: number
  fields: FieldProfile[]
  dateRange?: { start: string; end: string }
  sensitiveFields: string[]
  parseError?: string
}

export interface FieldProfile {
  path: string
  types: string[]
  present: number
  examples: string[]
  sensitive: boolean
}

export interface ListeningEvent {
  id: string
  endTime: Date
  endTimeRaw: string
  artistName: string
  trackName: string
  albumName?: string
  albumSource?: 'history' | 'playlist-join' | 'library-join'
  msPlayed: number
  trackUri?: string
  episodeName?: string
  showName?: string
  sourceFile: string
  raw: JsonRecord
  isTrack: boolean
}

export interface TrackAggregate {
  id: string
  name: string
  artist: string
  album?: string
  trackUri?: string
  plays: number
  totalMs: number
  averageMs: number
  firstPlayed: Date
  lastPlayed: Date
}

export interface ArtistAggregate {
  id: string
  name: string
  plays: number
  totalMs: number
  uniqueTracks: number
  firstPlayed: Date
  lastPlayed: Date
  topTrack?: TrackAggregate
  share: number
  yearly: Map<number, { plays: number; ms: number }>
}

export interface AlbumAggregate {
  id: string
  name: string
  artist: string
  plays: number
  totalMs: number
  uniqueTracks: number
  firstPlayed: Date
  lastPlayed: Date
  topTrack?: TrackAggregate
}

export interface PlaylistTrack {
  trackName: string
  artistName: string
  albumName: string
  uri?: string
  addedDate?: string
  localTrack?: boolean
  episode?: boolean
  raw: JsonRecord
}

export interface Playlist {
  id: string
  name: string
  description?: string
  lastModifiedDate?: string
  tracks: PlaylistTrack[]
  raw: JsonRecord
}

export interface LibraryItem {
  category: string
  title: string
  subtitle?: string
  uri?: string
  album?: string
  raw: JsonRecord
}

export interface SearchRecord {
  id: string
  query: string
  date?: Date
  platform?: string
  country?: string
  raw: JsonRecord
}

export interface DailyAggregate {
  key: string
  date: Date
  plays: number
  ms: number
  uniqueTracks: number
  uniqueArtists: number
}

export interface MonthlyAggregate {
  key: string
  year: number
  month: number
  label: string
  plays: number
  ms: number
  uniqueTracks: number
  uniqueArtists: number
}

export interface YearlyAggregate {
  year: number
  plays: number
  ms: number
  uniqueTracks: number
  uniqueArtists: number
}

export interface SessionAggregate {
  id: string
  start: Date
  end: Date
  durationMs: number
  eventCount: number
  listenMs: number
  artists: string[]
}

export interface Insight {
  id: string
  eyebrow: string
  title: string
  body: string
  evidence: string
  tone: 'accent' | 'quiet' | 'dark'
}

export interface Analytics {
  events: ListeningEvent[]
  tracks: TrackAggregate[]
  artists: ArtistAggregate[]
  albums: AlbumAggregate[]
  daily: DailyAggregate[]
  monthly: MonthlyAggregate[]
  yearly: YearlyAggregate[]
  sessions: SessionAggregate[]
  hourDistribution: Array<{ hour: number; plays: number; ms: number }>
  weekdayDistribution: Array<{ day: string; dayIndex: number; plays: number; ms: number }>
  totalMs: number
  totalPlays: number
  firstEvent?: ListeningEvent
  lastEvent?: ListeningEvent
  activeDays: number
  calendarDays: number
  longestDay?: DailyAggregate
  longestSession?: SessionAggregate
  longestStreak: number
  averageGapMs?: number
  insights: Insight[]
}

export interface SpotifyData {
  datasets: RawDataset[]
  analytics: Analytics
  playlists: Playlist[]
  library: LibraryItem[]
  searches: SearchRecord[]
  accountDetails: Array<{ group: string; label: string; value: string; sensitive: boolean }>
  marquee: Array<{ artistName: string; segment: string }>
  inferences: string[]
  soundCapsule: JsonRecord | null
  warnings: string[]
  loadedAt: Date
}

export interface DateRange {
  start?: Date
  end?: Date
  label: string
}

export interface FilterState {
  range: DateRange
  year: number | 'all'
}
