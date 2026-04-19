import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CMS_UPDATED_EVENT, getEditorUiKind, type EditorUiKind } from './cmsEditorScope'
import { postAdminPageConfig } from '../services/pageConfig'
import { uploadCmsUniversalMedia } from '../services/cmsUniversalUpload'
import { applyPayloadToElement, extractPayload, positionFixedEditorNearElement } from './universalDom'
import type { UniversalElementPayload } from './universalEditTypes'
import { useUniversalEdit } from './UniversalEditContext'
import { canEditElementText, getCmsType } from './cmsUiPolicy'
import './universalEdit.css'

function directVideoChild(el: HTMLElement): HTMLVideoElement | null {
  const v = el.querySelector(':scope > video')
  return v instanceof HTMLVideoElement ? v : null
}

function firstButtonIconImg(el: HTMLElement): HTMLImageElement | null {
  if (el.tagName !== 'BUTTON' && el.tagName !== 'A') return null
  const img = el.querySelector('img')
  return img instanceof HTMLImageElement ? img : null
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
  const uiKind: EditorUiKind = getEditorUiKind(element)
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
  const [iconSrc, setIconSrc] = useState(() => firstButtonIconImg(element)?.src ?? '')
  const [pos, setPos] = useState(() => positionFixedEditorNearElement(element))
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  const localDebounceRef = useRef<number | null>(null)
  const serverSaveRef = useRef<number | null>(null)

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
    setIconSrc(firstButtonIconImg(element)?.src ?? '')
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

  const schedulePersistServer = useCallback(() => {
    if (!uni) return
    if (serverSaveRef.current) window.clearTimeout(serverSaveRef.current)
    serverSaveRef.current = window.setTimeout(() => {
      serverSaveRef.current = null
      const map = uni.editedByPage[pageSlug]
      if (!map || Object.keys(map).length === 0) return
      setSaving(true)
      void (async () => {
        try {
          await postAdminPageConfig({ page: pageSlug, elements: map, updatedAt: null })
          window.dispatchEvent(new CustomEvent(CMS_UPDATED_EVENT, { detail: { page: pageSlug } }))
          try {
            const ch = new BroadcastChannel('r360-page-config')
            ch.postMessage({ type: 'updated', page: pageSlug })
            ch.close()
          } catch {
            /* */
          }
        } catch (e) {
          console.error('[CMS] auto-save failed', e)
        } finally {
          setSaving(false)
        }
      })()
    }, 500)
  }, [uni, pageSlug])

  const scheduleLocalFlush = useCallback(() => {
    if (localDebounceRef.current) window.clearTimeout(localDebounceRef.current)
    localDebounceRef.current = window.setTimeout(() => {
      localDebounceRef.current = null
      try {
        flushPatch()
        schedulePersistServer()
      } catch {
        /* */
      }
    }, 120)
  }, [flushPatch, schedulePersistServer])

  useEffect(() => {
    return () => {
      if (localDebounceRef.current) window.clearTimeout(localDebounceRef.current)
      if (serverSaveRef.current) window.clearTimeout(serverSaveRef.current)
    }
  }, [])

  useEffect(() => {
    const place = () => {
      setPos(positionFixedEditorNearElement(element))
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
  const iconImg = firstButtonIconImg(element)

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
        scheduleLocalFlush()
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
        scheduleLocalFlush()
      }
    } catch {
      /* */
    } finally {
      setUploading(false)
    }
  }

  const onPickIconFile = async (f: File | undefined) => {
    if (!f || !iconImg) return
    setUploading(true)
    try {
      const url = await uploadCmsUniversalMedia(f, pageSlug)
      if (url) {
        setIconSrc(url)
        iconImg.src = url
        scheduleLocalFlush()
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

  const showContainerChrome = uiKind === 'container' || uiKind === 'footer'
  const showButtonChrome = uiKind === 'button'
  const showParagraphChrome = uiKind === 'paragraph'
  const showMediaChrome = uiKind === 'media'

  const kindLabel =
    uiKind === 'footer' ? 'Footer'
    : uiKind === 'button' ? 'Button / link'
    : uiKind === 'paragraph' ? 'Text'
    : uiKind === 'media' ? 'Media'
    : 'Section / card'

  const panel = (
    <div
      className="r360-universal-editor"
      style={{ left: pos.left, top: pos.top }}
      role="dialog"
      aria-label="Inline UI editor"
      data-r360-admin-skip-capture="true"
    >
      <h4>
        {kindLabel}
        {saving ? <span className="r360-universal-editor-saving"> · Saving…</span> : null}
      </h4>
      <p className="r360-universal-editor-hint">
        This element only — {containingIframe ? 'iframe · ' : ''}
        {id.slice(0, 18)}…
      </p>

      {(showButtonChrome || showParagraphChrome) && textEditable ?
        <label>
          Text
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              element.innerText = e.target.value
              scheduleLocalFlush()
            }}
          />
        </label>
      : null}

      {(showButtonChrome || showParagraphChrome) && !textEditable ?
        <p className="r360-universal-editor-hint">Nested markup — adjust styles only.</p>
      : null}

      {showButtonChrome && iconImg ?
        <label>
          Icon image
          <input
            type="text"
            value={iconSrc}
            onChange={(e) => {
              const v = e.target.value
              setIconSrc(v)
              iconImg.src = v
              scheduleLocalFlush()
            }}
          />
          <input type="file" accept="image/*" disabled={uploading} onChange={(e) => void onPickIconFile(e.target.files?.[0])} />
        </label>
      : null}

      {(showContainerChrome || (showBgFields && !showMediaChrome)) && (uiKind !== 'button' || showBgFields) ?
        showBgFields || showContainerChrome ?
          <label>
            Background image (URL)
            <input
              type="text"
              value={bgImage.replace(/^url\(["']?|["']?\)$/g, '')}
              placeholder="url or paste path"
              onChange={(e) => {
                const v = e.target.value.trim()
                const full = v.startsWith('url(') ? v : v ? `url("${v}")` : ''
                setBgImage(full)
                element.style.backgroundImage = full || 'none'
                scheduleLocalFlush()
              }}
            />
          </label>
        : null
      : null}

      {(showContainerChrome || showBgFields) && hasBgVideoTarget ?
        <>
          <label>
            Background video (direct &lt;video&gt; child)
            <input
              type="text"
              value={bgVideoSrc}
              onChange={(e) => {
                const v = e.target.value
                setBgVideoSrc(v)
                const fv = directVideoChild(element)
                if (fv) fv.src = v
                scheduleLocalFlush()
              }}
            />
          </label>
          <label>
            Upload video
            <input type="file" accept="video/*" disabled={uploading} onChange={(e) => void onPickBgVideoFile(e.target.files?.[0])} />
          </label>
        </>
      : null}

      {showMediaChrome || cmsType === 'image' || cmsType === 'video' || cmsType === 'audio' ?
        <label>
          Replace file (S3)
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

      {(showMediaChrome || cmsType === 'image' || cmsType === 'video' || cmsType === 'audio') && mediaSrc ?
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
              scheduleLocalFlush()
            }}
          />
        </label>
      : null}

      <div className="row">
        {(showButtonChrome || showParagraphChrome || showContainerChrome || showMediaChrome) ?
          <label>
            BG
            <input
              type="color"
              value={/^#/.test(bg) ? bg : '#000000'}
              onChange={(e) => {
                setBg(e.target.value)
                element.style.backgroundColor = e.target.value
                scheduleLocalFlush()
              }}
            />
          </label>
        : null}
        {(showButtonChrome || showParagraphChrome || showContainerChrome) ?
          <label>
            Text color
            <input
              type="color"
              value={/^#/.test(fg) ? fg : '#ffffff'}
              onChange={(e) => {
                setFg(e.target.value)
                element.style.color = e.target.value
                scheduleLocalFlush()
              }}
            />
          </label>
        : null}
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
              scheduleLocalFlush()
            }}
          />
        </label>
      </div>

      {(showButtonChrome || showParagraphChrome) ?
        <label>
          Font size
          <input
            type="text"
            value={fontSize}
            placeholder="e.g. 16px"
            onChange={(e) => {
              setFontSize(e.target.value)
              element.style.fontSize = e.target.value
              scheduleLocalFlush()
            }}
          />
        </label>
      : null}

      <label>
        Border radius
        <input
          type="text"
          value={radius}
          onChange={(e) => {
            setRadius(e.target.value)
            element.style.borderRadius = e.target.value
            scheduleLocalFlush()
          }}
        />
      </label>

      {showContainerChrome ?
        <>
          <label>
            Padding
            <input
              type="text"
              value={pad}
              onChange={(e) => {
                setPad(e.target.value)
                element.style.padding = e.target.value
                scheduleLocalFlush()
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
                scheduleLocalFlush()
              }}
            />
          </label>
        </>
      : null}

      {showContainerChrome ?
        <div className="row">
          <label>
            Width
            <input
              type="text"
              value={width}
              onChange={(e) => {
                setWidth(e.target.value)
                element.style.width = e.target.value
                scheduleLocalFlush()
              }}
            />
          </label>
          <label>
            Height
            <input
              type="text"
              value={height}
              onChange={(e) => {
                setHeight(e.target.value)
                element.style.height = e.target.value
                scheduleLocalFlush()
              }}
            />
          </label>
        </div>
      : null}

      <div className="row" style={{ marginTop: 8 }}>
        <button
          type="button"
          className="primary"
          onClick={() => {
            flushPatch()
            schedulePersistServer()
            onClose()
          }}
        >
          Done
        </button>
      </div>
    </div>
  )

  return createPortal(panel, document.body)
}
