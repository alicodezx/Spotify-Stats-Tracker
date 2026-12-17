import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Album,
  Archive,
  BarChart3,
  BookOpen,
  ChevronRight,
  Clock3,
  Database,
  Disc3,
  Ellipsis,
  FileJson2,
  History,
  Library,
  Menu,
  Music2,
  PanelLeftClose,
  Search,
  Settings2,
  Shuffle,
  Upload,
  UserRound,
  X,
} from 'lucide-react'
import type { SpotifyData } from '../types'
import { BrandMark } from './BrandMark'
import { formatDuration, formatNumber } from '../data/format'
import { useSpotifyDataActions } from '../data/DataContext'

export type PageId =
  | 'overview'
  | 'history'
  | 'tracks'
  | 'artists'
  | 'albums'
  | 'taste'
  | 'patterns'
  | 'playlists'
  | 'library'
  | 'account'
  | 'additional'
  | 'inspector'
  | 'methodology'

interface NavItem {
  id: PageId
  label: string
  icon: typeof Archive
}

const navigation: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'The record',
    items: [
      { id: 'overview', label: 'Overview', icon: Archive },
      { id: 'history', label: 'Listening history', icon: History },
      { id: 'tracks', label: 'Tracks', icon: Music2 },
      { id: 'artists', label: 'Artists', icon: UserRound },
      { id: 'albums', label: 'Albums', icon: Disc3 },
    ],
  },
  {
    label: 'Interpretation',
    items: [
      { id: 'taste', label: 'Taste over time', icon: Shuffle },
      { id: 'patterns', label: 'Listening patterns', icon: Clock3 },
    ],
  },
  {
    label: 'The account',
    items: [
      { id: 'playlists', label: 'Playlists', icon: Album },
      { id: 'library', label: 'Your library', icon: Library },
      { id: 'account', label: 'Account details', icon: Settings2 },
      { id: 'additional', label: 'Additional data', icon: Database },
    ],
  },
  {
    label: 'Transparency',
    items: [
      { id: 'inspector', label: 'Data inspector', icon: FileJson2 },
      { id: 'methodology', label: 'Methodology', icon: BookOpen },
    ],
  },
]

export const pageLabels = Object.fromEntries(navigation.flatMap((group) => group.items.map((item) => [item.id, item.label]))) as Record<PageId, string>

const mobilePrimary: PageId[] = ['overview', 'history', 'artists', 'patterns']
const mobileItems = navigation.flatMap((group) => group.items).filter((item) => mobilePrimary.includes(item.id))

function GlobalSearch({ data, onNavigate }: { data: SpotifyData; onNavigate: (page: PageId, search?: string) => void }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const normalized = query.trim().toLowerCase()
  const results = useMemo(() => {
    if (normalized.length < 2) return []
    const tracks = data.analytics.tracks.filter((item) => `${item.name} ${item.artist}`.toLowerCase().includes(normalized)).slice(0, 4).map((item) => ({ page: 'tracks' as PageId, title: item.name, subtitle: item.artist, type: 'Track' }))
    const artists = data.analytics.artists.filter((item) => item.name.toLowerCase().includes(normalized)).slice(0, 4).map((item) => ({ page: 'artists' as PageId, title: item.name, subtitle: `${formatNumber(item.plays)} plays`, type: 'Artist' }))
    const albums = data.analytics.albums.filter((item) => `${item.name} ${item.artist}`.toLowerCase().includes(normalized)).slice(0, 3).map((item) => ({ page: 'albums' as PageId, title: item.name, subtitle: item.artist, type: 'Album' }))
    const playlists = data.playlists.filter((item) => item.name.toLowerCase().includes(normalized)).slice(0, 3).map((item) => ({ page: 'playlists' as PageId, title: item.name, subtitle: `${formatNumber(item.tracks.length)} items`, type: 'Playlist' }))
    return [...tracks, ...artists, ...albums, ...playlists].slice(0, 10)
  }, [data, normalized])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(true)
      }
      if (event.key === 'Escape' && open) {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open])

  useEffect(() => {
    if (open) {
      dialogRef.current?.querySelector<HTMLInputElement>('input')?.focus()
      document.body.classList.add('has-modal')
    } else {
      document.body.classList.remove('has-modal')
    }
    return () => document.body.classList.remove('has-modal')
  }, [open])

  return (
    <>
      <button ref={triggerRef} className="global-search-trigger" type="button" onClick={() => setOpen(true)}>
        <Search size={16} strokeWidth={1.5} aria-hidden="true" /><span>Search</span><kbd>Ctrl</kbd><kbd>K</kbd>
      </button>
      {open ? (
        <div className="search-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setOpen(false) }}>
          <div className="search-dialog" role="dialog" aria-modal="true" aria-label="Search your music" ref={dialogRef}>
            <div className="search-dialog__input">
              <Search size={18} aria-hidden="true" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Song, artist, album, or playlist" aria-label="Search your music" />
              <button type="button" onClick={() => { setOpen(false); triggerRef.current?.focus() }} aria-label="Close search"><X size={18} /></button>
            </div>
            <div className="search-results">
              {normalized.length < 2 ? <p className="search-hint">Type two or more letters</p> : null}
              {normalized.length >= 2 && !results.length ? <p className="search-hint">No matches for “{query}”</p> : null}
              {results.map((result, index) => (
                <button key={`${result.page}-${result.title}-${index}`} type="button" onClick={() => { setOpen(false); onNavigate(result.page, query) }}>
                  <span className="search-result__type">{result.type}</span>
                  <span><strong>{result.title}</strong><small>{result.subtitle}</small></span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

interface AppShellProps {
  data: SpotifyData
  page: PageId
  onNavigate: (page: PageId, search?: string) => void
  children: ReactNode
}

export function AppShell({ data, page, onNavigate, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [compact, setCompact] = useState(() => window.localStorage.getItem('archive-sidebar') === 'compact')
  const { importArchive, importing, importError } = useSpotifyDataActions()
  const { analytics } = data

  useEffect(() => {
    window.localStorage.setItem('archive-sidebar', compact ? 'compact' : 'expanded')
  }, [compact])

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [])

  const navigationContent = (isCompact: boolean) => (
    <>
      <div className="brand-lockup">
        <BrandMark size={28} />
        {!isCompact ? <div><strong>Listening Record</strong><span>Personal archive</span></div> : null}
      </div>
      <nav aria-label="Primary navigation">
        {navigation.map((group) => (
          <section className="nav-group" key={group.label}>
            {!isCompact ? <h2>{group.label}</h2> : null}
            {group.items.map((item) => {
              const Icon = item.icon
              return (
                <button key={item.id} type="button" className={page === item.id ? 'is-active' : ''} onClick={() => { onNavigate(item.id); setMobileOpen(false) }} title={isCompact ? item.label : undefined} aria-label={isCompact ? item.label : undefined} aria-current={page === item.id ? 'page' : undefined}>
                  <Icon size={16} strokeWidth={1.5} aria-hidden="true" /><span>{item.label}</span>
                </button>
              )
            })}
          </section>
        ))}
      </nav>
      {!isCompact ? (
        <div className="archive-footnote">
          <span>History in this export</span>
          <strong>{analytics.firstEvent?.endTime.getUTCFullYear() ?? '—'}–{analytics.lastEvent?.endTime.getUTCFullYear() ?? '—'}</strong>
          <small>{formatDuration(analytics.totalMs)} listening time</small>
        </div>
      ) : null}
    </>
  )

  return (
    <div className={`app-shell ${compact ? 'app-shell--compact' : ''}`}>
      <aside className="sidebar">
        {navigationContent(compact)}
       <button className="sidebar-compact" type="button" onClick={() => setCompact((value) => !value)} aria-label={compact ? 'Expand navigation' : 'Collapse navigation'} aria-pressed={compact}><PanelLeftClose size={16} strokeWidth={1.5} /></button>
      </aside>
      {mobileOpen ? <div className="mobile-drawer-backdrop" onClick={() => setMobileOpen(false)} /> : null}
      <aside id="mobile-navigation" className={`mobile-drawer ${mobileOpen ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-label="Application navigation" aria-hidden={!mobileOpen} inert={!mobileOpen}>
        <button className="mobile-drawer__close" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={20} /></button>
        {navigationContent(false)}
      </aside>
      <div className="app-main">
        <header className="topbar">
          <button className="mobile-menu-button" type="button" onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-controls="mobile-navigation" aria-expanded={mobileOpen}><Menu size={20} /></button>
          <div className="breadcrumb"><span>Archive</span><ChevronRight size={14} /><strong>{pageLabels[page]}</strong></div>
          <GlobalSearch data={data} onNavigate={onNavigate} />
          <label className={`archive-upload ${importing ? 'is-loading' : ''}`}>
            <input type="file" accept=".zip,.rar,application/zip,application/vnd.rar" disabled={importing} onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              if (file) void importArchive(file)
              event.currentTarget.value = ''
            }} />
            <Upload size={16} strokeWidth={1.5} aria-hidden="true" /><span>{importing ? 'Reading your files…' : 'Import export'}</span>
          </label>
          <div className="privacy-badge"><span />Files stay on this device</div>
        </header>
        {importError ? <div className="archive-upload-error" role="alert">{importError}</div> : null}
        <main id="main-content" tabIndex={-1}>{children}</main>
      </div>
      <nav className="mobile-bottom-nav" aria-label="Mobile primary navigation">
        {mobileItems.map((item) => {
          const Icon = item.icon
          return <button key={item.id} type="button" className={page === item.id ? 'is-active' : ''} onClick={() => onNavigate(item.id)} aria-label={item.label} aria-current={page === item.id ? 'page' : undefined}><Icon size={20} /><span>{item.id === 'history' ? 'History' : item.id === 'patterns' ? 'Patterns' : item.label}</span></button>
        })}
        <button type="button" className={!mobilePrimary.includes(page) ? 'is-active' : ''} onClick={() => setMobileOpen(true)}><Ellipsis size={20} /><span>More</span></button>
      </nav>
    </div>
  )
}

export function PageHeader({ eyebrow, title, description, aside }: { eyebrow: string; title: string; description: string; aside?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {aside ? <div className="page-header__aside">{aside}</div> : null}
    </header>
  )
}

export function RankingBar({ rank, title, subtitle, value, max, accent = false }: { rank: number; title: string; subtitle?: string; value: number; max: number; accent?: boolean }) {
  const rankTone = rank <= 3 ? ` ranking-row--top${rank}` : ''
  return (
    <div className={`ranking-row${accent ? ' ranking-row--featured' : ''}${rankTone}`}>
      <span className="ranking-row__rank">{String(rank).padStart(2, '0')}</span>
      <div className="ranking-row__body">
        <div><strong>{title}</strong>{subtitle ? <span>{subtitle}</span> : null}</div>
        <div className="ranking-row__track" aria-hidden="true"><i className={accent ? 'accent' : ''} style={{ width: `${max ? Math.max(1.5, (value / max) * 100) : 0}%` }} /></div>
      </div>
      <span className="ranking-row__value">{formatDuration(value)}</span>
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return <div className="empty-state"><Archive size={24} strokeWidth={1.5} /><h2>{title}</h2><p>{children}</p></div>
}

export function StatDefinition({ label, value, note, className = '', valueClassName }: { label: string; value: ReactNode; note?: string; className?: string; valueClassName?: string }) {
  return <div className={`stat-definition ${className}`}><span>{label}</span><strong className={valueClassName}>{value}</strong>{note ? <small>{note}</small> : null}</div>
}

export function DataCount({ label, value }: { icon?: typeof BarChart3; label: string; value: ReactNode }) {
  return <div className="data-count"><span>{label}</span><strong>{value}</strong></div>
}
