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
}: {
  src: string
  title: string
  frameKey: string
  isUrdu: boolean
  onError?: (e: SyntheticEvent<HTMLIFrameElement, Event>) => void
}) {
  return (
    <iframe
      key={`${frameKey}-portal-${src}`}
      lang={isUrdu ? 'ur' : 'en'}
      title={title}
      className="pgbc-portal-frame r360-embedded-portal-frame"
      data-r360-cms-portal="true"
      src={src}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={onError}
    />
  )
}
