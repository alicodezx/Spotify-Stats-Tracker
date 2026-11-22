import { DiversityChart, HourChart, ListeningTimeline, WeekdayChart, YearComparison } from '../components/Charts'
import { PageHeader, RankingBar, StatDefinition } from '../components/Layout'
import { formatDate, formatDuration, formatNumber, formatPercent } from '../data/format'
import type { SpotifyData } from '../types'

export function TastePage({ data }: { data: SpotifyData }) {
  const { analytics } = data
  const years = analytics.yearly.map((year) => {
    const events = analytics.events.filter((event) => event.endTime.getUTCFullYear() === year.year)
    const artistCount = new Map<string, number>()
    events.forEach((event) => artistCount.set(event.artistName, (artistCount.get(event.artistName) ?? 0) + event.msPlayed))
    const top = [...artistCount.entries()].sort((a, b) => b[1] - a[1])[0]
    return { ...year, topArtist: top?.[0], topArtistMs: top?.[1] ?? 0 }
  })
  const concentration = analytics.artists.slice(0, 10).reduce((sum, artist) => sum + artist.totalMs, 0) / Math.max(analytics.totalMs, 1)
  const repeatRate = analytics.totalPlays ? 1 - analytics.tracks.length / analytics.totalPlays : 0

  return (
    <div className="page">
      <PageHeader eyebrow="Your listening tastes" title="Taste over time" description="See how your favorite artists and songs have changed. Spotify's export doesn't include reliable genre information, so this page focuses on artists and tracks." aside={<div className="mini-summary"><strong>{formatPercent(concentration)}</strong><span>of listening time for your top 10 artists</span><small>Share of recorded time</small></div>} />
      <section className="taste-thesis">
        <div><span className="section-number">01</span><h2>Familiar favorites and new finds.</h2><p>Your history includes {formatNumber(analytics.tracks.length)} different tracks by {formatNumber(analytics.artists.length)} artists. The comparison below is a rough guide, not a repeat-play count: it compares track titles with all listening records, which may also include podcast episodes.</p></div>
        <div className="taste-thesis__stats"><StatDefinition label="Tracks per artist, on average" value={(analytics.tracks.length / Math.max(analytics.artists.length, 1)).toFixed(1)} /><StatDefinition label="Top artist's share of time" value={formatPercent(analytics.artists[0]?.share ?? 0)} /><StatDefinition label="Count comparison" value={formatPercent(Math.max(0, repeatRate))} note="Includes listening records for episodes" /></div>
      </section>
      <DiversityChart data={analytics.yearly} />
      <section className="era-list"><header><span className="eyebrow">Your top artists, by year</span><h2>Who you listened to most</h2></header>{years.map((year) => {
        const share = year.ms ? Math.min(1, year.topArtistMs / year.ms) : 0
        return <article key={year.year}><strong>{year.year}</strong><div><h3>{year.topArtist ?? 'Unavailable'}</h3><p>{formatDuration(year.topArtistMs)} of recorded listening time</p><span className="era-share" aria-hidden="true"><i style={{ width: `${Math.round(share * 100)}%` }} /></span></div><span>{formatNumber(year.uniqueArtists)} artists<br />{formatNumber(year.uniqueTracks)} tracks</span></article>
      })}</section>
      <section className="editorial-split editorial-split--compact">
        <div className="editorial-split__intro"><span className="section-number">02</span><span className="eyebrow">Favorites over the years</span><h2>The artists who stayed in your rotation.</h2><p>The dates show the time between your first and most recent recorded listen, not continuous listening.</p></div>
        <div>{analytics.artists.slice(0, 8).map((artist, index, rows) => <RankingBar key={artist.id} rank={index + 1} title={artist.name} subtitle={`${formatDate(artist.firstPlayed)} — ${formatDate(artist.lastPlayed)}`} value={artist.totalMs} max={rows[0]?.totalMs ?? 0} accent={index === 0} />)}</div>
      </section>
    </div>
  )
}

export function PatternsPage({ data }: { data: SpotifyData }) {
  const { analytics } = data
  const weekday = [...analytics.weekdayDistribution].sort((a, b) => b.ms - a.ms)[0]
  const peakMonth = [...analytics.monthly].sort((a, b) => b.ms - a.ms)[0]
  return (
    <div className="page">
      <PageHeader eyebrow="When you listened" title="Listening patterns" description="Explore the times of day and days of the week you listened, along with listening stretches estimated from the gaps in your history." aside={<div className="method-badge"><strong>30 min</strong><span>gap starts a new stretch</span><small>Estimated from your history</small></div>} />
      <section className="pattern-ledger"><StatDefinition label="Longest listening stretch" value={formatDuration(analytics.longestSession?.durationMs ?? 0)} note={`${formatNumber(analytics.longestSession?.eventCount ?? 0)} listening records`} /><StatDefinition label="Longest daily streak" value={`${formatNumber(analytics.longestStreak)} days`} /><StatDefinition label="Most listening on a weekday" value={weekday?.day ?? 'Unavailable'} note={weekday ? formatDuration(weekday.ms) : undefined} /><StatDefinition label="Most listening in a month" value={peakMonth?.label ?? 'Unavailable'} note={peakMonth ? formatDuration(peakMonth.ms) : undefined} /></section>
      <section className="chart-pair"><HourChart data={analytics.hourDistribution} /><WeekdayChart data={analytics.weekdayDistribution} /></section>
      <ListeningTimeline data={analytics.monthly} />
      <YearComparison data={analytics.yearly} />
      <section className="session-list"><header><span className="eyebrow">Longest listening stretches</span><h2>Listening without a long break</h2><p>These stretches are estimated by grouping records together until there is a gap of more than 30 minutes. The elapsed time can be longer than the time actually spent listening.</p></header><div className="table-scroll"><table className="data-table"><thead><tr><th>Started</th><th>Ended</th><th className="numeric">Time from start to finish</th><th className="numeric">Recorded listening time</th><th className="numeric">Listening records</th><th>Artists</th></tr></thead><tbody>{[...analytics.sessions].sort((a, b) => b.durationMs - a.durationMs).slice(0, 20).map((session) => <tr key={session.id}><td>{formatDate(session.start)}</td><td>{formatDate(session.end)}</td><td className="numeric mono">{formatDuration(session.durationMs)}</td><td className="numeric mono">{formatDuration(session.listenMs)}</td><td className="numeric mono">{formatNumber(session.eventCount)}</td><td>{session.artists.slice(0, 4).join(', ')}{session.artists.length > 4 ? ` +${session.artists.length - 4}` : ''}</td></tr>)}</tbody></table></div></section>
    </div>
  )
}
