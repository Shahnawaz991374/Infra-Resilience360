import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { uploadCmsUniversalMedia } from '../services/cmsUniversalUpload'
import { applyPayloadToElement, extractPayload, getBoundingRectInOuterViewport } from './universalDom'
import type { UniversalElementPayload } from './universalEditTypes'
import { useUniversalEdit } from './UniversalEditContext'
import { canEditElementText, getCmsType } from './cmsUiPolicy'
import './universalEdit.css'

function directVideoChild(el: HTMLElement): HTMLVideoElement | null {
  const v = el.querySelector(':scope > video')
  return v instanceof HTMLVideoElement ? v : null
}

export function UniversalEditorPanel({
  element,
  pageSlug,
  containingIframe,
  onClose,
}: {
  element: HTMLElement
  pageSlug: string
  containingIframe?: HTMLIFrameElement | null
  onClose: () => void
}) {
  const uni = useUniversalEdit()
  const id = element.getAttribute('data-cms-id') || 'unknown'
  const cmsType = getCmsType(element)
  const initial = useMemo(() => extractPayload(element), [element])
  const textEditable = canEditElementText(element)

  const [text, setText] = useState(initial.text ?? '')
  const [bg, setBg] = useState(initial.styles?.backgroundColor ?? '')
  const [fg, setFg] = useState(initial.styles?.color ?? '')
  const [opacity, setOpacity] = useState(parseFloat(initial.styles?.opacity ?? '1') || 1)
  const [radius, setRadius] = useState(initial.styles?.borderRadius ?? '')
  const [pad, setPad] = useState(initial.styles?.padding ?? '')
  const [mar, setMar] = useState(initial.styles?.margin ?? '')
  const [fontSize, setFontSize] = useState(initial.styles?.fontSize ?? '')
  const [width, setWidth] = useState(initial.styles?.width ?? '')
  const [height, setHeight] = useState(initial.styles?.height ?? '')
  const [bgImage, setBgImage] = useState(initial.styles?.backgroundImage ?? '')
  const [mediaSrc, setMediaSrc] = useState(initial.media?.src ?? '')
  const [bgVideoSrc, setBgVideoSrc] = useState(initial.media?.backgroundVideoSrc ?? '')
  const [pos, setPos] = useState({ left: 16, top: 80 })
  const [uploading, setUploading] = useState(false)

  const debounceRef = useRef<number | null>(null)

  useEffect(() => {
    const next = extractPayload(element)
    setText(next.text ?? '')
    setBg(next.styles?.backgroundColor ?? '')
    setFg(next.styles?.color ?? '')
    setOpacity(parseFloat(next.styles?.opacity ?? '1') || 1)
    setRadius(next.styles?.borderRadius ?? '')
    setPad(next.styles?.padding ?? '')
    setMar(next.styles?.margin ?? '')
    setFontSize(next.styles?.fontSize ?? '')
    setWidth(next.styles?.width ?? '')
    setHeight(next.styles?.height ?? '')
    setBgImage(next.styles?.backgroundImage ?? '')
    setMediaSrc(next.media?.src ?? '')
    setBgVideoSrc(next.media?.backgroundVideoSrc ?? '')
  }, [element])

  const buildPatch = useCallback((): UniversalElementPayload => {
    const styles: UniversalElementPayload['styles'] = {
      backgroundColor: bg || undefined,
      color: fg || undefined,
      opacity: String(opacity),
      borderRadius: radius || undefined,
      padding: pad || undefined,
      margin: mar || undefined,
      backgroundImage: bgImage || undefined,
      fontSize: fontSize || undefined,
      width: width || undefined,
      height: height || undefined,
    }
    const base: UniversalElementPayload = {
      cmsType,
      tag: element.tagName.toLowerCase(),
      styles,
    }

    const mediaPatch: UniversalElementPayload['media'] = {}
    if (cmsType === 'image' || cmsType === 'video' || cmsType === 'audio') {
      if (mediaSrc) mediaPatch.src = mediaSrc
    }
    if (
      cmsType === 'background' ||
      cmsType === 'card' ||
      cmsType === 'container' ||
      cmsType === 'section'
    ) {
      if (bgVideoSrc) mediaPatch.backgroundVideoSrc = bgVideoSrc
    }

    const hasMedia = Object.keys(mediaPatch).length > 0

    if (cmsType === 'text-static' && textEditable) {
      return { ...base, text, media: hasMedia ? mediaPatch : undefined }
    }
    if (cmsType === 'image' || cmsType === 'video' || cmsType === 'audio') {
      return { ...base, media: hasMedia ? mediaPatch : undefined }
    }
    return { ...base, media: hasMedia ? mediaPatch : undefined }
  }, [
    cmsType,
    element,
    text,
    textEditable,
    bg,
    fg,
    opacity,
    radius,
    pad,
    mar,
    fontSize,
    width,
    height,
    bgImage,
    mediaSrc,
    bgVideoSrc,
  ])

  const flushPatch = useCallback(() => {
    if (!uni || !id) return
    const patch = buildPatch()
    uni.patchElement(pageSlug, id, patch)
    applyPayloadToElement(element, patch)
  }, [uni, id, buildPatch, pageSlug, element])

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

  const hasBgVideoTarget = Boolean(directVideoChild(element))

  const onPickFile = async (f: File | undefined) => {
    if (!f) return
    setUploading(true)
    try {
      const url = await uploadCmsUniversalMedia(f, pageSlug)
      if (url) {
        setMediaSrc(url)
        if (cmsType === 'background' || cmsType === 'card' || cmsType === 'container' || cmsType === 'section') {
          const v = `url("${url}")`
          setBgImage(v)
          element.style.backgroundImage = v
        } else if (element instanceof HTMLImageElement || element instanceof HTMLVideoElement || element instanceof HTMLAudioElement) {
          element.src = url
        }
        scheduleFlush()
      }
    } catch {
      /* */
    } finally {
      setUploading(false)
    }
  }

  const onPickBgVideoFile = async (f: File | undefined) => {
    if (!f) return
    const fv = directVideoChild(element)
    if (!fv) return
    setUploading(true)
    try {
      const url = await uploadCmsUniversalMedia(f, pageSlug)
      if (url) {
        setBgVideoSrc(url)
        fv.src = url
        scheduleFlush()
      }
    } catch {
      /* */
    } finally {
      setUploading(false)
    }
  }

  const showBgFields =
    cmsType === 'background' ||
    cmsType === 'card' ||
    cmsType === 'container' ||
    cmsType === 'section'

  const panel = (
    <div
      className="r360-universal-editor"
      style={{ left: pos.left, top: pos.top }}
      role="dialog"
      aria-label="UI presentation editor"
      data-r360-admin-skip-capture="true"
    >
      <h4>
        UI edit · {cmsType || '?'} ({id.slice(0, 14)}…){containingIframe ? ' · iframe' : ''}
      </h4>
      <p className="r360-universal-editor-hint">Presentation only — styles and labels; no logic, routing, or data bindings.</p>

      {cmsType === 'text-static' && textEditable ?
        <label>
          Visible text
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

      {cmsType === 'text-static' && !textEditable ?
        <p className="r360-universal-editor-hint">Text has nested markup — only styles/media can be changed (structure preserved).</p>
      : null}

      {showBgFields ?
        <label>
          Background image (CSS / URL)
          <input
            type="text"
            value={bgImage.replace(/^url\(["']?|["']?\)$/g, '')}
            placeholder="url(...) or paste URL"
            onChange={(e) => {
              const v = e.target.value.trim()
              const full = v.startsWith('url(') ? v : v ? `url("${v}")` : ''
              setBgImage(full)
              element.style.backgroundImage = full || 'none'
              scheduleFlush()
            }}
          />
        </label>
      : null}

      {showBgFields && hasBgVideoTarget ?
        <>
          <label>
            Background video (direct child &lt;video&gt;)
            <input
              type="text"
              value={bgVideoSrc}
              placeholder="Video URL"
              onChange={(e) => {
                const v = e.target.value
                setBgVideoSrc(v)
                const fv = directVideoChild(element)
                if (fv) fv.src = v
                scheduleFlush()
              }}
            />
          </label>
          <label>
            Upload background video (S3)
            <input
              type="file"
              accept="video/*"
              disabled={uploading}
              onChange={(e) => void onPickBgVideoFile(e.target.files?.[0])}
            />
          </label>
        </>
      : null}

      {cmsType === 'image' || cmsType === 'video' || cmsType === 'audio' ?
        <label>
          Replace media (S3)
          <input
            type="file"
            accept={
              cmsType === 'image' ? 'image/*'
              : cmsType === 'video' ? 'video/*'
              : 'audio/*'
            }
            disabled={uploading}
            onChange={(e) => void onPickFile(e.target.files?.[0])}
          />
        </label>
      : null}

      {(cmsType === 'image' || cmsType === 'video' || cmsType === 'audio') && mediaSrc ?
        <label>
          Media URL
          <input
            type="text"
            value={mediaSrc}
            onChange={(e) => {
              setMediaSrc(e.target.value)
              if (element instanceof HTMLImageElement || element instanceof HTMLVideoElement || element instanceof HTMLAudioElement) {
                element.src = e.target.value
              }
              scheduleFlush()
            }}
          />
        </label>
      : null}

      <div className="row">
        <label>
          BG
          <input
            type="color"
            value={/^#/.test(bg) ? bg : '#000000'}
            onChange={(e) => {
              setBg(e.target.value)
              element.style.backgroundColor = e.target.value
              scheduleFlush()
            }}
          />
        </label>
        <label>
          Text color
          <input
            type="color"
            value={/^#/.test(fg) ? fg : '#ffffff'}
            onChange={(e) => {
              setFg(e.target.value)
              element.style.color = e.target.value
              scheduleFlush()
            }}
          />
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
        Font size
        <input
          type="text"
          value={fontSize}
          placeholder="e.g. 16px"
          onChange={(e) => {
            setFontSize(e.target.value)
            element.style.fontSize = e.target.value
            scheduleFlush()
          }}
        />
      </label>

      <label>
        Border radius
        <input
          type="text"
          value={radius}
          onChange={(e) => {
            setRadius(e.target.value)
            element.style.borderRadius = e.target.value
            scheduleFlush()
          }}
        />
      </label>
      <label>
        Padding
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
        Margin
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
      <div className="row">
        <label>
          Width
          <input
            type="text"
            value={width}
            placeholder="e.g. 100%"
            onChange={(e) => {
              setWidth(e.target.value)
              element.style.width = e.target.value
              scheduleFlush()
            }}
          />
        </label>
        <label>
          Height
          <input
            type="text"
            value={height}
            placeholder="e.g. auto"
            onChange={(e) => {
              setHeight(e.target.value)
              element.style.height = e.target.value
              scheduleFlush()
            }}
          />
        </label>
      </div>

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
