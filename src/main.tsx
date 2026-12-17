import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react'
import App from './App'
import { DataProvider } from './data/DataContext'
import '@fontsource-variable/instrument-sans'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './styles.css'

// Routes live in the hash (#/artists). Report them as paths so each page shows up separately,
// and drop query strings and hashes so nothing else leaves the browser.
function hashRouteToPath(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url)
  const route = url.hash.replace(/^#\/?/, '').split('?')[0]
  url.pathname = route ? `/${route}` : '/'
  url.hash = ''
  url.search = ''
  return { ...event, url: url.toString() }
}

function currentRoute(): string {
  const route = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  return route ? `/${route}` : '/'
}

// Hash navigation doesn't trigger Vercel's automatic tracking, so report each route change.
function HashRouteAnalytics() {
  const [route, setRoute] = useState(currentRoute)
  useEffect(() => {
    const onHashChange = () => setRoute(currentRoute())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])
  return <Analytics route={route} path={route} beforeSend={hashRouteToPath} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DataProvider>
      <App />
    </DataProvider>
    <HashRouteAnalytics />
  </StrictMode>,
)
