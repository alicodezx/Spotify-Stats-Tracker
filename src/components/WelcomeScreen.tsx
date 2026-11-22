import { useState } from 'react'
import { FileArchive, LoaderCircle, ShieldCheck, Upload } from 'lucide-react'
import { FluidLogo } from './FluidLogo'
import { WelcomeWave } from './ElectricVoiceWave'
import { useSpotifyDataActions } from '../data/DataContext'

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
      <WelcomeWave />
      <div className="welcome__inner">
        <div className="welcome__brand">
          <FluidLogo size={52} />
          <div><strong>Listening Record</strong><span>Personal archive</span></div>
        </div>

        <header className="welcome__intro">
          <span className="eyebrow">Your music, your files</span>
          <h1>Bring your own listening history.</h1>
          <p>Open the Spotify data export you downloaded to explore your plays, artists, albums, and patterns over time. Everything is read in your browser — your files never leave this device.</p>
        </header>

        <label
          className={`upload-dropzone ${dragging ? 'is-dragging' : ''} ${importing ? 'is-busy' : ''}`}
          onDragOver={(event) => { event.preventDefault(); if (!importing) setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFiles(event.dataTransfer.files) }}
        >
          <svg className="upload-dropzone__outline" aria-hidden="true" focusable="false">
            <rect className="upload-dropzone__outline-path" width="100%" height="100%" rx="16" ry="16" />
          </svg>
          <input
            type="file"
            className="sr-only"
            accept=".zip,.rar,application/zip,application/vnd.rar"
            disabled={importing}
            onChange={(event) => { acceptFiles(event.currentTarget.files); event.currentTarget.value = '' }}
          />
          <span className="upload-dropzone__icon">
            {importing ? <LoaderCircle size={26} className="welcome-spin" /> : <FileArchive size={26} />}
          </span>
          <strong>{importing ? 'Reading your files…' : 'Drop your Spotify export here'}</strong>
          <small>{importing ? 'Large archives can take a moment to read.' : 'A .zip or .rar archive — or choose a file from your device.'}</small>
          {!importing ? <span className="upload-cta"><Upload size={16} /> Choose file</span> : null}
        </label>

        {importError ? <div className="upload-error" role="alert">{importError}</div> : null}

        <ol className="upload-steps">
          <li><b>Request your data</b>In Spotify, open Account → Privacy settings → Download your data, then choose Account data.</li>
          <li><b>Wait for the email</b>Spotify sends a download link, usually within a few days.</li>
          <li><b>Import it here</b>Download the ZIP and drop it above. Nothing is uploaded or kept.</li>
        </ol>

        <p className="upload-privacy"><ShieldCheck size={15} aria-hidden="true" /> Processed on this device. Files are never uploaded or stored, so you can import a fresh export anytime.</p>
      </div>
    </main>
  )
}