import { useMemo, useState } from 'react'
import { CalendarHeatmap, ListeningTimeline } from '../components/Charts'
import { EmptyState, PageHeader, StatDefinition } from '../components/Layout'
import { Pagination, SearchField, SelectField } from '../components/TableTools'
import { buildAnalytics } from '../data/analytics'
import { formatDateTime, formatDuration, formatNumber } from '../data/format'
import type { ListeningEvent, SpotifyData } from '../types'

const PAGE_SIZE = 50

type SortMode = 'newest' | 'oldest' | 'duration-desc' | 'duration-asc'

export function HistoryPage({ data, initialSearch = '' }: { data: SpotifyData; initialSearch?: string }) {
  const [query, setQuery] = useState(initialSearch)
  const [year, setYear] = useState('all')
  const [month, setMonth] = useState('all')
  const [sort, setSort] = useState<SortMode>('newest')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<ListeningEvent | null>(null)
  const years = [...new Set(data.analytics.events.map((event) => event.endTime.getUTCFullYear()))].sort((a, b) => b - a)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const output = data.analytics.events.filter((event) => {
      if (year !== 'all' && event.endTime.getUTCFullYear() !== Number(year)) return false
      if (month !== 'all' && event.endTime.getUTCMonth() + 1 !== Number(month)) return false
      return !needle || `${event.trackName} ${event.artistName} ${event.albumName ?? ''}`.toLowerCase().includes(needle)
    })
    output.sort((a, b) => {
      if (sort === 'oldest') return a.endTime.getTime() - b.endTime.getTime()
      if (sort === 'duration-desc') return b.msPlayed - a.msPlayed
      if (sort === 'duration-asc') return a.msPlayed - b.msPlayed
      return b.endTime.getTime() - a.endTime.getTime()
    })
    return output
  }, [data.analytics.events, month, query, sort, year])

  const filteredAnalytics = useMemo(() => buildAnalytics(filtered), [filtered])
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * PAGE_SIZE
  const shown = filtered.slice(start, start + PAGE_SIZE)

  function updateFilter(action: () => void): void {
    action()
    setPage(1)
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Every time you listened"
        title="Listening history"
        description="See what you played and when. Repeat plays are included, and listening time counts even when you skipped before the song or episode ended. Album names appear when they’re available elsewhere in your Spotify files."
        aside={<div className="mini-summary"><strong>{formatNumber(filtered.length)}</strong><span>listening records</span><small>{formatDuration(filteredAnalytics.totalMs)} listening time</small></div>}
      />

      <section className="filter-rail" aria-label="History filters">
        <SearchField value={query} onChange={(value) => updateFilter(() => setQuery(value))} placeholder="Track, artist, or album" label="Search listening history" />
        <SelectField label="Year" value={year} onChange={(value) => updateFilter(() => setYear(value))} options={[{ value: 'all', label: 'All years' }, ...years.map((item) => ({ value: String(item), label: String(item) }))]} />
        <SelectField label="Month" value={month} onChange={(value) => updateFilter(() => setMonth(value))} options={[{ value: 'all', label: 'All months' }, ...Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1), label: new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, index, 1))) }))]} />
        <SelectField label="Sort" value={sort} onChange={(value) => updateFilter(() => setSort(value as SortMode))} options={[
          { value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }, { value: 'duration-desc', label: 'Longest duration' }, { value: 'duration-asc', label: 'Shortest duration' },
        ]} />
        {(query || year !== 'all' || month !== 'all') ? <button className="reset-button" type="button" onClick={() => { setQuery(''); setYear('all'); setMonth('all'); setPage(1) }}>Reset filters</button> : null}
      </section>

      <section className="history-kpis">
        <StatDefinition label="First listen" value={filteredAnalytics.firstEvent ? formatDateTime(filteredAnalytics.firstEvent.endTime) : '—'} />
        <StatDefinition label="Latest listen" value={filteredAnalytics.lastEvent ? formatDateTime(filteredAnalytics.lastEvent.endTime) : '—'} />
        <StatDefinition label="Different artists" value={formatNumber(filteredAnalytics.artists.length)} />
        <StatDefinition label="Days you listened" value={formatNumber(filteredAnalytics.activeDays)} />
      </section>

      {filtered.length ? (
        <>
          <ListeningTimeline data={filteredAnalytics.monthly} />
          <CalendarHeatmap data={filteredAnalytics.daily} />
          <section className="data-table-section">
            <header><div><span className="eyebrow">Your plays, in order</span><h2>What you listened to</h2></div><p>Open a row to see more details from Spotify.</p></header>
            <div className="table-scroll">
              <table className="data-table interactive-table">
                <thead><tr><th>Date & time</th><th>Song or episode</th><th>Artist or show</th><th>Album</th><th className="numeric">Time played</th><th><span className="sr-only">Details</span></th></tr></thead>
                <tbody>
                  {shown.map((event) => (
                    <tr key={event.id}>
                      <td className="mono">{formatDateTime(event.endTime)}</td>
                      <td><strong>{event.trackName}</strong></td>
                      <td>{event.artistName}</td>
                      <td>{event.albumName ?? <span className="muted">Not provided</span>}</td>
                      <td className="numeric mono">{formatDuration(event.msPlayed)}</td>
                      <td><button type="button" className="row-action" onClick={(click) => { click.stopPropagation(); setSelected(event) }}>Details</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={safePage} totalPages={totalPages} onChange={setPage} total={filtered.length} start={start} end={Math.min(start + PAGE_SIZE, filtered.length)} />
          </section>
        </>
      ) : <EmptyState title="No listening found">Try changing your search or date filters.</EmptyState>}

      {selected ? (
        <div className="record-panel-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) setSelected(null) }}>
          <aside className="record-panel" role="dialog" aria-modal="true" aria-label="Listening details">
            <header><div><span className="eyebrow">From your Spotify history</span><h2>{selected.trackName}</h2><p>{selected.artistName}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close details">Close</button></header>
            <dl className="record-facts">
              <div><dt>Date & time</dt><dd>{formatDateTime(selected.endTime)}</dd></div>
              <div><dt>Time played</dt><dd>{formatDuration(selected.msPlayed)}</dd></div>
              <div><dt>Album</dt><dd>{selected.albumName ? `${selected.albumName}${selected.albumSource && selected.albumSource !== 'history' ? ' (matched from your saved music)' : ''}` : 'Not available'}</dd></div>
            </dl>
            <h3>Details from Spotify</h3>
            <p>These are the original details Spotify included for this listen.</p>
            <pre className="json-view"><code>{JSON.stringify(selected.raw, null, 2)}</code></pre>
          </aside>
        </div>
      ) : null}
    </div>
  )
}
