import { useId } from 'react'
import { FileArchive, LoaderCircle, Trash2 } from 'lucide-react'
import { useSpotifyDataActions } from '../data/DataContext'
import { formatDate, formatDuration, formatFileSize, formatLocalDateTime, formatNumber } from '../data/format'
import { MAX_STORED_UPLOADS } from '../data/storage'

export function RecentUploads({ variant = 'page' }: { variant?: 'welcome' | 'page' }) {
  const {
    recentUploads,
    currentUploadId,
    openingUploadId,
    openStoredUpload,
    forgetStoredUpload,
    storageError,
  } = useSpotifyDataActions()
  const titleId = useId()

  if (!recentUploads.length) {
    if (!storageError) return null
    return (
      <section className={`recent-uploads recent-uploads--${variant} recent-uploads--notice`} role="alert">
        <p className="recent-uploads__error">{storageError}</p>
      </section>
    )
  }

  return (
    <section className={`recent-uploads recent-uploads--${variant}`} aria-labelledby={titleId}>
      <header>
        <div>
          <span className="eyebrow">Saved in this browser</span>
          <h2 id={titleId}>Recent uploads</h2>
        </div>
        <p>{variant === 'welcome' ? 'Reopen without finding the file' : 'Switch between exports'}</p>
      </header>

      {recentUploads.length ? (
        <ul className="recent-upload-list">
          {recentUploads.map((upload) => {
            const isCurrent = upload.id === currentUploadId
            const isOpening = upload.id === openingUploadId
            return (
              <li key={upload.id} className={`recent-upload${isCurrent ? ' is-current' : ''}`}>
                <div className="recent-upload__file">
                  <FileArchive size={18} aria-hidden="true" />
                  <div>
                    <strong title={upload.fileName}>{upload.fileName}</strong>
                    <span>
                      {formatLocalDateTime(upload.importedAt)} · {formatFileSize(upload.fileSize)} · {formatNumber(upload.fileCount)} {upload.fileCount === 1 ? 'file' : 'files'}
                    </span>
                  </div>
                </div>
                <div className="recent-upload__facts">
                  <span>{upload.firstEvent && upload.lastEvent ? `${formatDate(new Date(upload.firstEvent))} — ${formatDate(new Date(upload.lastEvent))}` : 'Dates unavailable'}</span>
                  <span>{formatNumber(upload.totalPlays)} plays · {formatDuration(upload.totalMs)}</span>
                </div>
                <div className="recent-upload__actions">
                  {isCurrent ? (
                    <span className="recent-upload__current">Open now</span>
                  ) : (
                    <button
                      type="button"
                      className="recent-upload__open"
                      disabled={isOpening || Boolean(openingUploadId)}
                      onClick={() => void openStoredUpload(upload.id)}
                    >
                      {isOpening ? <LoaderCircle size={14} className="welcome-spin" aria-hidden="true" /> : null}
                      {isOpening ? 'Opening…' : 'Open'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="recent-upload__remove"
                    onClick={() => void forgetStoredUpload(upload.id)}
                    aria-label={`Remove saved upload ${upload.fileName}`}
                    title="Remove this saved copy"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : null}

      {storageError ? <p className="recent-uploads__error" role="alert">{storageError}</p> : null}
      {recentUploads.length ? <p className="recent-uploads__note">Keeps your last {MAX_STORED_UPLOADS} exports on this device</p> : null}
    </section>
  )
}
