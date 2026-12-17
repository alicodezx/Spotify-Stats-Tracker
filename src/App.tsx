import { lazy, Suspense, useEffect, useState } from 'react'
import { AppShell, type PageId } from './components/Layout'
import { RestoreSplash, WelcomeScreen } from './components/WelcomeScreen'
import { useSpotifyDataActions, useSpotifyDataMaybe } from './data/DataContext'

const OverviewPage = lazy(() => import('./pages/OverviewPage').then((module) => ({ default: module.OverviewPage })))
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((module) => ({ default: module.HistoryPage })))
const TracksPage = lazy(() => import('./pages/RankingsPages').then((module) => ({ default: module.TracksPage })))
const ArtistsPage = lazy(() => import('./pages/RankingsPages').then((module) => ({ default: module.ArtistsPage })))
const AlbumsPage = lazy(() => import('./pages/RankingsPages').then((module) => ({ default: module.AlbumsPage })))
const TastePage = lazy(() => import('./pages/PatternsPages').then((module) => ({ default: module.TastePage })))
const PatternsPage = lazy(() => import('./pages/PatternsPages').then((module) => ({ default: module.PatternsPage })))
const AccountPage = lazy(() => import('./pages/ArchivePages').then((module) => ({ default: module.AccountPage })))
const AdditionalDataPage = lazy(() => import('./pages/ArchivePages').then((module) => ({ default: module.AdditionalDataPage })))
const InspectorPage = lazy(() => import('./pages/ArchivePages').then((module) => ({ default: module.InspectorPage })))
const LibraryPage = lazy(() => import('./pages/ArchivePages').then((module) => ({ default: module.LibraryPage })))
const MethodologyPage = lazy(() => import('./pages/ArchivePages').then((module) => ({ default: module.MethodologyPage })))
const PlaylistsPage = lazy(() => import('./pages/ArchivePages').then((module) => ({ default: module.PlaylistsPage })))

const validPages = new Set<PageId>(['overview', 'history', 'tracks', 'artists', 'albums', 'taste', 'patterns', 'playlists', 'library', 'account', 'additional', 'inspector', 'methodology'])

function pageFromHash(): PageId {
  const page = window.location.hash.replace(/^#\/?/, '').split('?')[0] as PageId
  return validPages.has(page) ? page : 'overview'
}

export default function App() {
  const data = useSpotifyDataMaybe()
  const { restoring } = useSpotifyDataActions()
  const [page, setPage] = useState<PageId>(pageFromHash)
  const [initialSearch, setInitialSearch] = useState('')

  useEffect(() => {
    const handleHash = () => setPage(pageFromHash())
    window.addEventListener('hashchange', handleHash)
    return () => window.removeEventListener('hashchange', handleHash)
  }, [])

  useEffect(() => {
    if (!data) {
      document.title = 'Import your data · Listening Record'
      return
    }
    const label = page.replace(/-/g, ' ')
    document.title = `${label.charAt(0).toUpperCase()}${label.slice(1)} · Listening Record`
  }, [page, data])

  function navigate(nextPage: PageId, search = ''): void {
    setInitialSearch(search)
    setPage(nextPage)
    window.location.hash = `/${nextPage}`
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    window.setTimeout(() => document.getElementById('main-content')?.focus(), 0)
  }

  if (!data && restoring) return <RestoreSplash />
  if (!data) return <WelcomeScreen />

  let content: React.ReactNode
  switch (page) {
    case 'history': content = <HistoryPage data={data} initialSearch={initialSearch} />; break
    case 'tracks': content = <TracksPage data={data} initialSearch={initialSearch} />; break
    case 'artists': content = <ArtistsPage data={data} initialSearch={initialSearch} />; break
    case 'albums': content = <AlbumsPage data={data} initialSearch={initialSearch} />; break
    case 'taste': content = <TastePage data={data} />; break
    case 'patterns': content = <PatternsPage data={data} />; break
    case 'playlists': content = <PlaylistsPage data={data} initialSearch={initialSearch} />; break
    case 'library': content = <LibraryPage data={data} initialSearch={initialSearch} />; break
    case 'account': content = <AccountPage data={data} />; break
    case 'additional': content = <AdditionalDataPage data={data} />; break
    case 'inspector': content = <InspectorPage data={data} />; break
    case 'methodology': content = <MethodologyPage data={data} />; break
    default: content = <OverviewPage data={data} onNavigate={navigate} />
  }

  return <AppShell data={data} page={page} onNavigate={navigate}><div className="route-view" key={`${page}:${initialSearch}`}><Suspense fallback={<div className="route-loading" role="status">Preparing this part of the archive…</div>}>{content}</Suspense></div></AppShell>
}
