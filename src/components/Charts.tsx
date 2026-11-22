import { useId, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { DailyAggregate, MonthlyAggregate } from '../types'
import { formatClockHour, formatDuration, formatNumber } from '../data/format'

type GenericRow = Record<string, string | number>

interface ChartShellProps {
  title: string
  subtitle?: string
  children: React.ReactNode
  tableHeaders: string[]
  tableRows: Array<Array<string | number>>
  className?: string
}

export function ChartShell({ title, subtitle, children, tableHeaders, tableRows, className = '' }: ChartShellProps) {
  const [showTable, setShowTable] = useState(false)
  const id = useId()
  return (
    <section className={`chart-shell ${className}`} aria-labelledby={`${id}-title`}>
      <header className="chart-shell__header">
        <div>
          <h3 id={`${id}-title`}>{title}</h3>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        <button className="text-button" type="button" onClick={() => setShowTable((value) => !value)} aria-expanded={showTable}>
          {showTable ? 'Show chart' : 'View data table'}
        </button>
      </header>
      {showTable ? (
        <div className="table-scroll chart-data-table">
          <table>
            <thead><tr>{tableHeaders.map((header) => <th key={header}>{header}</th>)}</tr></thead>
            <tbody>{tableRows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={`${rowIndex}-${cellIndex}`}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : children}
    </section>
  )
}

function DurationTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value?: number; name?: string; color?: string; payload?: GenericRow }>; label?: string | number }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip" role="status">
      <span className="chart-tooltip__label">{label}</span>
      {payload.map((item) => (
        <div className="chart-tooltip__row" key={item.name}>
          <span className="chart-tooltip__key" style={{ background: item.color }} />
          <span>{item.name}</span>
          <strong>{formatDuration(Number(item.value ?? 0))}</strong>
        </div>
      ))}
    </div>
  )
}

function NumberTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value?: number; name?: string; color?: string }>; label?: string | number }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip" role="status">
      <span className="chart-tooltip__label">{label}</span>
      {payload.map((item) => (
        <div className="chart-tooltip__row" key={item.name}>
          <span className="chart-tooltip__key" style={{ background: item.color }} />
          <span>{item.name}</span>
          <strong>{formatNumber(Number(item.value ?? 0))}</strong>
        </div>
      ))}
    </div>
  )
}

export function ListeningTimeline({ data }: { data: MonthlyAggregate[] }) {
  const chartData = useMemo(() => data.map((item) => ({ ...item, dateLabel: item.label })), [data])
  const tableRows = chartData.map((item) => [item.label, formatDuration(item.ms), item.plays, item.uniqueArtists])
  return (
    <ChartShell title="Your listening by month" subtitle="Recorded listening time. Point to a month to see its exact total." tableHeaders={['Month', 'Listening time', 'Listening records', 'Artists']} tableRows={tableRows}>
      <div className="chart-frame chart-frame--large" aria-label="Monthly listening time area chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 12, right: 8, bottom: 8, left: 0 }}>
            <defs>
              <linearGradient id="timelineWash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--viz-accent)" stopOpacity={0.16} />
                <stop offset="100%" stopColor="var(--viz-accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" strokeWidth={1} />
            <XAxis dataKey="dateLabel" minTickGap={48} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--viz-axis)' }} tickLine={false} />
            <YAxis tickFormatter={(value) => formatDuration(Number(value), true)} width={58} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<DurationTooltip />} cursor={{ stroke: 'var(--viz-axis)', strokeWidth: 1 }} />
            <Area type="monotone" dataKey="ms" name="Listening time" stroke="var(--viz-accent)" strokeWidth={2} fill="url(#timelineWash)" activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }} animationDuration={520} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartShell>
  )
}

export function YearComparison({ data }: { data: Array<{ year: number; ms: number; plays: number; uniqueArtists: number }> }) {
  const tableRows = data.map((item) => [item.year, formatDuration(item.ms), item.plays, item.uniqueArtists])
  return (
    <ChartShell title="Your listening by year" subtitle="Compare recorded listening time for each year." tableHeaders={['Year', 'Listening time', 'Listening records', 'Artists']} tableRows={tableRows}>
      <div className="chart-frame" aria-label="Yearly listening time bar chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 14, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey="year" tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--viz-axis)' }} tickLine={false} />
            <YAxis tickFormatter={(value) => formatDuration(Number(value), true)} width={58} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<DurationTooltip />} cursor={{ fill: 'var(--hover-wash)' }} />
            <Bar dataKey="ms" name="Listening time" fill="var(--viz-accent)" maxBarSize={24} radius={[4, 4, 0, 0]} animationDuration={420} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartShell>
  )
}

export function HourChart({ data }: { data: Array<{ hour: number; plays: number; ms: number }> }) {
  const chartData = data.map((item) => ({ ...item, label: formatClockHour(item.hour) }))
  const tableRows = chartData.map((item) => [item.label, formatDuration(item.ms), item.plays])
  const peak = Math.max(...data.map((item) => item.ms), 0)
  return (
    <ChartShell title="What time of day you listened" subtitle="Times follow the dates in your export. Older exports commonly use UTC." tableHeaders={['Hour', 'Listening time', 'Listening records']} tableRows={tableRows}>
      <div className="chart-frame" aria-label="Listening time by hour bar chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 12, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey="label" interval={2} tick={{ fill: 'var(--ink-muted)', fontSize: 10 }} axisLine={{ stroke: 'var(--viz-axis)' }} tickLine={false} />
            <YAxis tickFormatter={(value) => formatDuration(Number(value), true)} width={58} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<DurationTooltip />} cursor={{ fill: 'var(--hover-wash)' }} />
            <Bar dataKey="ms" name="Listening time" maxBarSize={22} radius={[4, 4, 0, 0]} animationDuration={420}>
              {chartData.map((item) => <Cell key={item.hour} fill={item.ms === peak ? 'var(--viz-accent)' : 'var(--viz-muted-fill)'} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartShell>
  )
}

export function WeekdayChart({ data }: { data: Array<{ day: string; plays: number; ms: number }> }) {
  const ordered = [...data.slice(1), data[0]].filter(Boolean)
  const tableRows = ordered.map((item) => [item.day, formatDuration(item.ms), item.plays])
  return (
    <ChartShell title="Your listening across the week" subtitle="Recorded listening time for each weekday." tableHeaders={['Weekday', 'Listening time', 'Listening records']} tableRows={tableRows}>
      <div className="chart-frame" aria-label="Listening time by weekday line chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={ordered} margin={{ top: 14, right: 14, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey="day" tickFormatter={(value) => String(value).slice(0, 3)} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--viz-axis)' }} tickLine={false} />
            <YAxis tickFormatter={(value) => formatDuration(Number(value), true)} width={58} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <ReferenceLine y={ordered.reduce((sum, item) => sum + item.ms, 0) / Math.max(ordered.length, 1)} stroke="var(--viz-axis)" />
            <Tooltip content={<DurationTooltip />} cursor={{ stroke: 'var(--viz-axis)' }} />
            <Line type="monotone" dataKey="ms" name="Listening time" stroke="var(--viz-green)" strokeWidth={2} dot={{ r: 4, fill: 'var(--viz-green)', stroke: 'var(--surface)', strokeWidth: 2 }} activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }} animationDuration={420} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartShell>
  )
}

export function DiversityChart({ data }: { data: Array<{ year: number; uniqueTracks: number; uniqueArtists: number }> }) {
  const tableRows = data.map((item) => [item.year, item.uniqueTracks, item.uniqueArtists])
  return (
    <ChartShell title="Songs and artists over time" subtitle="Different tracks and artists in your history each year." tableHeaders={['Year', 'Different tracks', 'Different artists']} tableRows={tableRows}>
      <div className="chart-legend" aria-label="Chart legend"><span><i className="legend-line legend-line--accent" />Different tracks</span><span><i className="legend-line legend-line--green" />Different artists</span></div>
      <div className="chart-frame" aria-label="Yearly unique tracks and artists line chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 14, right: 14, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey="year" tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--viz-axis)' }} tickLine={false} />
            <YAxis width={42} tick={{ fill: 'var(--ink-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<NumberTooltip />} cursor={{ stroke: 'var(--viz-axis)' }} />
            <Line type="monotone" dataKey="uniqueTracks" name="Unique tracks" stroke="var(--viz-accent)" strokeWidth={2} dot={{ r: 4, stroke: 'var(--surface)', strokeWidth: 2 }} animationDuration={420} />
            <Line type="monotone" dataKey="uniqueArtists" name="Unique artists" stroke="var(--viz-green)" strokeWidth={2} strokeDasharray="6 4" dot={{ r: 4, stroke: 'var(--surface)', strokeWidth: 2 }} animationDuration={420} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartShell>
  )
}

export function CalendarHeatmap({ data }: { data: DailyAggregate[] }) {
  const recent = data.slice(-371)
  const positiveValues = recent.map((item) => item.ms).filter((value) => value > 0).sort((a, b) => a - b)
  const thresholds = [0.25, 0.5, 0.75].map((quantile) => positiveValues[Math.min(positiveValues.length - 1, Math.floor(positiveValues.length * quantile))] ?? 0)
  const byKey = new Map(recent.map((item) => [item.key, item]))
  const end = recent.at(-1)?.date ?? new Date()
  const start = new Date(end)
  start.setUTCDate(end.getUTCDate() - 370)
  const cells: Array<{ key: string; date: Date; value: number; plays: number }> = []
  for (let date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
    const copy = new Date(date)
    const key = copy.toISOString().slice(0, 10)
    const item = byKey.get(key)
    cells.push({ key, date: copy, value: item?.ms ?? 0, plays: item?.plays ?? 0 })
  }
  const level = (value: number) => value === 0 ? 0 : value <= thresholds[0] ? 1 : value <= thresholds[1] ? 2 : value <= thresholds[2] ? 3 : 4
  const tableRows = recent.map((item) => [item.key, formatDuration(item.ms), item.plays])
  return (
    <ChartShell title="Your listening day by day" subtitle="The latest 371 days covered by your export." tableHeaders={['Date', 'Listening time', 'Listening records']} tableRows={tableRows} className="chart-shell--calendar">
      <div className="calendar-heatmap" role="grid" aria-label="Daily listening heatmap">
        {Array.from({ length: start.getUTCDay() }, (_, index) => <span key={`pad-${index}`} aria-hidden="true" />)}
        {cells.map((cell) => (
          <span
            key={cell.key}
            className={`heat-cell heat-cell--${level(cell.value)}`}
            title={`${cell.key}: ${formatDuration(cell.value)}, ${formatNumber(cell.plays)} listening records`}
            role="gridcell"
            aria-label={`${cell.key}: ${formatDuration(cell.value)}, ${cell.plays} listening records`}
          />
        ))}
      </div>
      <div className="heat-legend" aria-hidden="true"><span>Less</span>{[0, 1, 2, 3, 4].map((item) => <i key={item} className={`heat-cell heat-cell--${item}`} />)}<span>More</span></div>
    </ChartShell>
  )
}
