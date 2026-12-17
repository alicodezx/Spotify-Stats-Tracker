import { useMemo, useState } from 'react'
import { EmptyState, PageHeader, RankingBar } from '../components/Layout'
import { Pagination, SearchField, SelectField } from '../components/TableTools'
import { formatDate, formatDuration, formatNumber, formatPercent } from '../data/format'
import type { SpotifyData } from '../types'

const PAGE_SIZE = 40
type Measure = 'plays' | 'time'

function useRankFilter<T>(items: T[], query: string, getText: (item: T) => string, measure: Measure, getPlays: (item: T) => number, getTime: (item: T) => number) {
  return useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => !needle || getText(item).toLowerCase().includes(needle)).sort((a, b) => measure === 'plays' ? getPlays(b) - getPlays(a) || getTime(b) - getTime(a) : getTime(b) - getTime(a) || getPlays(b) - getPlays(a))
  }, [getPlays, getText, getTime, items, measure, query])
}

export function TracksPage({ data, initialSearch = '' }: { data: SpotifyData; initialSearch?: string }) {
  const [query, setQuery] = useState(initialSearch)
  const [measure, setMeasure] = useState<Measure>('plays')
  const [page, setPage] = useState(1)
  const filtered = useRankFilter(data.analytics.tracks, query, (item) => `${item.name} ${item.artist} ${item.album ?? ''}`, measure, (item) => item.plays, (item) => item.totalMs)
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * PAGE_SIZE
  const shown = filtered.slice(start, start + PAGE_SIZE)
  const byTime = [...data.analytics.tracks].sort((a, b) => b.totalMs - a.totalMs)

  return (
    <div className="page">
      <PageHeader eyebrow="Your songs and episodes" title="Tracks" description="Your most played songs and episodes" aside={<div className="mini-summary"><strong>{formatNumber(data.analytics.tracks.length)}</strong><span>different tracks</span><small>{formatNumber(data.analytics.totalPlays)} listening records, including episodes</small></div>} />
      <section className="feature-ranking">
        <div><span className="section-number">01</span><span className="eyebrow">Played most often</span><h2>{data.analytics.tracks[0]?.name ?? 'Unavailable'}</h2><p>{data.analytics.tracks[0]?.artist}</p><strong>{formatNumber(data.analytics.tracks[0]?.plays ?? 0)} plays</strong></div>
        <div><span className="section-number">02</span><span className="eyebrow">Most listening time</span><h2>{byTime[0]?.name ?? 'Unavailable'}</h2><p>{byTime[0]?.artist}</p><strong>{formatDuration(byTime[0]?.totalMs ?? 0)}</strong></div>
      </section>
      <section className="filter-rail"><SearchField value={query} onChange={(value) => { setQuery(value); setPage(1) }} placeholder="Search songs, artists, albums" /><SelectField label="Sort by" value={measure} onChange={(value) => { setMeasure(value as Measure); setPage(1) }} options={[{ value: 'plays', label: 'Number of plays' }, { value: 'time', label: 'Listening time' }]} /></section>
      {filtered.length ? (
        <section className="data-table-section">
          <header><div><span className="eyebrow">All tracks</span><h2>{measure === 'plays' ? 'Most played' : 'Most listening time'}</h2></div><p>Skips count toward listening time</p></header>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>#</th><th>Track</th><th>Artist</th><th>Album</th><th className="numeric">Plays</th><th className="numeric">Time</th><th className="numeric">Average</th><th>First / latest</th></tr></thead><tbody>
            {shown.map((track, index) => <tr key={track.id}><td className="rank-number">{start + index + 1}</td><td><strong>{track.name}</strong></td><td>{track.artist}</td><td>{track.album ?? <span className="muted">Not provided</span>}</td><td className="numeric mono">{formatNumber(track.plays)}</td><td className="numeric mono">{formatDuration(track.totalMs)}</td><td className="numeric mono">{formatDuration(track.averageMs)}</td><td><span className="date-pair">{formatDate(track.firstPlayed)}<i>→</i>{formatDate(track.lastPlayed)}</span></td></tr>)}
          </tbody></table></div>
          <Pagination page={safePage} totalPages={totalPages} onChange={setPage} total={filtered.length} start={start} end={Math.min(start + PAGE_SIZE, filtered.length)} />
        </section>
      ) : <EmptyState title="No tracks found">Try a different search</EmptyState>}
    </div>
  )
}

export function ArtistsPage({ data, initialSearch = '' }: { data: SpotifyData; initialSearch?: string }) {
  const [query, setQuery] = useState(initialSearch)
  const [measure, setMeasure] = useState<Measure>('time')
  const [page, setPage] = useState(1)
  const filtered = useRankFilter(data.analytics.artists, query, (item) => item.name, measure, (item) => item.plays, (item) => item.totalMs)
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * PAGE_SIZE
  const shown = filtered.slice(start, start + PAGE_SIZE)

  return (
    <div className="page">
      <PageHeader eyebrow="Your artists" title="Artists" description="Who you listened to most" aside={<div className="mini-summary"><strong>{formatNumber(data.analytics.artists.length)}</strong><span>different artists</span><small>Similar names are grouped</small></div>} />
      <section className="artist-leaderboard">
        <div className="artist-leaderboard__copy"><span className="eyebrow">Top 10 by listening time</span><h2>Your most-listened-to artists</h2></div>
        <div>{data.analytics.artists.slice(0, 10).map((artist, index, rows) => <RankingBar key={artist.id} rank={index + 1} title={artist.name} subtitle={`${formatPercent(artist.share)} of all recorded time`} value={artist.totalMs} max={rows[0]?.totalMs ?? 0} accent={index === 0} />)}</div>
      </section>
      <section className="filter-rail"><SearchField value={query} onChange={(value) => { setQuery(value); setPage(1) }} placeholder="Search artists" /><SelectField label="Sort by" value={measure} onChange={(value) => { setMeasure(value as Measure); setPage(1) }} options={[{ value: 'time', label: 'Listening time' }, { value: 'plays', label: 'Number of plays' }]} /></section>
      {filtered.length ? <section className="data-table-section"><header><div><span className="eyebrow">All artists</span><h2>Artists in your history</h2></div></header><div className="table-scroll"><table className="data-table"><thead><tr><th>#</th><th>Artist</th><th className="numeric">Time</th><th className="numeric">Plays</th><th className="numeric">Different tracks</th><th>Most-played track</th><th>First / latest</th></tr></thead><tbody>
        {shown.map((artist, index) => <tr key={artist.id}><td className="rank-number">{start + index + 1}</td><td><strong>{artist.name}</strong><small className="cell-note">{formatPercent(artist.share)} of archive</small></td><td className="numeric mono">{formatDuration(artist.totalMs)}</td><td className="numeric mono">{formatNumber(artist.plays)}</td><td className="numeric mono">{formatNumber(artist.uniqueTracks)}</td><td>{artist.topTrack?.name ?? 'Unavailable'}</td><td><span className="date-pair">{formatDate(artist.firstPlayed)}<i>→</i>{formatDate(artist.lastPlayed)}</span></td></tr>)}
      </tbody></table></div><Pagination page={safePage} totalPages={totalPages} onChange={setPage} total={filtered.length} start={start} end={Math.min(start + PAGE_SIZE, filtered.length)} /></section> : <EmptyState title="No artists match">Try another spelling</EmptyState>}
    </div>
  )
}

export function AlbumsPage({ data, initialSearch = '' }: { data: SpotifyData; initialSearch?: string }) {
  const [query, setQuery] = useState(initialSearch)
  const [measure, setMeasure] = useState<Measure>('time')
  const [page, setPage] = useState(1)
  const filtered = useRankFilter(data.analytics.albums, query, (item) => `${item.name} ${item.artist}`, measure, (item) => item.plays, (item) => item.totalMs)
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * PAGE_SIZE
  const shown = filtered.slice(start, start + PAGE_SIZE)

  return (
    <div className="page">
      <PageHeader eyebrow="Your albums" title="Albums" description="Albums named in your export. No cover art." aside={<div className="mini-summary"><strong>{formatNumber(data.analytics.albums.length)}</strong><span>different albums</span><small>From your Spotify files</small></div>} />
      <section className="album-strip" aria-label="Most-listened albums">{data.analytics.albums.slice(0, 6).map((album, index) => {
        let hash = 0
        const seed = `${album.name}:${album.artist}`
        for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
        const hue = hash % 360
        const hue2 = (hue + 44) % 360
        const vinylStyle = {
          '--album-from': `hsl(${hue} 42% 30%)`,
          '--album-to': `hsl(${hue2} 34% 11%)`,
          '--album-ring': `hsla(${hue}, 65%, 72%, 0.42)`,
        } as React.CSSProperties
        return <article key={album.id}><div className={`album-placeholder album-placeholder--${index % 4}`} style={vinylStyle}><span>{String(index + 1).padStart(2, '0')}</span><i /><b>{album.name.slice(0, 1).toUpperCase()}</b></div><h2>{album.name}</h2><p>{album.artist}</p><strong>{formatDuration(album.totalMs)}</strong></article>
      })}</section>
      <section className="filter-rail"><SearchField value={query} onChange={(value) => { setQuery(value); setPage(1) }} placeholder="Search albums or artists" /><SelectField label="Rank by" value={measure} onChange={(value) => { setMeasure(value as Measure); setPage(1) }} options={[{ value: 'time', label: 'Listening time' }, { value: 'plays', label: 'Recorded plays' }]} /></section>
      {filtered.length ? <section className="data-table-section"><header><div><span className="eyebrow">All albums</span><h2>Albums in your history</h2></div></header><div className="table-scroll"><table className="data-table"><thead><tr><th>#</th><th>Album</th><th>Artist</th><th className="numeric">Time</th><th className="numeric">Plays</th><th className="numeric">Different tracks heard</th><th>Most-played track</th><th>First / latest</th></tr></thead><tbody>
        {shown.map((album, index) => <tr key={album.id}><td className="rank-number">{start + index + 1}</td><td><strong>{album.name}</strong></td><td>{album.artist}</td><td className="numeric mono">{formatDuration(album.totalMs)}</td><td className="numeric mono">{formatNumber(album.plays)}</td><td className="numeric mono">{formatNumber(album.uniqueTracks)}</td><td>{album.topTrack?.name ?? 'Unavailable'}</td><td><span className="date-pair">{formatDate(album.firstPlayed)}<i>→</i>{formatDate(album.lastPlayed)}</span></td></tr>)}
      </tbody></table></div><Pagination page={safePage} totalPages={totalPages} onChange={setPage} total={filtered.length} start={start} end={Math.min(start + PAGE_SIZE, filtered.length)} /></section> : <EmptyState title="No albums found">Try a different search</EmptyState>}
    </div>
  )
}
