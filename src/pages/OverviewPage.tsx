import { useState } from 'react'
import { ArrowRight, ImageDown } from 'lucide-react'
import { CalendarHeatmap, HourChart, ListeningTimeline, YearComparison } from '../components/Charts'
import { AnimatedValue } from '../components/CountUp'
import { DataCount, PageHeader, RankingBar, StatDefinition, type PageId } from '../components/Layout'
import { RecapCardModal } from '../components/RecapCardModal'
import { RecentUploads } from '../components/RecentUploads'
import { Reveal } from '../components/Reveal'
import { formatDate, formatDuration, formatNumber } from '../data/format'
import type { SpotifyData } from '../types'

export function OverviewPage({ data, onNavigate }: { data: SpotifyData; onNavigate: (page: PageId) => void }) {
  const [recapOpen, setRecapOpen] = useState(false)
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
        title="Your music, over time"
        description={`${formatDate(analytics.firstEvent?.endTime)} to ${formatDate(analytics.lastEvent?.endTime)}`}
        aside={<div className="coverage-stamp"><span>Years covered</span><strong>{analytics.firstEvent?.endTime.getUTCFullYear() ?? '—'}<i />{analytics.lastEvent?.endTime.getUTCFullYear() ?? '—'}</strong><small>In your Spotify history</small></div>}
      />

      {data.warnings.length ? <div className="notice-strip" role="status">{data.warnings[0]}</div> : null}

      <section className="hero-ledger" aria-labelledby="total-listening-title">
        <div className="hero-ledger__primary">
          <span className="eyebrow" id="total-listening-title">Time spent listening</span>
          <strong><AnimatedValue value={analytics.totalMs} format={formatDuration} duration={850} /></strong>
          <div className="hero-ledger__footer">
            <p>From {formatNumber(analytics.totalPlays)} plays, skips included</p>
            <button className="recap-trigger" type="button" onClick={() => setRecapOpen(true)}>
              <ImageDown size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Create recap card</span>
            </button>
          </div>
        </div>
        <div className="hero-ledger__facts">
          <StatDefinition label="Daily average" value={<AnimatedValue value={averagePerCalendarDay} format={formatDuration} />} note="Across every day" />
          <StatDefinition label="Most listening in a year" value={bestYear ? String(bestYear.year) : 'Unavailable'} note={bestYear ? formatDuration(bestYear.ms) : undefined} />
          <StatDefinition label="Most listening in one day" value={<AnimatedValue value={analytics.longestDay?.ms ?? 0} format={formatDuration} />} note={formatDate(analytics.longestDay?.date)} />
        </div>
      </section>

      <section className="overview-counts" aria-label="Your listening totals">
        <DataCount label="Plays" value={<AnimatedValue value={analytics.totalPlays} format={(n) => formatNumber(Math.round(n))} />} />
        <DataCount label="Tracks" value={<AnimatedValue value={analytics.tracks.length} format={(n) => formatNumber(Math.round(n))} />} />
        <DataCount label="Artists" value={<AnimatedValue value={analytics.artists.length} format={(n) => formatNumber(Math.round(n))} />} />
        <DataCount label="Albums" value={<AnimatedValue value={analytics.albums.length} format={(n) => formatNumber(Math.round(n))} />} />
      </section>

      <Reveal><RecentUploads /></Reveal>

      <Reveal><ListeningTimeline data={analytics.monthly} /></Reveal>

      <Reveal><section className="editorial-split">
        <div className="editorial-split__intro">
          <h2><span className="section-number">01</span>What you came back to most</h2>
          <p>Ranked by listening time</p>
          <button className="arrow-link" type="button" onClick={() => onNavigate('artists')}>All artists <ArrowRight size={16} strokeWidth={1.5} /></button>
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
          <h2><span className="section-number">02</span>Patterns in your history</h2>
        </header>
        <div className="insight-grid">
          {analytics.insights.map((insight, index) => (
            <article className={`insight-note insight-note--${insight.tone}`} key={insight.id}>
              <span>{String(index + 1).padStart(2, '0')} · {insight.eyebrow}</span>
              <h3>{insight.title}</h3>
              <p>{insight.body}</p>
              {insight.evidence ? <small>{insight.evidence}</small> : null}
            </article>
          ))}
        </div>
      </section></Reveal>

      <Reveal><CalendarHeatmap data={analytics.daily} /></Reveal>

      <Reveal><section className="closing-ledger">
        <div><span>Days you listened</span><strong><AnimatedValue value={analytics.activeDays} format={(n) => formatNumber(Math.round(n))} /></strong></div>
        <div><span>Longest daily streak</span><strong><AnimatedValue value={analytics.longestStreak} format={(n) => `${formatNumber(Math.round(n))} days`} /></strong></div>
        <div><span>Saved items</span><strong><AnimatedValue value={data.library.length} format={(n) => formatNumber(Math.round(n))} /></strong></div>
        <div><span>Playlists</span><strong><AnimatedValue value={data.playlists.length} format={(n) => formatNumber(Math.round(n))} /></strong></div>
      </section></Reveal>

      <RecapCardModal data={data} open={recapOpen} onClose={() => setRecapOpen(false)} />
    </div>
  )
}
