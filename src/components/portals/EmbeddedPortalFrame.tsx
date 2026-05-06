import type { SyntheticEvent } from 'react'

/**
 * Hosts a static portal bundle from `/public` (same-origin). The embedded document
 * must stay in a nested browsing context so existing portal JS/CSS keeps working unchanged.
 */
export function EmbeddedPortalFrame({
  src,
  title,
  frameKey,
  isUrdu,
  onError,
  loading = 'eager',
}: {
  src: string
  title: string
  frameKey: string
  isUrdu: boolean
  onError?: (e: SyntheticEvent<HTMLIFrameElement, Event>) => void
  /** `eager` avoids deferred iframe loads when a section mounts off-screen (portal sections). */
  loading?: 'eager' | 'lazy'
}) {
  const removeIframeStaticBackgroundImages = (iframe: HTMLIFrameElement, key: string) => {
    const targetKeys = new Set(['material-hubs', 'disaster-dashboard', 'pgbc', 'smart-construction'])
    if (!targetKeys.has(key)) return
    const doc = iframe.contentDocument
    if (!doc?.head) return
    const styleId = 'r360-portal-bg-image-override'
    if (doc.getElementById(styleId)) return
    const style = doc.createElement('style')
    style.id = styleId
    style.textContent = `
      html, body, #root {
        background-image: none !important;
        background-color: transparent !important;
      }
    `
    doc.head.appendChild(style)
  }

  return (
    <iframe
      key={`${frameKey}-portal-${src}`}
      lang={isUrdu ? 'ur' : 'en'}
      title={title}
      className="pgbc-portal-frame r360-embedded-portal-frame"
      data-r360-cms-portal="true"
      src={src}
      allow="autoplay; fullscreen; picture-in-picture"
      loading={loading}
      referrerPolicy="no-referrer"
      onLoad={(e) => {
        removeIframeStaticBackgroundImages(e.currentTarget, frameKey)
      }}
      onError={onError}
    />
  )
}
