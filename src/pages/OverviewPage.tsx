import { ArrowDownRight, CalendarDays, Clock3, Headphones, Music2, Radio, UsersRound } from 'lucide-react'
import { CalendarHeatmap, HourChart, ListeningTimeline, YearComparison } from '../components/Charts'
import { DataCount, PageHeader, RankingBar, StatDefinition, type PageId } from '../components/Layout'
import { Reveal } from '../components/Reveal'
import { formatDate, formatDuration, formatNumber } from '../data/format'
import type { SpotifyData } from '../types'

export function OverviewPage({ data, onNavigate }: { data: SpotifyData; onNavigate: (page: PageId) => void }) {
  const { analytics } = data
  const topArtist = analytics.artists[0]
  const topTrack = analytics.tracks[0]
  const topArtists = analytics.artists.slice(0, 5)
  const topTracks = [...analytics.tracks].sort((a, b) => b.totalMs - a.totalMs).slice(0, 5)
  const bestYear = [...analytics.yearly].sort((a, b) => b.ms - a.ms)[0]
  const averagePerCalendarDay = analytics.calendarDays ? analytics.totalMs / analytics.calendarDays : 0

  return (
    <div className="page page--overview">
      <PageHeader
        eyebrow="Your listening"
        title="Your music, over time."
        description={`Your history here runs from ${formatDate(analytics.firstEvent?.endTime)} to ${formatDate(analytics.lastEvent?.endTime)}. These numbers come from the Spotify files you opened.`}
        aside={<div className="coverage-stamp"><span>Years covered</span><strong>{analytics.firstEvent?.endTime.getUTCFullYear() ?? '—'}<i>—</i>{analytics.lastEvent?.endTime.getUTCFullYear() ?? '—'}</strong><small>In your Spotify history</small></div>}
      />

      {data.warnings.length ? <div className="notice-strip" role="status">{data.warnings[0]}</div> : null}

      <section className="hero-ledger" aria-labelledby="total-listening-title">
        <div className="hero-ledger__primary">
          <span className="eyebrow" id="total-listening-title">Time spent listening</span>
          <strong>{formatDuration(analytics.totalMs)}</strong>
          <p>From {formatNumber(analytics.totalPlays)} listening records. This includes time from songs and episodes you skipped before they ended.</p>
        </div>
        <div className="hero-ledger__facts">
          <StatDefinition label="Daily average" value={formatDuration(averagePerCalendarDay)} note="Includes days you didn’t listen" />
          <StatDefinition label="Most listening in a year" value={bestYear ? String(bestYear.year) : 'Unavailable'} note={bestYear ? formatDuration(bestYear.ms) : undefined} />
          <StatDefinition label="Most listening in one day" value={formatDuration(analytics.longestDay?.ms ?? 0)} note={formatDate(analytics.longestDay?.date)} />
        </div>
      </section>

      <section className="overview-counts" aria-label="Your listening totals">
        <DataCount icon={Headphones} label="Times you played something" value={formatNumber(analytics.totalPlays)} />
        <DataCount icon={Music2} label="Different tracks" value={formatNumber(analytics.tracks.length)} />
        <DataCount icon={UsersRound} label="Different artists" value={formatNumber(analytics.artists.length)} />
        <DataCount icon={Radio} label="Different albums" value={formatNumber(analytics.albums.length)} />
      </section>

      <Reveal><ListeningTimeline data={analytics.monthly} /></Reveal>

      <Reveal><section className="editorial-split">
        <div className="editorial-split__intro">
          <span className="section-number">01</span>
          <span className="eyebrow">Your most played</span>
          <h2>Your most-played and most-listened-to picks.</h2>
          <p>These lists are ranked by listening time. Visit Tracks or Artists to rank by plays, choose a year, or search.</p>
          <button className="arrow-link" type="button" onClick={() => onNavigate('artists')}>See all artists <ArrowDownRight size={17} /></button>
        </div>
        <div className="dual-ranking">
          <div>
            <header><h3>Artists by listening time</h3><span>{topArtist ? formatDuration(topArtist.totalMs) : '—'} for #1</span></header>
            {topArtists.map((artist, index) => <RankingBar key={artist.id} rank={index + 1} title={artist.name} subtitle={`${formatNumber(artist.plays)} plays · ${formatNumber(artist.uniqueTracks)} tracks`} value={artist.totalMs} max={topArtists[0]?.totalMs ?? 0} accent={index === 0} />)}
          </div>
          <div>
            <header><h3>Tracks by listening time</h3><span>{topTrack ? formatDuration(topTrack.totalMs) : '—'} for #1</span></header>
            {topTracks.sort((a, b) => b.totalMs - a.totalMs).map((track, index, rows) => <RankingBar key={track.id} rank={index + 1} title={track.name} subtitle={track.artist} value={track.totalMs} max={rows[0]?.totalMs ?? 0} accent={index === 0} />)}
          </div>
        </div>
      </section></Reveal>

      <Reveal><section className="chart-pair">
        <YearComparison data={analytics.yearly} />
        <HourChart data={analytics.hourDistribution} />
      </section></Reveal>

      <Reveal><section className="insight-section">
        <header className="section-heading">
          <div><span className="section-number">02</span><span className="eyebrow">What we noticed</span></div>
          <h2>Highlights from your listening.</h2>
          <p>These highlights come from your Spotify history. No outside music details were added.</p>
        </header>
        <div className="insight-grid">
          {analytics.insights.map((insight, index) => (
            <article className={`insight-note insight-note--${insight.tone}`} key={insight.id}>
              <span>{String(index + 1).padStart(2, '0')} · {insight.eyebrow}</span>
              <h3>{insight.title}</h3>
              <p>{insight.body}</p>
              <small>{insight.evidence}</small>
            </article>
          ))}
        </div>
      </section></Reveal>

      <Reveal><CalendarHeatmap data={analytics.daily} /></Reveal>

      <Reveal><section className="closing-ledger">
        <div><CalendarDays size={20} /><span>Days you listened</span><strong>{formatNumber(analytics.activeDays)}</strong></div>
        <div><Clock3 size={20} /><span>Longest daily streak</span><strong>{formatNumber(analytics.longestStreak)} days</strong></div>
        <div><Music2 size={20} /><span>Saved items</span><strong>{formatNumber(data.library.length)}</strong></div>
        <div><Radio size={20} /><span>Playlists</span><strong>{formatNumber(data.playlists.length)}</strong></div>
      </section></Reveal>
    </div>
  )
}
