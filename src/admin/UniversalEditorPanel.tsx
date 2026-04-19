import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CMS_UPDATED_EVENT, getEditorUiKind, type EditorUiKind } from './cmsEditorScope'
import { postAdminPageConfig } from '../services/pageConfig'
import { uploadCmsUniversalMedia } from '../services/cmsUniversalUpload'
import {
  applyPayloadToElement,
  cloneUniversalPayload,
  extractPayload,
  getBoundingRectInOuterViewport,
  positionFixedEditorNearElement,
} from './universalDom'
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

function parseHexColor(s: string): string | null {
  const t = s.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(t)) return t
  if (/^#[0-9a-fA-F]{3}$/.test(t)) {
    const r = t[1]
    const g = t[2]
    const b = t[3]
    return `#${r}${r}${g}${g}${b}${b}`
  }
  return null
}

function EditorResizeHandle({
  element,
  onSized,
}: {
  element: HTMLElement
  onSized: (width: string, height: string) => void
}) {
  const [pos, setPos] = useState({ left: 0, top: 0 })
  const dragRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null)

  useEffect(() => {
    const place = () => {
      const r = getBoundingRectInOuterViewport(element)
      setPos({ left: r.right - 14, top: r.bottom - 14 })
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [element])

  const onMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const r = getBoundingRectInOuterViewport(element)
    dragRef.current = { x: e.clientX, y: e.clientY, w: r.width, h: r.height }
    if (!element.style.position) element.style.position = 'relative'
    const onMove = (ev: MouseEvent) => {
      const d = dragRef.current
      if (!d) return
      ev.preventDefault()
      const dx = ev.clientX - d.x
      const dy = ev.clientY - d.y
      const nw = Math.max(16, d.w + dx)
      const nh = Math.max(16, d.h + dy)
      const ws = `${Math.round(nw)}px`
      const hs = `${Math.round(nh)}px`
      element.style.width = ws
      element.style.height = hs
      onSized(ws, hs)
      const nr = getBoundingRectInOuterViewport(element)
      setPos({ left: nr.right - 14, top: nr.bottom - 14 })
    }
    const onUp = () => {
      dragRef.current = null
      document.removeEventListener('mousemove', onMove, true)
      document.removeEventListener('mouseup', onUp, true)
    }
    document.addEventListener('mousemove', onMove, true)
    document.addEventListener('mouseup', onUp, true)
  }

  return createPortal(
    <button
      type="button"
      className="r360-universal-resize-handle"
      aria-label="Resize"
      style={{ left: pos.left, top: pos.top }}
      data-r360-admin-skip-capture="true"
      onMouseDown={onMouseDown}
    />,
    document.body,
  )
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

  const openSnapshotRef = useRef<UniversalElementPayload | null>(null)
  const saveLockRef = useRef(false)

  const [text, setText] = useState(initial.text ?? '')
  const [bg, setBg] = useState(initial.styles?.backgroundColor ?? '')
  const [fg, setFg] = useState(initial.styles?.color ?? '')
  const [opacity, setOpacity] = useState(parseFloat(initial.styles?.opacity ?? '1') || 1)
  const [radius, setRadius] = useState(initial.styles?.borderRadius ?? '')
  const [pad, setPad] = useState(initial.styles?.padding ?? '')
  const [mar, setMar] = useState(initial.styles?.margin ?? '')
  const [fontSize, setFontSize] = useState(initial.styles?.fontSize ?? '')
  const [fontWeight, setFontWeight] = useState(initial.styles?.fontWeight ?? '')
  const [width, setWidth] = useState(initial.styles?.width ?? '')
  const [height, setHeight] = useState(initial.styles?.height ?? '')
  const [bgImage, setBgImage] = useState(initial.styles?.backgroundImage ?? '')
  const [bgGradient, setBgGradient] = useState(initial.styles?.background ?? '')
  const [boxShadow, setBoxShadow] = useState(initial.styles?.boxShadow ?? '')
  const [mediaSrc, setMediaSrc] = useState(initial.media?.src ?? '')
  const [bgVideoSrc, setBgVideoSrc] = useState(initial.media?.backgroundVideoSrc ?? '')
  const [iconSrc, setIconSrc] = useState(() => firstButtonIconImg(element)?.src ?? '')
  const [pos, setPos] = useState(() => positionFixedEditorNearElement(element))
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [inlineEditOn, setInlineEditOn] = useState(false)
  const [showResize, setShowResize] = useState(false)

  const localDebounceRef = useRef<number | null>(null)

  useEffect(() => {
    const snap = cloneUniversalPayload(extractPayload(element))
    openSnapshotRef.current = snap
  }, [element])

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
    setFontWeight(next.styles?.fontWeight ?? '')
    setWidth(next.styles?.width ?? '')
    setHeight(next.styles?.height ?? '')
    setBgImage(next.styles?.backgroundImage ?? '')
    setBgGradient(next.styles?.background ?? '')
    setBoxShadow(next.styles?.boxShadow ?? '')
    setMediaSrc(next.media?.src ?? '')
    setBgVideoSrc(next.media?.backgroundVideoSrc ?? '')
    setIconSrc(firstButtonIconImg(element)?.src ?? '')
    setInlineEditOn(false)
    setShowResize(false)
    try {
      element.contentEditable = 'false'
    } catch {
      /* */
    }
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
      background: bgGradient || undefined,
      fontSize: fontSize || undefined,
      fontWeight: fontWeight || undefined,
      width: width || undefined,
      height: height || undefined,
      boxShadow: boxShadow || undefined,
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
    fontWeight,
    width,
    height,
    bgImage,
    bgGradient,
    boxShadow,
    mediaSrc,
    bgVideoSrc,
  ])

  const flushPatch = useCallback(() => {
    if (!uni || !id) return
    const patch = buildPatch()
    uni.patchElement(pageSlug, id, patch)
    applyPayloadToElement(element, patch)
  }, [uni, id, buildPatch, pageSlug, element])

  useEffect(() => {
    if (!inlineEditOn || !textEditable) return
    try {
      element.contentEditable = 'true'
      element.focus()
    } catch {
      /* */
    }
    const onBlur = () => {
      try {
        const t = String(element.innerText ?? '')
        setText(t)
        if (uni && id && cmsType === 'text-static') {
          const patch = buildPatch()
          patch.text = t
          uni.patchElement(pageSlug, id, patch)
          applyPayloadToElement(element, patch)
        }
      } catch {
        /* */
      }
    }
    element.addEventListener('blur', onBlur)
    return () => {
      try {
        element.contentEditable = 'false'
      } catch {
        /* */
      }
      element.removeEventListener('blur', onBlur)
    }
  }, [inlineEditOn, textEditable, element, uni, id, cmsType, pageSlug, buildPatch])

  const scheduleLocalFlush = useCallback(() => {
    if (localDebounceRef.current) window.clearTimeout(localDebounceRef.current)
    localDebounceRef.current = window.setTimeout(() => {
      localDebounceRef.current = null
      try {
        flushPatch()
      } catch {
        /* */
      }
    }, 120)
  }, [flushPatch])

  useEffect(() => {
    return () => {
      if (localDebounceRef.current) window.clearTimeout(localDebounceRef.current)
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

  const handleRevert = useCallback(() => {
    const snap = openSnapshotRef.current
    if (!uni) {
      onClose()
      return
    }
    if (snap) {
      try {
        applyPayloadToElement(element, snap)
        uni.replaceElement(pageSlug, id, snap)
      } catch {
        /* */
      }
    }
    onClose()
  }, [uni, element, pageSlug, id, onClose])

  const handleSave = useCallback(async () => {
    if (!uni || saveLockRef.current) return
    const patch = buildPatch()
    applyPayloadToElement(element, patch)
    const prev = uni.editedByPage[pageSlug] ?? {}
    const elements = { ...prev, [id]: patch }
    saveLockRef.current = true
    setSaving(true)
    try {
      await postAdminPageConfig({ page: pageSlug, elements, updatedAt: null })
      uni.replaceElement(pageSlug, id, patch)
      openSnapshotRef.current = cloneUniversalPayload(patch)
      window.dispatchEvent(new CustomEvent(CMS_UPDATED_EVENT, { detail: { page: pageSlug } }))
      try {
        const ch = new BroadcastChannel('r360-page-config')
        ch.postMessage({ type: 'updated', page: pageSlug })
        ch.close()
      } catch {
        /* */
      }
      onClose()
    } catch (e) {
      console.error('[CMS] save failed', e)
      const snap = openSnapshotRef.current
      if (snap) {
        try {
          applyPayloadToElement(element, snap)
          uni.replaceElement(pageSlug, id, snap)
        } catch {
          /* */
        }
      }
    } finally {
      setSaving(false)
      saveLockRef.current = false
    }
  }, [uni, buildPatch, element, pageSlug, id, onClose])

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

  const iconImg = firstButtonIconImg(element)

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

  const hasBgVideoTarget = Boolean(directVideoChild(element))

  const onResizeSized = useCallback(
    (w: string, h: string) => {
      setWidth(w)
      setHeight(h)
      scheduleLocalFlush()
    },
    [scheduleLocalFlush],
  )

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

  const bgColorPicker = /^#/.test(bg) ? bg : '#000000'
  const fgColorPicker = /^#/.test(fg) ? fg : '#ffffff'

  const panel = (
    <div
      className="r360-universal-editor"
      style={{ left: pos.left, top: pos.top }}
      role="dialog"
      aria-label="Inline UI editor"
      data-r360-admin-skip-capture="true"
    >
      <div className="r360-universal-editor-header">
        <h4>
          {kindLabel}
          {saving ? <span className="r360-universal-editor-saving"> · Saving…</span> : null}
        </h4>
        <button type="button" className="r360-universal-editor-close" title="Close (keep unsaved preview)" onClick={onClose}>
          ×
        </button>
      </div>
      <p className="r360-universal-editor-hint">
        This element only — {containingIframe ? 'iframe · ' : ''}
        {id.slice(0, 18)}…
      </p>

      {(showButtonChrome || showParagraphChrome) && textEditable ?
        <label className="r360-universal-editor-inline-toggle">
          <input
            type="checkbox"
            checked={inlineEditOn}
            onChange={(e) => setInlineEditOn(e.target.checked)}
          />
          Edit text on page (inline)
        </label>
      : null}

      {(showButtonChrome || showParagraphChrome) && textEditable && !inlineEditOn ?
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

      {(showBgFields || showButtonChrome || showContainerChrome) ?
        <label>
          Gradient / background (CSS)
          <textarea
            placeholder='e.g. linear-gradient(135deg, #1c6ea4, #0d3d5c)'
            value={bgGradient}
            onChange={(e) => {
              const v = e.target.value
              setBgGradient(v)
              if (v.trim()) {
                element.style.background = v
              } else {
                element.style.background = ''
              }
              scheduleLocalFlush()
            }}
          />
        </label>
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
              value={bgColorPicker}
              onChange={(e) => {
                const v = e.target.value
                setBg(v)
                element.style.backgroundColor = v
                scheduleLocalFlush()
              }}
            />
            <input
              type="text"
              placeholder="#RRGGBB"
              aria-label="Background hex"
              className="r360-universal-editor-hex"
              value={bg}
              onChange={(e) => {
                const v = e.target.value
                setBg(v)
                const hx = parseHexColor(v)
                if (hx) {
                  element.style.backgroundColor = hx
                  scheduleLocalFlush()
                }
              }}
            />
          </label>
        : null}
        {(showButtonChrome || showParagraphChrome || showContainerChrome) ?
          <label>
            Text color
            <input
              type="color"
              value={fgColorPicker}
              onChange={(e) => {
                const v = e.target.value
                setFg(v)
                element.style.color = v
                scheduleLocalFlush()
              }}
            />
            <input
              type="text"
              placeholder="#RRGGBB"
              aria-label="Text color hex"
              className="r360-universal-editor-hex"
              value={fg}
              onChange={(e) => {
                const v = e.target.value
                setFg(v)
                const hx = parseHexColor(v)
                if (hx) {
                  element.style.color = hx
                  scheduleLocalFlush()
                }
              }}
            />
          </label>
        : null}
        <label>
          Opacity (RGBA A)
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
        <div className="row">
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
          <label>
            Weight
            <select
              value={fontWeight || ''}
              onChange={(e) => {
                const v = e.target.value
                setFontWeight(v)
                element.style.fontWeight = v || 'inherit'
                scheduleLocalFlush()
              }}
            >
              <option value="">Default</option>
              <option value="400">400</option>
              <option value="500">500</option>
              <option value="600">600</option>
              <option value="700">700</option>
            </select>
          </label>
        </div>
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

      {(showContainerChrome || showButtonChrome || showMediaChrome) ?
        <label>
          Shadow
          <input
            type="text"
            placeholder="e.g. 0 4px 12px rgba(0,0,0,0.25)"
            value={boxShadow}
            onChange={(e) => {
              const v = e.target.value
              setBoxShadow(v)
              element.style.boxShadow = v
              scheduleLocalFlush()
            }}
          />
        </label>
      : null}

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

      {(showContainerChrome || showMediaChrome) ?
        <label className="r360-universal-editor-inline-toggle">
          <input type="checkbox" checked={showResize} onChange={(e) => setShowResize(e.target.checked)} />
          Show resize handle
        </label>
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

      <div className="row r360-universal-editor-actions" style={{ marginTop: 8 }}>
        <button type="button" className="secondary" onClick={handleRevert}>
          Cancel
        </button>
        <button type="button" className="primary" disabled={saving || !uni} onClick={() => void handleSave()}>
          Save
        </button>
      </div>
    </div>
  )

  return (
    <>
      {createPortal(panel, document.body)}
      {showResize && (showContainerChrome || showMediaChrome) ?
        <EditorResizeHandle element={element} onSized={onResizeSized} />
      : null}
    </>
  )
}
