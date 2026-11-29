import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import type { SessionAccess, TemporarySessionShare } from '../types/session'
import AboutControl, { PublicHeaderBrand } from './AboutControl'


export function formatRemainingLifetime(expiresAt: string, now = Date.now()) {
  const remainingMilliseconds = Date.parse(expiresAt) - now
  if (!Number.isFinite(remainingMilliseconds) || remainingMilliseconds <= 0) {
    return 'Expired'
  }
  const totalMinutes = Math.ceil(remainingMilliseconds / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes}m`
  return `${hours}h ${minutes}m`
}

function useRemainingLifetime(expiresAt: string) {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(interval)
  }, [expiresAt])

  return formatRemainingLifetime(expiresAt, now)
}

export function temporaryShareUrl(path: string, origin: string) {
  return new URL(path, `${origin.replace(/\/$/, '')}/`).toString()
}

export function formatAccessExpiry(
  expiresAt: string,
  locales?: Intl.LocalesArgument,
  timeZone?: string,
) {
  const expiry = new Date(expiresAt)
  if (!Number.isFinite(expiry.getTime())) return 'Unavailable'

  const timeZoneOption = timeZone ? { timeZone } : {}
  const date = new Intl.DateTimeFormat(locales, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...timeZoneOption,
  }).format(expiry)
  const time = new Intl.DateTimeFormat(locales, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...timeZoneOption,
  }).format(expiry)

  return `${date} · ${time}`
}

export function SessionViewerHeader() {
  return (
    <header className="app-header viewer-header">
      <PublicHeaderBrand />
      <AboutControl />
    </header>
  )
}

export function SessionSummaryHeading({
  access,
  identity,
  expiresAt,
  onShare,
}: {
  access: SessionAccess
  identity: string
  expiresAt: string
  onShare?: () => void
}) {
  return (
    <div className="session-summary__heading">
      <div className="session-summary__title">
        <span className="session-summary__kind">
          {access.kind === 'temporary' ? 'Shared Session' : 'Session'}
        </span>
        <h1 id="session-summary-heading">
          {identity}
        </h1>
        <p className="session-summary__availability">
          Available until {formatAccessExpiry(expiresAt)}
        </p>
      </div>
      {access.kind === 'original' && onShare && (
        <button className="session-share-button" type="button" onClick={onShare}>
          <svg
            className="session-share-button__icon"
            viewBox="0 0 16 16"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M1 1h6v6H1V1Zm2 2v2h2V3H3Zm6-2h6v6H9V1Zm2 2v2h2V3h-2ZM1 9h6v6H1V9Zm2 2v2h2v-2H3Zm6-2h2v2H9V9Zm4 0h2v4h-2V9Zm-4 4h4v2H9v-2Zm4 0h2v2h-2v-2Z" />
          </svg>
          <span>Share</span>
        </button>
      )}
    </div>
  )
}

export function SessionSharePanel({
  share,
  status,
  onClose,
  origin,
}: {
  share: TemporarySessionShare | null
  status: 'loading' | 'ready' | 'error'
  onClose: () => void
  origin: string
}) {
  const remaining = useRemainingLifetime(
    share?.expires_at ?? '1970-01-01T00:00:00Z',
  )
  const url = share ? temporaryShareUrl(share.path, origin) : null
  const [copyFeedback, setCopyFeedback] = useState('')
  const panelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const panel = panelRef.current
    panel?.querySelector<HTMLElement>('button')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'Tab' && panel) {
        const focusable = Array.from(panel.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'))
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    const onFocusIn = (event: FocusEvent) => {
      if (panel && event.target instanceof Node && !panel.contains(event.target)) {
        panel.querySelector<HTMLElement>('button:not([disabled])')?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('focusin', onFocusIn)
      trigger?.focus()
    }
  }, [])

  useEffect(() => setCopyFeedback(''), [url, status])

  async function copyLink() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopyFeedback('Link copied')
    } catch {
      setCopyFeedback('Unable to copy. Select the link to copy it.')
    }
  }

  return (
    <div className="share-panel-backdrop" role="presentation">
      <section
        ref={panelRef}
        className="share-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-panel-title"
      >
        <div className="share-panel__heading">
          <h2 id="share-panel-title">Share Session</h2>
          <button type="button" onClick={onClose} aria-label="Close share panel">×</button>
        </div>
        {status === 'loading' && <p aria-live="polite">Preparing temporary access…</p>}
        {status === 'error' && (
          <p role="alert">Unable to prepare temporary access. Please try again.</p>
        )}
        {status === 'ready' && share && url && (
          <>
            <div className="share-panel__qr" aria-label="Temporary Session access QR code">
              <QRCodeSVG value={url} size={256} level="M" marginSize={2} />
            </div>
            <p className="share-panel__instruction">Scan to open this Session</p>
            <p className="share-panel__url">{url}</p>
            <button className="share-panel__copy" type="button" onClick={() => void copyLink()}>
              Copy link
            </button>
            <p className="share-panel__copy-feedback" role="status">{copyFeedback}</p>
            <p className="share-panel__expiry">
              {remaining === 'Expired'
                ? 'Temporary access expired'
                : `Access expires in ${remaining}`}
            </p>
          </>
        )}
      </section>
    </div>
  )
}
