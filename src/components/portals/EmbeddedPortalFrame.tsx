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
  const injectIframeHostStyles = (iframe: HTMLIFrameElement, key: string) => {
    const targetKeys = new Set(['material-hubs', 'disaster-dashboard', 'pgbc', 'smart-construction'])
    if (!targetKeys.has(key)) return
    const doc = iframe.contentDocument
    if (!doc?.head) return
    const styleId = 'r360-portal-host-overrides'
    if (doc.getElementById(styleId)) return
    const style = doc.createElement('style')
    style.id = styleId
    style.textContent = `
      html, body, #root {
        background-image: none !important;
        background-color: transparent !important;
        overflow-x: hidden !important;
        max-width: 100% !important;
        width: 100% !important;
        box-sizing: border-box;
      }
      *, *::before, *::after {
        box-sizing: border-box;
      }
      img, video, iframe, table, svg, canvas {
        max-width: 100% !important;
      }
      input, select, textarea, button {
        max-width: 100%;
      }
      @media (max-width: 1023px) {
        body {
          overflow-x: hidden !important;
        }
        [class*="grid"],
        .grid {
          grid-template-columns: minmax(0, 1fr) !important;
        }
        .container,
        main,
        section,
        article {
          max-width: 100% !important;
          min-width: 0 !important;
          padding-left: max(12px, env(safe-area-inset-left, 0px));
          padding-right: max(12px, env(safe-area-inset-right, 0px));
        }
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
        injectIframeHostStyles(e.currentTarget, frameKey)
      }}
      onError={onError}
    />
  )
}
