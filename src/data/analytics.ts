import type {
  AlbumAggregate,
  Analytics,
  ArtistAggregate,
  DailyAggregate,
  Insight,
  ListeningEvent,
  MonthlyAggregate,
  SessionAggregate,
  TrackAggregate,
  YearlyAggregate,
} from '../types'
import { formatClockHour, formatDate, formatDuration, formatNumber, formatPercent } from './format'

const SESSION_GAP_MS = 30 * 60_000
const DAY_MS = 86_400_000

function normalized(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, ' ')
}

function trackIdentity(event: ListeningEvent): string {
  return event.trackUri || `${normalized(event.artistName)}::${normalized(event.trackName)}`
}

function albumIdentity(event: ListeningEvent): string | undefined {
  if (!event.albumName) return undefined
  return `${normalized(event.artistName)}::${normalized(event.albumName)}`
}

function utcDayKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function utcMonthKey(date: Date): string {
  return date.toISOString().slice(0, 7)
}

function calculateStreak(days: DailyAggregate[]): number {
  if (!days.length) return 0
  let longest = 1
  let current = 1
  for (let index = 1; index < days.length; index += 1) {
    const previous = Date.UTC(days[index - 1].date.getUTCFullYear(), days[index - 1].date.getUTCMonth(), days[index - 1].date.getUTCDate())
    const next = Date.UTC(days[index].date.getUTCFullYear(), days[index].date.getUTCMonth(), days[index].date.getUTCDate())
    if (next - previous === DAY_MS) current += 1
    else current = 1
    longest = Math.max(longest, current)
  }
  return longest
}

function calculateSessions(events: ListeningEvent[]): SessionAggregate[] {
  const sessions: SessionAggregate[] = []
  let active: ListeningEvent[] = []

  function finish(): void {
    if (!active.length) return
    const first = active[0]
    const last = active[active.length - 1]
    const artists = Array.from(new Set(active.map((event) => event.artistName)))
    sessions.push({
      id: `session:${first.endTime.getTime()}`,
      start: first.endTime,
      end: last.endTime,
      durationMs: Math.max(0, last.endTime.getTime() - first.endTime.getTime()),
      eventCount: active.length,
      listenMs: active.reduce((sum, event) => sum + event.msPlayed, 0),
      artists,
    })
    active = []
  }

  events.forEach((event) => {
    const previous = active.at(-1)
    if (previous && event.endTime.getTime() - previous.endTime.getTime() > SESSION_GAP_MS) finish()
    active.push(event)
  })
  finish()
  return sessions
}

function makeInsights(
  totalMs: number,
  tracks: TrackAggregate[],
  artists: ArtistAggregate[],
  daily: DailyAggregate[],
  yearly: YearlyAggregate[],
  hourDistribution: Analytics['hourDistribution'],
  longestStreak: number,
): Insight[] {
  const insights: Insight[] = []
  const topArtist = artists[0]
  const topTrack = tracks[0]
  const peakHour = [...hourDistribution].sort((a, b) => b.ms - a.ms)[0]
  const longestDay = [...daily].sort((a, b) => b.ms - a.ms)[0]

  if (topArtist && totalMs > 0) {
    insights.push({
      id: 'top-artist-share',
      eyebrow: 'Favorite artist',
      title: `${topArtist.name} accounts for ${formatPercent(topArtist.totalMs / totalMs)} of your recorded listening time.`,
      body: `You listened to ${formatNumber(topArtist.plays)} songs by this artist, across ${formatNumber(topArtist.uniqueTracks)} different tracks.`,
      evidence: `Based on ${formatDuration(topArtist.totalMs)} of recorded listening time.`,
      tone: 'accent',
    })
  }

  if (topTrack) {
    insights.push({
      id: 'return-track',
      eyebrow: 'Most played song',
      title: `You listened to ${topTrack.name} ${formatNumber(topTrack.plays)} times.`,
      body: `Your first recorded listen was ${formatDate(topTrack.firstPlayed)} and your latest was ${formatDate(topTrack.lastPlayed)}.`,
      evidence: `Ranked by listening records; ${formatDuration(topTrack.totalMs)} of recorded listening time.`,
      tone: 'quiet',
    })
  }

  if (peakHour && peakHour.ms > 0) {
    insights.push({
      id: 'peak-hour',
      eyebrow: 'Favorite time of day',
      title: `${formatClockHour(peakHour.hour)} is when you listened most.`,
      body: `Records ending between ${formatClockHour(peakHour.hour)} and ${formatClockHour((peakHour.hour + 1) % 24)} add up to ${formatDuration(peakHour.ms)}.`,
      evidence: 'Times follow the dates in your export; older files commonly use UTC.',
      tone: 'dark',
    })
  }

  if (longestDay) {
    insights.push({
      id: 'longest-day',
      eyebrow: 'Your biggest listening day',
      title: `${formatDate(longestDay.date)} had the most listening time.`,
      body: `${formatDuration(longestDay.ms)} across ${formatNumber(longestDay.plays)} listening records.`,
      evidence: 'Days follow the dates in your export; the app does not guess your local timezone.',
      tone: 'quiet',
    })
  }

  if (longestStreak > 1) {
    insights.push({
      id: 'streak',
      eyebrow: 'Listening streak',
      title: `You listened on ${formatNumber(longestStreak)} days in a row.`,
      body: 'A day counts when your export includes at least one listening record for it.',
      evidence: 'The streak ends on a day with no listening records in the export.',
      tone: 'accent',
    })
  }

  if (yearly.length >= 2) {
    const strongest = [...yearly].sort((a, b) => b.ms - a.ms)[0]
    const mostDiverse = [...yearly].sort((a, b) => b.uniqueArtists - a.uniqueArtists)[0]
    insights.push({
      id: 'year-contrast',
      eyebrow: 'From year to year',
      title: `You listened most in ${strongest.year} and heard the most different artists in ${mostDiverse.year}.`,
      body: `${formatDuration(strongest.ms)} of listening time in ${strongest.year}; ${formatNumber(mostDiverse.uniqueArtists)} artists in ${mostDiverse.year}.`,
      evidence: 'A year with only part of its history may not be directly comparable to other years.',
      tone: 'dark',
    })
  }

  return insights.slice(0, 6)
}

export function buildAnalytics(sourceEvents: ListeningEvent[]): Analytics {
  const events = sourceEvents
    .filter((event) => !Number.isNaN(event.endTime.getTime()) && event.msPlayed >= 0)
    .sort((a, b) => a.endTime.getTime() - b.endTime.getTime())
  const totalMs = events.reduce((sum, event) => sum + event.msPlayed, 0)

  const trackMap = new Map<string, TrackAggregate>()
  events.filter((event) => event.isTrack).forEach((event) => {
    const id = trackIdentity(event)
    const current = trackMap.get(id)
    if (current) {
      current.plays += 1
      current.totalMs += event.msPlayed
      current.averageMs = current.totalMs / current.plays
      if (event.endTime < current.firstPlayed) current.firstPlayed = event.endTime
      if (event.endTime > current.lastPlayed) current.lastPlayed = event.endTime
      if (!current.album && event.albumName) current.album = event.albumName
      return
    }
    trackMap.set(id, {
      id,
      name: event.trackName,
      artist: event.artistName,
      album: event.albumName,
      trackUri: event.trackUri,
      plays: 1,
      totalMs: event.msPlayed,
      averageMs: event.msPlayed,
      firstPlayed: event.endTime,
      lastPlayed: event.endTime,
    })
  })
  const tracks = Array.from(trackMap.values()).sort((a, b) => b.plays - a.plays || b.totalMs - a.totalMs)

  const artistMap = new Map<string, ArtistAggregate & { trackIds: Set<string> }>()
  events.filter((event) => event.isTrack).forEach((event) => {
    const id = normalized(event.artistName)
    const year = event.endTime.getUTCFullYear()
    const current = artistMap.get(id)
    if (current) {
      current.plays += 1
      current.totalMs += event.msPlayed
      current.trackIds.add(trackIdentity(event))
      current.uniqueTracks = current.trackIds.size
      if (event.endTime < current.firstPlayed) current.firstPlayed = event.endTime
      if (event.endTime > current.lastPlayed) current.lastPlayed = event.endTime
      const yearData = current.yearly.get(year) ?? { plays: 0, ms: 0 }
      yearData.plays += 1
      yearData.ms += event.msPlayed
      current.yearly.set(year, yearData)
      return
    }
    artistMap.set(id, {
      id,
      name: event.artistName,
      plays: 1,
      totalMs: event.msPlayed,
      uniqueTracks: 1,
      firstPlayed: event.endTime,
      lastPlayed: event.endTime,
      share: 0,
      yearly: new Map([[year, { plays: 1, ms: event.msPlayed }]]),
      trackIds: new Set([trackIdentity(event)]),
    })
  })

  const artists = Array.from(artistMap.values()).map((artist): ArtistAggregate => {
    const artistTracks = tracks.filter((track) => normalized(track.artist) === artist.id)
    return {
      ...artist,
      share: totalMs ? artist.totalMs / totalMs : 0,
      topTrack: artistTracks[0],
    }
  }).sort((a, b) => b.totalMs - a.totalMs || b.plays - a.plays)

  const albumMap = new Map<string, AlbumAggregate & { trackIds: Set<string> }>()
  events.filter((event) => event.isTrack && event.albumName).forEach((event) => {
    const id = albumIdentity(event)
    if (!id || !event.albumName) return
    const current = albumMap.get(id)
    if (current) {
      current.plays += 1
      current.totalMs += event.msPlayed
      current.trackIds.add(trackIdentity(event))
      current.uniqueTracks = current.trackIds.size
      if (event.endTime < current.firstPlayed) current.firstPlayed = event.endTime
      if (event.endTime > current.lastPlayed) current.lastPlayed = event.endTime
      return
    }
    albumMap.set(id, {
      id,
      name: event.albumName,
      artist: event.artistName,
      plays: 1,
      totalMs: event.msPlayed,
      uniqueTracks: 1,
      firstPlayed: event.endTime,
      lastPlayed: event.endTime,
      trackIds: new Set([trackIdentity(event)]),
    })
  })

  const albums = Array.from(albumMap.values()).map((album): AlbumAggregate => ({
    ...album,
    topTrack: tracks.find((track) => normalized(track.artist) === normalized(album.artist) && normalized(track.album ?? '') === normalized(album.name)),
  })).sort((a, b) => b.totalMs - a.totalMs || b.plays - a.plays)

  const dailyMap = new Map<string, { events: ListeningEvent[]; ms: number }>()
  events.forEach((event) => {
    const key = utcDayKey(event.endTime)
    const day = dailyMap.get(key) ?? { events: [], ms: 0 }
    day.events.push(event)
    day.ms += event.msPlayed
    dailyMap.set(key, day)
  })
  const daily = Array.from(dailyMap, ([key, value]): DailyAggregate => ({
    key,
    date: new Date(`${key}T00:00:00Z`),
    plays: value.events.length,
    ms: value.ms,
    uniqueTracks: new Set(value.events.map(trackIdentity)).size,
    uniqueArtists: new Set(value.events.map((event) => normalized(event.artistName))).size,
  })).sort((a, b) => a.date.getTime() - b.date.getTime())

  const monthMap = new Map<string, { events: ListeningEvent[]; ms: number }>()
  events.forEach((event) => {
    const key = utcMonthKey(event.endTime)
    const month = monthMap.get(key) ?? { events: [], ms: 0 }
    month.events.push(event)
    month.ms += event.msPlayed
    monthMap.set(key, month)
  })
  const monthly = Array.from(monthMap, ([key, value]): MonthlyAggregate => {
    const [year, month] = key.split('-').map(Number)
    return {
      key,
      year,
      month,
      label: new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1))),
      plays: value.events.length,
      ms: value.ms,
      uniqueTracks: new Set(value.events.map(trackIdentity)).size,
      uniqueArtists: new Set(value.events.map((event) => normalized(event.artistName))).size,
    }
  }).sort((a, b) => a.key.localeCompare(b.key))

  const yearMap = new Map<number, { events: ListeningEvent[]; ms: number }>()
  events.forEach((event) => {
    const year = event.endTime.getUTCFullYear()
    const aggregate = yearMap.get(year) ?? { events: [], ms: 0 }
    aggregate.events.push(event)
    aggregate.ms += event.msPlayed
    yearMap.set(year, aggregate)
  })
  const yearly = Array.from(yearMap, ([year, value]): YearlyAggregate => ({
    year,
    plays: value.events.length,
    ms: value.ms,
    uniqueTracks: new Set(value.events.map(trackIdentity)).size,
    uniqueArtists: new Set(value.events.map((event) => normalized(event.artistName))).size,
  })).sort((a, b) => a.year - b.year)

  const hourDistribution = Array.from({ length: 24 }, (_, hour) => ({ hour, plays: 0, ms: 0 }))
  const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const weekdayDistribution = weekdayNames.map((day, dayIndex) => ({ day, dayIndex, plays: 0, ms: 0 }))
  events.forEach((event) => {
    const hour = event.endTime.getUTCHours()
    const weekday = event.endTime.getUTCDay()
    hourDistribution[hour].plays += 1
    hourDistribution[hour].ms += event.msPlayed
    weekdayDistribution[weekday].plays += 1
    weekdayDistribution[weekday].ms += event.msPlayed
  })

  const sessions = calculateSessions(events)
  const firstEvent = events[0]
  const lastEvent = events.at(-1)
  const calendarDays = firstEvent && lastEvent ? Math.floor((Date.UTC(lastEvent.endTime.getUTCFullYear(), lastEvent.endTime.getUTCMonth(), lastEvent.endTime.getUTCDate()) - Date.UTC(firstEvent.endTime.getUTCFullYear(), firstEvent.endTime.getUTCMonth(), firstEvent.endTime.getUTCDate())) / DAY_MS) + 1 : 0
  const longestDay = [...daily].sort((a, b) => b.ms - a.ms)[0]
  const longestSession = [...sessions].sort((a, b) => b.durationMs - a.durationMs)[0]
  const longestStreak = calculateStreak(daily)
  const gaps = events.slice(1).map((event, index) => event.endTime.getTime() - events[index].endTime.getTime()).filter((gap) => gap >= 0 && gap <= 7 * DAY_MS)
  const averageGapMs = gaps.length ? gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length : undefined

  return {
    events,
    tracks,
    artists,
    albums,
    daily,
    monthly,
    yearly,
    sessions,
    hourDistribution,
    weekdayDistribution,
    totalMs,
    totalPlays: events.length,
    firstEvent,
    lastEvent,
    activeDays: daily.length,
    calendarDays,
    longestDay,
    longestSession,
    longestStreak,
    averageGapMs,
    insights: makeInsights(totalMs, tracks, artists, daily, yearly, hourDistribution, longestStreak),
  }
}

export function filterEventsByRange(events: ListeningEvent[], start?: Date, end?: Date): ListeningEvent[] {
  const startTime = start?.getTime() ?? Number.NEGATIVE_INFINITY
  const endTime = end ? end.getTime() + DAY_MS - 1 : Number.POSITIVE_INFINITY
  return events.filter((event) => event.endTime.getTime() >= startTime && event.endTime.getTime() <= endTime)
}
