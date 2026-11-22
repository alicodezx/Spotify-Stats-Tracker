import { useMemo, useState } from 'react'
import { Database, FileJson2, FolderArchive, Search as SearchIcon, ShieldCheck } from 'lucide-react'
import { EmptyState, PageHeader } from '../components/Layout'
import { SearchField, SelectField } from '../components/TableTools'
import { formatDate, formatDateTime, formatNumber, sentenceCase } from '../data/format'
import type { RawDataset, SpotifyData } from '../types'

function safeJson(data: unknown, sensitiveFields: string[]): string {
  if (!sensitiveFields.length) return JSON.stringify(data, null, 2)
  const sensitiveKeys = sensitiveFields.map((path) => path.split('.').at(-1)?.replace(/\[\]$/, '').toLowerCase()).filter((key): key is string => Boolean(key))
  return JSON.stringify(data, (key, value) => sensitiveKeys.includes(key.toLowerCase()) ? '[hidden in interface]' : value, 2)
}

export function PlaylistsPage({ data, initialSearch = '' }: { data: SpotifyData; initialSearch?: string }) {
  const [query, setQuery] = useState(initialSearch)
  const [sort, setSort] = useState('name')
  const [selected, setSelected] = useState(data.playlists[0]?.id ?? '')
  const playlists = useMemo(() => {
    const needle = query.toLowerCase().trim()
    return data.playlists.filter((playlist) => !needle || `${playlist.name} ${playlist.description ?? ''} ${playlist.tracks.map((track) => `${track.trackName} ${track.artistName}`).join(' ')}`.toLowerCase().includes(needle)).sort((a, b) => sort === 'size' ? b.tracks.length - a.tracks.length : sort === 'modified' ? String(b.lastModifiedDate ?? '').localeCompare(String(a.lastModifiedDate ?? '')) : a.name.localeCompare(b.name))
  }, [data.playlists, query, sort])
  const active = playlists.find((playlist) => playlist.id === selected) ?? playlists[0]

  return (
    <div className="page">
      <PageHeader eyebrow="Your playlists" title="Playlists" description="Browse playlist names, descriptions, last-updated dates, and included songs. Listening times aren't shown because playlist files don't include them." aside={<div className="mini-summary"><strong>{formatNumber(data.playlists.length)}</strong><span>playlists in this export</span><small>{formatNumber(data.playlists.reduce((sum, item) => sum + item.tracks.length, 0))} song placements</small></div>} />
      <section className="filter-rail"><SearchField value={query} onChange={setQuery} placeholder="Playlist, track, or artist" /><SelectField label="Sort" value={sort} onChange={setSort} options={[{ value: 'name', label: 'Name' }, { value: 'size', label: 'Most items' }, { value: 'modified', label: 'Recently modified' }]} /></section>
      {playlists.length ? <div className="playlist-workspace"><aside className="playlist-index">{playlists.map((playlist) => <button key={playlist.id} className={active?.id === playlist.id ? 'is-active' : ''} type="button" onClick={() => setSelected(playlist.id)}><span>{playlist.name}</span><strong>{formatNumber(playlist.tracks.length)}</strong><small>{playlist.lastModifiedDate ?? 'Update date not included'}</small></button>)}</aside>{active ? <section className="playlist-detail"><header><span className="eyebrow">Selected playlist</span><h2>{active.name}</h2><p>{active.description || 'No description was included in the export.'}</p><div><span>{formatNumber(active.tracks.length)} items</span><span>{formatNumber(new Set(active.tracks.map((track) => track.artistName)).size)} artists</span><span>{active.lastModifiedDate ? `Updated ${active.lastModifiedDate}` : 'Update date not included'}</span></div></header><div className="table-scroll"><table className="data-table"><thead><tr><th>#</th><th>Track</th><th>Artist</th><th>Album</th><th>Added</th></tr></thead><tbody>{active.tracks.map((track, index) => <tr key={`${track.trackName}-${track.artistName}-${index}`}><td className="rank-number">{index + 1}</td><td><strong>{track.trackName}</strong>{track.localTrack ? <small className="cell-note">Saved on this device</small> : null}</td><td>{track.artistName}</td><td>{track.albumName || 'Not included'}</td><td>{track.addedDate || 'Not included'}</td></tr>)}</tbody></table></div></section> : null}</div> : <EmptyState title="No playlists found">This export doesn't include playlists in a format the app can read.</EmptyState>}
    </div>
  )
}

export function LibraryPage({ data, initialSearch = '' }: { data: SpotifyData; initialSearch?: string }) {
  const [query, setQuery] = useState(initialSearch)
  const categories = [...new Set(data.library.map((item) => item.category))]
  const [category, setCategory] = useState('all')
  const filtered = data.library.filter((item) => (category === 'all' || item.category === category) && (!query || `${item.title} ${item.subtitle ?? ''} ${item.album ?? ''}`.toLowerCase().includes(query.toLowerCase())))
  const categoryCounts = categories.map((item) => ({ name: item, count: data.library.filter((entry) => entry.category === item).length }))
  return (
    <div className="page">
      <PageHeader eyebrow="Your saved music" title="Your library" description="Browse the saved items included in this export. The categories shown depend on what Spotify included in your files." aside={<div className="mini-summary"><strong>{formatNumber(data.library.length)}</strong><span>saved items</span><small>{formatNumber(categories.length)} categories</small></div>} />
      <section className="library-census">{categoryCounts.map((item) => <button key={item.name} type="button" className={category === item.name ? 'is-active' : ''} onClick={() => setCategory(category === item.name ? 'all' : item.name)}><span>{item.name}</span><strong>{formatNumber(item.count)}</strong></button>)}</section>
      <section className="filter-rail"><SearchField value={query} onChange={setQuery} placeholder="Search saved content" /><SelectField label="Category" value={category} onChange={setCategory} options={[{ value: 'all', label: 'All categories' }, ...categories.map((item) => ({ value: item, label: item }))]} /></section>
      {filtered.length ? <section className="library-list"><header><span>{formatNumber(filtered.length)} matching items</span><span>Spotify link shown when included</span></header>{filtered.map((item, index) => <article key={`${item.category}-${item.title}-${index}`}><span className="library-list__index">{String(index + 1).padStart(3, '0')}</span><div><strong>{item.title}</strong><small>{item.subtitle ?? item.album ?? 'No additional details'}</small></div><span>{item.category}</span><code>{item.uri ?? 'Spotify link not included'}</code></article>)}</section> : <EmptyState title="No saved items found">Try another category or search term.</EmptyState>}
    </div>
  )
}

export function AccountPage({ data }: { data: SpotifyData }) {
  const groups = [...new Set(data.accountDetails.map((detail) => detail.group))]
  return (
    <div className="page">
      <PageHeader eyebrow="Your account information" title="Account details" description="Browse account information from your export. Likely identifiers, contact details, and payment information are hidden on this page." aside={<div className="privacy-seal"><ShieldCheck size={23} /><span>Sensitive details</span><strong>Hidden</strong></div>} />
      <div className="privacy-note"><strong>Sensitive details are hidden.</strong><p>Information that looks like a password, account identifier, contact detail, address, or payment detail is hidden here and in the JSON viewer. Your original files are not changed.</p></div>
      {groups.length ? <div className="account-groups">{groups.map((group) => <section key={group}><header><FileJson2 size={17} /><h2>{group}</h2><span>{formatNumber(data.accountDetails.filter((item) => item.group === group).length)} fields</span></header><dl>{data.accountDetails.filter((item) => item.group === group).map((detail, index) => <div key={`${detail.label}-${index}`} className={detail.sensitive ? 'is-sensitive' : ''}><dt>{detail.label}</dt><dd>{detail.value}</dd></div>)}</dl></section>)}</div> : <EmptyState title="No displayable account fields">Account files may be empty or contain only values redacted by the privacy rules.</EmptyState>}
    </div>
  )
}

export function AdditionalDataPage({ data }: { data: SpotifyData }) {
  const [tab, setTab] = useState<'search' | 'marquee' | 'inferences' | 'capsule' | 'other'>('search')
  const [query, setQuery] = useState('')
  const additional = data.datasets.filter((dataset) => ['search', 'inferences', 'marquee', 'sound-capsule', 'other'].includes(dataset.kind))
  const marquee = data.marquee.filter((item) => !query || `${item.artistName} ${item.segment}`.toLowerCase().includes(query.toLowerCase()))
  const inferences = data.inferences.filter((item) => !query || item.toLowerCase().includes(query.toLowerCase()))
  const capsuleStats = data.soundCapsule && Array.isArray(data.soundCapsule.stats) ? data.soundCapsule.stats.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item)) : []
  const capsuleHighlights = data.soundCapsule && Array.isArray(data.soundCapsule.highlights) ? data.soundCapsule.highlights.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item)) : []
  return (
    <div className="page">
      <PageHeader eyebrow="More from your export" title="Additional Spotify data" description="Explore search history, artist engagement labels, advertising categories, Sound Capsule summaries, and other files included in your export." aside={<div className="mini-summary"><strong>{formatNumber(additional.length)}</strong><span>additional files</span><small>{formatNumber(data.searches.length)} searches</small></div>} />
      <div className="tab-list tab-list--wrap" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'search'} className={tab === 'search' ? 'is-active' : ''} onClick={() => setTab('search')}><SearchIcon size={16} />Search history</button>
        <button type="button" role="tab" aria-selected={tab === 'marquee'} className={tab === 'marquee' ? 'is-active' : ''} onClick={() => setTab('marquee')}>Artist labels</button>
        <button type="button" role="tab" aria-selected={tab === 'inferences'} className={tab === 'inferences' ? 'is-active' : ''} onClick={() => setTab('inferences')}>Ad categories</button>
        <button type="button" role="tab" aria-selected={tab === 'capsule'} className={tab === 'capsule' ? 'is-active' : ''} onClick={() => setTab('capsule')}>Sound Capsule</button>
        <button type="button" role="tab" aria-selected={tab === 'other'} className={tab === 'other' ? 'is-active' : ''} onClick={() => setTab('other')}><Database size={16} />Other files</button>
      </div>
      {tab === 'search' ? (data.searches.length ? <section className="search-archive"><header><span>What you searched</span><span>Date</span><span>Device or app</span><span>Country</span></header>{[...data.searches].sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0)).map((record) => <article key={record.id}><strong>{record.query}</strong><span>{record.date ? formatDateTime(record.date) : 'Not included'}</span><span>{record.platform || 'Not included'}</span><span>{record.country ? 'Hidden for privacy' : 'Not included'}</span></article>)}</section> : <EmptyState title="No search history found">This export doesn't include search details in a format the app can read.</EmptyState>) : null}
      {tab === 'marquee' ? <><section className="filter-rail"><SearchField value={query} onChange={setQuery} placeholder="Artist or label" /></section><section className="simple-ledger"><header><span>Artist</span><span>Spotify label</span></header>{marquee.map((item) => <article key={item.artistName}><strong>{item.artistName}</strong><span>{item.segment}</span></article>)}</section></> : null}
      {tab === 'inferences' ? <><div className="privacy-note"><strong>These categories aren't verified facts.</strong><p>Spotify's labels may refer to advertising topics, old campaigns, tests, or different markets. They're shown as they appear in your export and don't confirm anything about you.</p></div><section className="filter-rail"><SearchField value={query} onChange={setQuery} placeholder="Search ad categories" /></section><section className="inference-list">{inferences.map((item, index) => <article key={`${item}-${index}`}><span>{String(index + 1).padStart(3, '0')}</span><p>{item}</p></article>)}</section></> : null}
      {tab === 'capsule' ? <><div className="privacy-note"><strong>Spotify summary, separate from your history.</strong><p>Sound Capsule totals and favorites are summaries made by Spotify. In this export, its overall play counts are zero even though some details show activity, so these summaries aren't used in the listening-history totals.</p></div><section className="capsule-grid">{capsuleStats.map((item, index) => <article key={index}><span>Period {String(index + 1).padStart(2, '0')}</span><h2>{String(item.date ?? 'Date not included')}</h2><p>{formatNumber(Number(item.secondsPlayed ?? 0))} seconds played</p><small>{Array.isArray(item.topTracks) ? item.topTracks.length : 0} favorite tracks · {Array.isArray(item.topArtists) ? item.topArtists.length : 0} favorite artists</small></article>)}</section><section className="simple-ledger capsule-highlights"><header><span>Highlight date</span><span>Highlight type</span></header>{capsuleHighlights.map((item, index) => <article key={index}><strong>{String(item.date ?? 'Not available')}</strong><span>{sentenceCase(String(item.highlightType ?? 'Unknown'))}</span></article>)}</section></> : null}
      {tab === 'other' ? <section className="dataset-gallery">{additional.filter((dataset) => !['search', 'marquee', 'inferences', 'sound-capsule'].includes(dataset.kind)).map((dataset) => <article key={dataset.path}><span>{sentenceCase(dataset.kind)}</span><FileJson2 size={24} /><h2>{dataset.fileName}</h2><p>{formatNumber(dataset.recordCount)} records · {formatNumber(dataset.fields.length)} types of information</p><small>{dataset.dateRange ? `${formatDate(new Date(dataset.dateRange.start))} — ${formatDate(new Date(dataset.dateRange.end))}` : 'Dates not available'}</small></article>)}</section> : null}
    </div>
  )
}

function DatasetDetail({ dataset }: { dataset: RawDataset }) {
  const [view, setView] = useState<'fields' | 'json'>('fields')
  const [fieldQuery, setFieldQuery] = useState('')
  const fields = dataset.fields.filter((field) => !fieldQuery || field.path.toLowerCase().includes(fieldQuery.toLowerCase()))
    return <section className="inspector-detail"><header><div><span className="eyebrow">{sentenceCase(dataset.kind)}</span><h2>{dataset.fileName}</h2><p>{dataset.path}</p></div><div className="inspector-tabs"><button type="button" className={view === 'fields' ? 'is-active' : ''} onClick={() => setView('fields')}>Field list</button><button type="button" className={view === 'json' ? 'is-active' : ''} onClick={() => setView('json')}>Raw data</button></div></header>{view === 'fields' ? <><SearchField value={fieldQuery} onChange={setFieldQuery} placeholder="Search field names" /><div className="table-scroll"><table className="data-table"><thead><tr><th>Field name</th><th>Data type</th><th className="numeric">Times found</th><th>Examples</th></tr></thead><tbody>{fields.map((field) => <tr key={field.path}><td><code>{field.path}</code></td><td>{field.types.join(', ')}</td><td className="numeric mono">{formatNumber(field.present)}</td><td>{dataset.sensitiveFields.includes(field.path) ? 'Hidden for privacy' : field.examples.join(' · ') || <span className="muted">None</span>}</td></tr>)}</tbody></table></div></> : <pre className="json-view json-view--large"><code>{safeJson(dataset.data, dataset.sensitiveFields)}</code></pre>}</section>
}

export function InspectorPage({ data }: { data: SpotifyData }) {
  const [selected, setSelected] = useState(data.datasets[0]?.path ?? '')
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const kinds = [...new Set(data.datasets.map((dataset) => dataset.kind))]
  const datasets = data.datasets.filter((dataset) => (kind === 'all' || dataset.kind === kind) && (!query || dataset.fileName.toLowerCase().includes(query.toLowerCase())))
  const active = data.datasets.find((dataset) => dataset.path === selected) ?? datasets[0]
  return (
    <div className="page">
      <PageHeader eyebrow="Explore your files" title="Data inspector" description="Browse the JSON files in your export, see what information they contain, or view the original data with likely sensitive details hidden. Your files are never changed." aside={<div className="mini-summary"><strong>{formatNumber(data.datasets.length)}</strong><span>JSON files</span><small>{formatNumber(data.datasets.reduce((sum, item) => sum + item.fields.length, 0))} field names</small></div>} />
      <section className="inventory-banner"><FolderArchive size={22} /><div><strong>All files in this export</strong><span>{formatNumber(data.datasets.reduce((sum, item) => sum + item.recordCount, 0))} records found across {formatNumber(data.datasets.length)} JSON files.</span></div><small>Loaded {formatDateTime(data.loadedAt)}</small></section>
      <section className="filter-rail"><SearchField value={query} onChange={setQuery} placeholder="Search file names" /><SelectField label="Category" value={kind} onChange={setKind} options={[{ value: 'all', label: 'All categories' }, ...kinds.map((item) => ({ value: item, label: sentenceCase(item) }))]} /></section>
      <div className="inspector-workspace"><aside className="dataset-index">{datasets.map((dataset) => <button key={dataset.path} type="button" className={active?.path === dataset.path ? 'is-active' : ''} onClick={() => setSelected(dataset.path)}><FileJson2 size={17} /><span><strong>{dataset.fileName}</strong><small>{sentenceCase(dataset.kind)} · {formatNumber(dataset.recordCount)} records</small></span>{dataset.parseError ? <i>!</i> : null}</button>)}</aside>{active ? <DatasetDetail dataset={active} /> : <EmptyState title="No files match your search">Change or clear the filters to see the files in your export.</EmptyState>}</div>
    </div>
  )
}

export function MethodologyPage({ data }: { data: SpotifyData }) {
  const definitions = [
    ['Listening time', 'The total time listed in Spotify records for each song or episode. Partial listens count. Records longer than 24 hours are ignored as invalid.'],
    ['Play count', 'The number of listening records in the history. Spotify may use different rules when counting official streams.'],
    ['Different tracks', 'Spotify track ID when available; otherwise, a matching artist and track title.'],
    ['Different artists', "Artist names are matched without regard to capitalization or extra spaces. Some exports don't include artist IDs."],
    ['Albums', 'Albums are counted by artist and album name when that information is available.'],
    ['Listening stretch', 'An estimate that groups nearby records together until there is a gap of more than 30 minutes. The time from the first record to the last is shown separately from the listening time recorded.'],
    ['Daily average', 'The overview divides listening time by every calendar day between the first and latest records, including days when you did not listen.'],
    ['Dates and times', 'Dates are read as they appear in your files. Older dates without a timezone are treated as UTC; the app does not guess your local time.'],
    ['Repeated records', 'Records are not removed just because the same song and time appear more than once. The app keeps them rather than risking the removal of real listens.'],
    ['Album information', 'Listening history may not include album names or Spotify track IDs. When possible, the app matches songs to playlist or saved-library information; these album details are best-effort matches.'],
    ['Genres and artwork', 'Genres and album covers are not included unless they appear in the export. The app does not look them up elsewhere or make them up.'],
  ]
  return (
    <div className="page">
      <PageHeader eyebrow="How to read these numbers" title="How it works" description="Which details come from Spotify, which the app calculates, and what your export can't tell us." aside={<div className="method-badge"><strong>{formatNumber(data.analytics.totalPlays)}</strong><span>listening records</span><small>included in calculations</small></div>} />
      <section className="provenance-grid"><article><span>01</span><h2>From Spotify</h2><p>Song and episode records, playlist contents, account details, saved items, searches, dates, and listening times.</p></article><article><span>02</span><h2>Calculated by the app</h2><p>Totals, counts, rankings, time periods, variety, first and latest listens, and averages based on the exported records.</p></article><article><span>03</span><h2>Estimated by the app</h2><p>Listening stretches and other patterns are estimates. Each one explains the rule used and is not a Spotify-provided fact.</p></article><article><span>04</span><h2>Not included</h2><p>Reliable genres, album covers, audio features, and your local timezone when Spotify's export doesn't provide them.</p></article></section>
      <section className="definitions-list"><header><span className="eyebrow">Analytical dictionary</span><h2>How the numbers are made</h2></header>{definitions.map(([term, definition], index) => <article key={term}><span>{String(index + 1).padStart(2, '0')}</span><h3>{term}</h3><p>{definition}</p></article>)}</section>
      <section className="data-quality"><div><Database size={22} /><h2>Things to keep in mind</h2></div><ul><li>Your export may cover only part of your listening history.</li><li>Spotify exports can vary, so some files or details may be missing.</li><li>Likely sensitive details are hidden in account and raw-data views, but remain in your original files.</li><li>Rankings are based only on the records in the export you loaded.</li></ul></section>
    </div>
  )
}
