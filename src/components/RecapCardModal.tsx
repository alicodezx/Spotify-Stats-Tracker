import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, Copy, Download, X } from 'lucide-react'
import { formatDate, formatDuration, formatNumber } from '../data/format'
import type { SpotifyData } from '../types'

type CardTheme = 'graphite' | 'paper'

interface RecapCardModalProps {
  data: SpotifyData
  open: boolean
  onClose: () => void
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let trimmed = text
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1)
  }
  return `${trimmed}…`
}

const SANS = '"Instrument Sans Variable", "Instrument Sans", system-ui, sans-serif'
const MONO = '"IBM Plex Mono", ui-monospace, Consolas, monospace'

function renderRecapCanvas(canvas: HTMLCanvasElement, data: SpotifyData, theme: CardTheme) {
  const width = 1080
  const height = 1350
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const { analytics } = data
  const paper = theme === 'paper'
  const bg = paper ? '#f4f0e8' : '#19191b'
  const ink = paper ? '#1f1b16' : '#ededed'
  const soft = paper ? '#5e554a' : '#a1a1a6'
  const muted = paper ? '#7b7266' : '#85858b'
  const rule = paper ? 'rgba(31,27,22,0.14)' : 'rgba(237,237,237,0.1)'
  const track = paper ? 'rgba(31,27,22,0.08)' : 'rgba(237,237,237,0.07)'
  const bar = paper ? 'rgba(31,27,22,0.32)' : 'rgba(237,237,237,0.3)'
  const accent = paper ? '#4e7a5a' : '#7fae8b'

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  const padX = 80
  const right = width - padX
  const line = (y: number) => {
    ctx.fillStyle = rule
    ctx.fillRect(padX, y, right - padX, 2)
  }
  const textRight = (text: string, y: number) => ctx.fillText(text, right - ctx.measureText(text).width, y)

  // Catalogue header
  let y = 96
  ctx.fillStyle = ink
  ctx.font = `600 28px ${SANS}`
  ctx.fillText('Listening Record', padX, y)
  ctx.fillStyle = muted
  ctx.font = `400 24px ${MONO}`
  textRight(`${analytics.firstEvent?.endTime.getUTCFullYear() ?? '—'}–${analytics.lastEvent?.endTime.getUTCFullYear() ?? '—'}`, y)
  y += 36
  line(y)

  // Total time
  y += 88
  ctx.fillStyle = soft
  ctx.font = `400 28px ${SANS}`
  ctx.fillText('Time spent listening', padX, y)
  y += 120
  ctx.fillStyle = ink
  ctx.font = `500 120px ${SANS}`
  ctx.fillText(formatDuration(analytics.totalMs), padX - 6, y)
  y += 52
  ctx.fillStyle = muted
  ctx.font = `400 24px ${MONO}`
  ctx.fillText(`${formatNumber(analytics.totalPlays)} plays · ${formatNumber(analytics.artists.length)} artists · ${formatNumber(analytics.tracks.length)} tracks`, padX, y)

  const drawRanking = (title: string, items: Array<{ label: string; value: number }>, topY: number) => {
    ctx.fillStyle = ink
    ctx.font = `500 26px ${SANS}`
    ctx.fillText(title, padX, topY)
    line(topY + 24)
    const maxVal = items[0]?.value || 1
    items.slice(0, 5).forEach((item, index) => {
      const ry = topY + 72 + index * 52
      ctx.fillStyle = index === 0 ? accent : muted
      ctx.font = `400 22px ${MONO}`
      ctx.fillText(String(index + 1).padStart(2, '0'), padX, ry)
      const valText = formatDuration(item.value)
      ctx.fillStyle = soft
      ctx.font = `400 22px ${MONO}`
      const valWidth = ctx.measureText(valText).width
      ctx.fillText(valText, right - valWidth, ry)
      ctx.fillStyle = ink
      ctx.font = `${index === 0 ? 500 : 400} 26px ${SANS}`
      ctx.fillText(truncateText(ctx, item.label, right - padX - 72 - valWidth - 32), padX + 64, ry)
      const barW = right - padX - 64
      drawRoundedRect(ctx, padX + 64, ry + 14, barW, 4, 2)
      ctx.fillStyle = track
      ctx.fill()
      drawRoundedRect(ctx, padX + 64, ry + 14, Math.max(8, (item.value / maxVal) * barW), 4, 2)
      ctx.fillStyle = index === 0 ? accent : bar
      ctx.fill()
    })
  }

  y += 96
  drawRanking('Artists by listening time', analytics.artists.slice(0, 5).map((a) => ({ label: a.name, value: a.totalMs })), y)
  const topTracks = [...analytics.tracks].sort((a, b) => b.totalMs - a.totalMs).slice(0, 5)
  y += 330
  drawRanking('Tracks by listening time', topTracks.map((t) => ({ label: `${t.name} — ${t.artist}`, value: t.totalMs })), y)

  // Footer figures
  const footerY = height - 168
  line(footerY - 48)
  const statCols = [
    { label: 'Days listened', value: formatNumber(analytics.activeDays) },
    { label: 'Longest streak', value: `${formatNumber(analytics.longestStreak)} days` },
    { label: 'Saved items', value: formatNumber(data.library.length) },
    { label: 'Playlists', value: formatNumber(data.playlists.length) },
  ]
  const colW = (right - padX) / 4
  statCols.forEach((col, i) => {
    const cx = padX + i * colW
    ctx.fillStyle = muted
    ctx.font = `400 22px ${SANS}`
    ctx.fillText(col.label, cx, footerY)
    ctx.fillStyle = ink
    ctx.font = `500 34px ${SANS}`
    ctx.fillText(col.value, cx, footerY + 46)
  })

  ctx.fillStyle = muted
  ctx.font = `400 20px ${MONO}`
  ctx.fillText(`From a Spotify data export · ${formatDate(analytics.firstEvent?.endTime)} – ${formatDate(analytics.lastEvent?.endTime)}`, padX, height - 52)
}

export function RecapCardModal({ data, open, onClose }: RecapCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [theme, setTheme] = useState<CardTheme>('graphite')
  const [copied, setCopied] = useState(false)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, active: false })

  useEffect(() => {
    if (!open) return
    document.body.classList.add('has-modal')
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.classList.remove('has-modal')
      window.removeEventListener('keydown', handleKey)
    }
  }, [open, onClose])

  useEffect(() => {
    if (!open || !canvasRef.current) return
    const canvas = canvasRef.current
    let cancelled = false
    renderRecapCanvas(canvas, data, theme)
    void Promise.all([
      document.fonts.load('500 40px "Instrument Sans Variable"'),
      document.fonts.load('400 20px "IBM Plex Mono"'),
    ]).then(() => { if (!cancelled) renderRecapCanvas(canvas, data, theme) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [open, data, theme])

  if (!open) return null

  function handleDownload() {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `listening-record-${theme}.png`
      link.click()
      URL.revokeObjectURL(url)
    }, 'image/png')
  }

  async function handleCopy() {
    const canvas = canvasRef.current
    if (!canvas || !navigator.clipboard?.write) return
    canvas.toBlob(async (blob) => {
      if (!blob) return
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
      } catch {
        handleDownload()
      }
    }, 'image/png')
  }

  function handleCardMove(event: MouseEvent<HTMLDivElement>) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    setTilt({
      rx: (0.5 - py) * 10,
      ry: (px - 0.5) * 12,
      mx: px * 100,
      my: py * 100,
      active: true,
    })
  }

  function resetCardTilt() {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 50, active: false })
  }

  const cardStyle = {
    '--rx': `${tilt.rx.toFixed(2)}deg`,
    '--ry': `${tilt.ry.toFixed(2)}deg`,
    '--mx': `${tilt.mx.toFixed(1)}%`,
    '--my': `${tilt.my.toFixed(1)}%`,
  } as CSSProperties

  return createPortal(
    <div className="search-backdrop recap-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose() }}>
      <div className="recap-dialog" role="dialog" aria-modal="true" aria-label="Shareable recap card">
        <header className="recap-dialog__header">
          <div>
            <span className="eyebrow">Made on this device as a PNG</span>
            <h2>Recap card</h2>
          </div>
          <button type="button" className="recap-dialog__close" onClick={onClose} aria-label="Close recap card"><X size={18} /></button>
        </header>

        <div className="recap-dialog__preview">
          <div
            key={theme}
            className={`recap-card-frame ${tilt.active ? 'is-tilting' : ''}`}
            style={cardStyle}
            onMouseMove={handleCardMove}
            onMouseLeave={resetCardTilt}
          >
            <canvas ref={canvasRef} className="recap-canvas" />
            <div className="recap-card-back" aria-hidden="true">
              <div className="recap-card-back__crest" />
              <span>Listening Record</span>
            </div>
          </div>
        </div>

        <footer className="recap-dialog__actions">
          <div className="recap-theme-toggle" role="group" aria-label="Card theme">
            <button type="button" className={theme === 'graphite' ? 'is-active' : ''} onClick={() => setTheme('graphite')}>Graphite</button>
            <button type="button" className={theme === 'paper' ? 'is-active' : ''} onClick={() => setTheme('paper')}>Paper</button>
          </div>
          <div className="recap-export-buttons">
            <button type="button" className="text-button" onClick={handleCopy}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? 'Copied' : 'Copy image'}</span>
            </button>
            <button type="button" className="recap-download-btn" onClick={handleDownload}>
              <Download size={15} />
              <span>Download PNG</span>
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
