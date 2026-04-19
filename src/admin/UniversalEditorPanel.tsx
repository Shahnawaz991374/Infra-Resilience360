import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { uploadCmsUniversalMedia } from '../services/cmsUniversalUpload'
import { applyPayloadToElement, extractPayload, getBoundingRectInOuterViewport } from './universalDom'
import type { UniversalElementPayload } from './universalEditTypes'
import { useUniversalEdit } from './UniversalEditContext'
import './universalEdit.css'

export function UniversalEditorPanel({
  element,
  pageSlug,
  containingIframe,
  onClose,
}: {
  element: HTMLElement
  pageSlug: string
  /** When set, `element` lives in this same-origin iframe document. */
  containingIframe?: HTMLIFrameElement | null
  onClose: () => void
}) {
  const uni = useUniversalEdit()
  const id = element.getAttribute('data-cms-id') || 'unknown'
  const initial = useMemo(() => extractPayload(element), [element])

  const [text, setText] = useState(initial.text ?? '')
  const [bg, setBg] = useState(initial.styles?.backgroundColor ?? '')
  const [fg, setFg] = useState(initial.styles?.color ?? '')
  const [opacity, setOpacity] = useState(parseFloat(initial.styles?.opacity ?? '1') || 1)
  const [pad, setPad] = useState(initial.styles?.padding ?? '')
  const [mar, setMar] = useState(initial.styles?.margin ?? '')
  const [mediaSrc, setMediaSrc] = useState(initial.media?.src ?? '')
  const [pos, setPos] = useState({ left: 16, top: 80 })
  const [uploading, setUploading] = useState(false)

  const debounceRef = useRef<number | null>(null)

  const flushPatch = useCallback(() => {
    if (!uni || !id) return
    const patch: UniversalElementPayload = {
      text,
      styles: {
        backgroundColor: bg || undefined,
        color: fg || undefined,
        opacity: String(opacity),
        padding: pad || undefined,
        margin: mar || undefined,
      },
      media: mediaSrc ? { src: mediaSrc } : undefined,
      tag: element.tagName.toLowerCase(),
    }
    uni.patchElement(pageSlug, id, patch)
    applyPayloadToElement(element, patch)
  }, [uni, id, text, bg, fg, opacity, pad, mar, mediaSrc, pageSlug, element])

  const scheduleFlush = useCallback(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null
      try {
        flushPatch()
      } catch {
        /* */
      }
    }, 300)
  }, [flushPatch])

  useEffect(() => {
    const place = () => {
      const r = getBoundingRectInOuterViewport(element)
      let left = r.left
      let top = r.bottom + 8
      const w = 380
      if (left + w > window.innerWidth - 12) left = Math.max(8, window.innerWidth - w - 12)
      if (top + 400 > window.innerHeight) top = Math.max(72, r.top - 8 - 320)
      setPos({ left, top })
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [element])

  const onPickFile = async (f: File | undefined) => {
    if (!f) return
    setUploading(true)
    try {
      const url = await uploadCmsUniversalMedia(f, pageSlug)
      if (url) {
        setMediaSrc(url)
        if (element instanceof HTMLImageElement || element instanceof HTMLVideoElement) {
          element.src = url
        } else {
          element.style.backgroundImage = `url("${url}")`
        }
        scheduleFlush()
      }
    } catch {
      /* */
    } finally {
      setUploading(false)
    }
  }

  const panel = (
    <div
      className="r360-universal-editor"
      style={{ left: pos.left, top: pos.top }}
      role="dialog"
      aria-label="Universal editor"
      data-r360-admin-skip-capture="true"
    >
      <h4>
        Universal edit ({id.slice(0, 12)}…){containingIframe ? ' · iframe' : ''}
      </h4>
      {!(element instanceof HTMLImageElement) && !(element instanceof HTMLVideoElement) ?
        <label>
          Text
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              element.innerText = e.target.value
              scheduleFlush()
            }}
          />
        </label>
      : null}

      <div className="row">
        <label>
          BG
          <input type="color" value={/^#/.test(bg) ? bg : '#000000'} onChange={(e) => {
            setBg(e.target.value)
            element.style.backgroundColor = e.target.value
            scheduleFlush()
          }} />
        </label>
        <label>
          Text
          <input type="color" value={/^#/.test(fg) ? fg : '#ffffff'} onChange={(e) => {
            setFg(e.target.value)
            element.style.color = e.target.value
            scheduleFlush()
          }} />
        </label>
        <label>
          Opacity
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => {
              const v = Number(e.target.value)
              setOpacity(v)
              element.style.opacity = String(v)
              scheduleFlush()
            }}
          />
        </label>
      </div>

      <label>
        Padding (CSS)
        <input
          type="text"
          value={pad}
          onChange={(e) => {
            setPad(e.target.value)
            element.style.padding = e.target.value
            scheduleFlush()
          }}
        />
      </label>
      <label>
        Margin (CSS)
        <input
          type="text"
          value={mar}
          onChange={(e) => {
            setMar(e.target.value)
            element.style.margin = e.target.value
            scheduleFlush()
          }}
        />
      </label>

      <label>
        Replace image / video (S3)
        <input
          type="file"
          accept="image/*,video/*"
          disabled={uploading}
          onChange={(e) => void onPickFile(e.target.files?.[0])}
        />
      </label>
      {(element instanceof HTMLImageElement || element instanceof HTMLVideoElement) && mediaSrc ?
        <label>
          Media URL
          <input
            type="text"
            value={mediaSrc}
            onChange={(e) => {
              setMediaSrc(e.target.value)
              element.src = e.target.value
              scheduleFlush()
            }}
          />
        </label>
      : null}

      <div className="row" style={{ marginTop: 8 }}>
        <button type="button" className="secondary" onClick={onClose}>
          Close
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            flushPatch()
            onClose()
          }}
        >
          Apply
        </button>
      </div>
    </div>
  )

  return createPortal(panel, document.body)
}
