import { useRef, useState, type PointerEvent } from 'react'
import { FileArchive, LoaderCircle, ShieldCheck, Upload } from 'lucide-react'
import { BrandMark } from './BrandMark'
import { WelcomeBackdrop } from './WelcomeBackdrop'
import { useSpotifyDataActions } from '../data/DataContext'
import { RecentUploads } from './RecentUploads'

function WelcomeBar() {
  return (
    <header className="welcome__bar">
      <div className="welcome__brand">
        <BrandMark size={28} />
        <div><strong>Listening Record</strong><span>Personal archive</span></div>
      </div>
    </header>
  )
}

/* Monthly listening hours for the example card: two quiet years, a busy autumn, a long summer. */
const exampleMonths = [38, 42, 51, 47, 55, 61, 58, 64, 72, 88, 96, 81, 69, 63, 70, 74, 92, 104, 118, 111, 86, 79, 83, 97]
const exampleArtists: Array<[string, string]> = [
  ['Juno Vale', '214 h'],
  ['The Low Hours', '167 h'],
  ['Mirela Okafor', '142 h'],
  ['Pale Harbour', '118 h'],
]

function useTilt(maxDeg = 8) {
  const ref = useRef<HTMLDivElement>(null)
  const frame = useRef(0)
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty('--rx', `${((0.5 - py) * maxDeg).toFixed(2)}deg`)
      el.style.setProperty('--ry', `${((px - 0.5) * maxDeg * 1.25).toFixed(2)}deg`)
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`)
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`)
      el.classList.add('is-tilting')
    })
  }
  function onPointerLeave() {
    const el = ref.current
    if (!el) return
    cancelAnimationFrame(frame.current)
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
    el.classList.remove('is-tilting')
  }
  return { ref, onPointerMove, onPointerLeave }
}

function ArchivePreview() {
  const { ref: tiltRef, onPointerMove, onPointerLeave } = useTilt()
  const w = 480
  const h = 120
  const max = Math.max(...exampleMonths)
  const step = w / (exampleMonths.length - 1)
  const points = exampleMonths.map((value, index) => [index * step, h - 8 - (value / max) * (h - 20)] as const)
  const path = points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const peakIndex = exampleMonths.indexOf(max)
  const [peakX, peakY] = points[peakIndex]

  return (
    <div className="archive-stage" onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
    <aside className="archive-preview" ref={tiltRef} aria-label="Example of what an imported archive shows">
      <span className="archive-preview__sheen" aria-hidden="true" />
      <div className="archive-preview__head"><span>Example archive</span><span>2023–2024</span></div>
      <div className="archive-preview__layer archive-preview__layer--high">
        <p className="archive-preview__label">Time spent listening</p>
        <div className="archive-preview__total">1,809 h<small>across 24 months</small></div>
      </div>
      <div className="archive-preview__layer archive-preview__layer--mid">
      <svg className="archive-preview__chart" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={w} y1={h * f} y2={h * f} stroke="rgba(237,237,237,.06)" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
        <path d={`${path} L${w} ${h} L0 ${h} Z`} fill="rgba(237,237,237,.04)" />
        <path className="archive-preview__line" pathLength={1} d={path} fill="none" stroke="#a1a1a6" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <line x1={peakX} x2={peakX} y1={peakY} y2={h} stroke="#7fae8b" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        <circle className="archive-preview__peak" cx={peakX} cy={peakY} r="3.5" fill="#7fae8b" />
      </svg>
      <div className="archive-preview__axis"><span>Jan 2023</span><span>Peak · Jul 2024 · 118 h</span><span>Dec 2024</span></div>
      </div>
      <ol className="archive-preview__list archive-preview__layer archive-preview__layer--low">
        {exampleArtists.map(([name, hours], index) => (
          <li key={name} style={{ animationDelay: `${520 + index * 60}ms` }}><span>{String(index + 1).padStart(2, '0')}</span><span>{name}</span><span>{hours}</span></li>
        ))}
      </ol>
      <p className="archive-preview__note">Sample data</p>
    </aside>
    </div>
  )
}

export function WelcomeScreen() {
  const { importArchive, importing, importError } = useSpotifyDataActions()
  const [dragging, setDragging] = useState(false)

  function acceptFiles(files: FileList | null) {
    const file = files?.[0]
    if (!file || importing) return
    void importArchive(file)
  }

  return (
    <main className="welcome">
      <WelcomeBackdrop />
      <WelcomeBar />
      <div className="welcome__inner">
        <div className="welcome__column">
          <header className="welcome__intro">
            <h1>Every song you streamed, in one archive</h1>
            <p>Drop in your Spotify data export. See your plays, artists and habits. Your files never leave this device.</p>
          </header>

          <label
            className={`upload-dropzone ${dragging ? 'is-dragging' : ''} ${importing ? 'is-busy' : ''}`}
            onDragOver={(event) => { event.preventDefault(); if (!importing) setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFiles(event.dataTransfer.files) }}
          >
            <svg className="upload-dropzone__outline" aria-hidden="true" focusable="false">
              <rect className="upload-dropzone__outline-path" width="100%" height="100%" rx="12" ry="12" />
            </svg>
            <input
              type="file"
              className="sr-only"
              accept=".zip,.rar,application/zip,application/vnd.rar"
              disabled={importing}
              onChange={(event) => { acceptFiles(event.currentTarget.files); event.currentTarget.value = '' }}
            />
            <span className="upload-dropzone__icon">
              {importing ? <LoaderCircle size={18} strokeWidth={1.5} className="welcome-spin" /> : <FileArchive size={18} strokeWidth={1.5} />}
            </span>
            <span className="upload-dropzone__text">
              <strong>{importing ? 'Reading your files…' : 'Drop your Spotify export here'}</strong>
              <small>{importing ? 'Large archives can take a moment' : 'A .zip or .rar archive from Spotify'}</small>
            </span>
            {!importing ? <span className="upload-cta"><Upload size={16} strokeWidth={1.5} /> Choose file</span> : null}
          </label>

          {importError ? <div className="upload-error" role="alert">{importError}</div> : null}

          <RecentUploads variant="welcome" />

          <ol className="upload-steps">
            <li><b>Request your data</b>Spotify → Account → Privacy → Download your data</li>
            <li><b>Wait for the email</b>It usually takes a few days</li>
            <li><b>Import it here</b>Drop the ZIP above. It's saved for next time.</li>
          </ol>

          <p className="upload-privacy"><ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" /> Your files stay on this device. We only count anonymous page visits.</p>
        </div>

        <ArchivePreview />
      </div>
    </main>
  )
}

export function RestoreSplash() {
  return (
    <main className="welcome welcome--restoring">
      <WelcomeBar />
      <div className="welcome__inner welcome__inner--loading" role="status" aria-live="polite">
        <div className="welcome-loading">
          <LoaderCircle size={18} strokeWidth={1.5} className="welcome-spin" aria-hidden="true" />
          <div>
            <strong>Opening your last saved archive…</strong>
            <small>It is stored only in this browser</small>
          </div>
        </div>
      </div>
    </main>
  )
}
