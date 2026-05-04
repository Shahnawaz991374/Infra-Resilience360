import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CMS_FLUSH_DRAFT_EVENT, getEditorUiKind, type EditorUiKind } from './cmsEditorScope'
import { uploadCmsUniversalMedia } from '../services/cmsUniversalUpload'
import { fetchMediaBySection, postAdminDeactivateMedia, postAdminRegisterMedia } from '../services/cmsMediaApi'
import {
  applyPayloadToElement,
  cloneUniversalPayload,
  cmsMediaPrimaryUrl,
  extractPayload,
  getBoundingRectInOuterViewport,
  positionFixedEditorNearElement,
} from './universalDom'
import type { UniversalElementPayload } from './universalEditTypes'
import { useUniversalEdit } from './UniversalEditContext'
import { migrateToBilingual, type BilingualOrString } from '../utils/bilingualText'
import { canEditElementText, getCmsType, isPortalCmsInput } from './cmsUiPolicy'
import {
  inferVisualElementEditorType,
  visualEditorTypeLabel,
} from './visualCms/visualElementTypes'
import {
  strictEditorShowContentTab,
  strictEditorShowLayoutTab,
  strictEditorShowMediaTab,
  strictHideLayoutStyleExtras,
  strictHideTypographyExtras,
  strictStyleFieldGate,
} from './visualCms/editorFieldGates'
import { sanitizePayloadForVisualType } from './visualCms/sanitizePayloadForVisualType'
import { ColorPicker } from '../components/ui/ColorPicker'
import type { CmsMediaLibraryItem, CmsMediaLibraryRowType } from '@/types/cmsMedia'
import type { MediaType } from '@/types/media'
import { fixApiUrl } from '../utils/fixApiUrl'
import './universalEdit.css'

type EditorTab = 'content' | 'style' | 'media' | 'layout'
type BgMediaMode = 'image' | 'video'
type MediaLibraryPickContext = 'element' | 'bg-image' | 'bg-video' | 'icon'

/** Module-level guards — compare string forms so TS does not treat `type` / `mediaType` as mutually exclusive. */
function cmsLibraryRowIsVideo(i: CmsMediaLibraryItem): boolean {
  const t = String(i?.type ?? '')
  const mt = String(i?.mediaType ?? '')
  return t === 'video' || mt === 'video' || (t === 'background' && mt === 'video')
}

function cmsLibraryRowIsImage(i: CmsMediaLibraryItem): boolean {
  const t = String(i?.type ?? '')
  const mt = String(i?.mediaType ?? '')
  return t === 'image' || mt === 'image' || (t === 'background' && mt === 'image')
}

function cmsLibraryRowIsPdf(i: CmsMediaLibraryItem): boolean {
  const t = String(i?.type ?? '')
  const mt = String(i?.mediaType ?? '')
  return t === 'pdf' || mt === 'pdf'
}

function cmsLibraryRowIsAudio(i: CmsMediaLibraryItem): boolean {
  const t = String(i?.type ?? '')
  const mt = String(i?.mediaType ?? '')
  return t === 'audio' || mt === 'audio'
}

function directVideoChild(el: HTMLElement): HTMLVideoElement | null {
  const v = el.querySelector(':scope > video')
  return v instanceof HTMLVideoElement ? v : null
}

function firstButtonIconImg(el: HTMLElement): HTMLImageElement | null {
  if (el.tagName !== 'BUTTON' && el.tagName !== 'A') return null
  const img = el.querySelector('img')
  return img instanceof HTMLImageElement ? img : null
}

function parseRadiusPx(r: string): number {
  const n = parseFloat(r)
  return Number.isFinite(n) ? Math.min(64, Math.max(0, n)) : 0
}

function parseBoxFour(v: string): { top: string; right: string; bottom: string; left: string } {
  const p = String(v || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (p.length === 0) return { top: '', right: '', bottom: '', left: '' }
  if (p.length === 1) return { top: p[0], right: p[0], bottom: p[0], left: p[0] }
  if (p.length === 2) return { top: p[0], right: p[1], bottom: p[0], left: p[1] }
  if (p.length === 3) return { top: p[0], right: p[1], bottom: p[2], left: p[1] }
  return { top: p[0], right: p[1], bottom: p[2], left: p[3] }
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
  uiLanguage,
  existingDraft,
  onClose,
}: {
  element: HTMLElement
  pageSlug: string
  containingIframe?: HTMLIFrameElement | null
  uiLanguage: 'en' | 'ur'
  existingDraft?: UniversalElementPayload | null
  onClose: () => void
}) {
  const uni = useUniversalEdit()
  const id = element.getAttribute('data-cms-id') || 'unknown'
  const pageSlugNorm = useMemo(
    () => pageSlug.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, ''),
    [pageSlug],
  )
  /** Learn & Train: card id from DOM — no manual typing (see App.tsx data-learn-card-id). */
  const learnCardMatchedId = useMemo(() => {
    if (pageSlugNorm !== 'learn') return null
    const host = element.closest?.('[data-learn-card-id]')
    return host instanceof HTMLElement ? String(host.getAttribute('data-learn-card-id') || '').trim() || null : null
  }, [element, pageSlugNorm])
  const cmsType = getCmsType(element)
  const uiKind: EditorUiKind = getEditorUiKind(element)
  const initial = useMemo(
    () => extractPayload(element, { existing: existingDraft ?? undefined, uiLang: uiLanguage }),
    [element, uiLanguage, id],
  )
  const textEditable = canEditElementText(element)

  const elTag = element.tagName.toLowerCase()
  const isPortalFormField = useMemo(() => isPortalCmsInput(element), [element])
  const showBgFields = cmsType === 'background'

  const openSnapshotRef = useRef<UniversalElementPayload | null>(null)
  const saveLockRef = useRef(false)

  const [activeTab, setActiveTab] = useState<EditorTab>('style')

  const [textEn, setTextEn] = useState(() => migrateToBilingual(initial.text).en)
  const [textUr, setTextUr] = useState(() => migrateToBilingual(initial.text).ur)
  const [bg, setBg] = useState(initial.styles?.backgroundColor ?? '')
  const [fg, setFg] = useState(initial.styles?.color ?? '')
  const [opacity, setOpacity] = useState(parseFloat(initial.styles?.opacity ?? '1') || 1)
  const [radius, setRadius] = useState(initial.styles?.borderRadius ?? '')
  const [pad, setPad] = useState(initial.styles?.padding ?? '')
  const [mar, setMar] = useState(initial.styles?.margin ?? '')
  const [fontSize, setFontSize] = useState(initial.styles?.fontSize ?? '')
  const [fontWeight, setFontWeight] = useState(initial.styles?.fontWeight ?? '')
  const [fontFamily, setFontFamily] = useState(initial.styles?.fontFamily ?? '')
  const [fontStyle, setFontStyle] = useState(initial.styles?.fontStyle ?? '')
  const [textDecoration, setTextDecoration] = useState(initial.styles?.textDecoration ?? '')
  const [textAlign, setTextAlign] = useState(initial.styles?.textAlign ?? '')
  const [lineHeight, setLineHeight] = useState(initial.styles?.lineHeight ?? '')
  const [letterSpacing, setLetterSpacing] = useState(initial.styles?.letterSpacing ?? '')
  const [textShadow, setTextShadow] = useState(initial.styles?.textShadow ?? '')
  const [backdropFilter, setBackdropFilter] = useState(initial.styles?.backdropFilter ?? '')
  const [border, setBorder] = useState(initial.styles?.border ?? '')
  const [width, setWidth] = useState(initial.styles?.width ?? '')
  const [height, setHeight] = useState(initial.styles?.height ?? '')
  const [bgGradient, setBgGradient] = useState(initial.styles?.background ?? '')
  const [boxShadow, setBoxShadow] = useState(initial.styles?.boxShadow ?? '')
  const [objectFit, setObjectFit] = useState(initial.styles?.objectFit ?? '')

  /** Raw S3 URL for &lt;img&gt;/&lt;video&gt;/&lt;audio&gt; */
  const [elementAssetUrl, setElementAssetUrl] = useState(
    cmsMediaPrimaryUrl(initial.media ?? undefined) ?? '',
  )
  /** Raw S3 URL for section/card background image */
  const [backgroundImageUrl, setBackgroundImageUrl] = useState(() => {
    if (elTag === 'button' || elTag === 'a') return ''
    if (cmsType === 'image' || cmsType === 'video' || cmsType === 'audio' || cmsType === 'pdf') return ''
    return cmsMediaPrimaryUrl(initial.media ?? undefined) ?? ''
  })
  const [backgroundVideoUrl, setBackgroundVideoUrl] = useState(initial.media?.backgroundVideoSrc ?? '')
  const [backgroundMode, setBackgroundMode] = useState<BgMediaMode>(
    initial.media?.backgroundVideoSrc ? 'video' : 'image',
  )
  const [iconAssetUrl, setIconAssetUrl] = useState(initial.media?.iconSrc ?? '')

  const [elementMediaRemoved, setElementMediaRemoved] = useState(initial.media === null)
  const [bgMediaRemoved, setBgMediaRemoved] = useState(initial.media === null)
  const [iconRemoved, setIconRemoved] = useState(initial.media === null)

  const [libraryPickContext, setLibraryPickContext] = useState<MediaLibraryPickContext | null>(null)
  const [mediaList, setMediaList] = useState<CmsMediaLibraryItem[]>([])
  const [mediaLibLoading, setMediaLibLoading] = useState(false)
  const [mediaLibError, setMediaLibError] = useState(false)
  const [elementMediaS3Key, setElementMediaS3Key] = useState(() => String(initial.media?.s3Key || '').trim())
  const [backgroundImageS3Key, setBackgroundImageS3Key] = useState('')
  const [backgroundVideoS3Key, setBackgroundVideoS3Key] = useState('')
  const [iconMediaS3Key, setIconMediaS3Key] = useState('')

  const elementFileInputRef = useRef<HTMLInputElement>(null)
  const bgImageFileInputRef = useRef<HTMLInputElement>(null)
  const bgVideoFileInputRef = useRef<HTMLInputElement>(null)
  const iconFileInputRef = useRef<HTMLInputElement>(null)

  const [pos, setPos] = useState(() => positionFixedEditorNearElement(element))
  const [uploading, setUploading] = useState(false)
  const [uploadKind, setUploadKind] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [isBgDropOver, setIsBgDropOver] = useState(false)
  const [inlineEditOn, setInlineEditOn] = useState(false)
  const [showResize, setShowResize] = useState(false)
  const [placeholderEn, setPlaceholderEn] = useState(() => migrateToBilingual(initial.placeholder).en)
  const [placeholderUr, setPlaceholderUr] = useState(() => migrateToBilingual(initial.placeholder).ur)

  const localDebounceRef = useRef<number | null>(null)

  const showContainerChrome = uiKind === 'container' || uiKind === 'footer'
  const showButtonChrome = uiKind === 'button'
  const showParagraphChrome = uiKind === 'paragraph'
  const showMediaChrome = uiKind === 'media'
  const isTagMedia = cmsType === 'image' || cmsType === 'video' || cmsType === 'audio' || cmsType === 'pdf'
  /** Background image/video on section/card-like blocks — not button/link or direct media tags. */
  const isSectionLikeBackground =
    !isTagMedia &&
    !showButtonChrome &&
    !showParagraphChrome &&
    !isPortalFormField &&
    (showContainerChrome || showBgFields) &&
    elTag !== 'button' &&
    elTag !== 'a'
  const effectiveCmsType = isSectionLikeBackground ? 'background' : cmsType
  const iconImg = firstButtonIconImg(element)

  const visualEditorType = useMemo(
    () =>
      inferVisualElementEditorType({
        uiKind,
        cmsType,
        isTagMedia,
        isSectionLikeBackground,
        isPortalFormField,
      }),
    [uiKind, cmsType, isTagMedia, isSectionLikeBackground, isPortalFormField],
  )
  const styleGate = useMemo(() => strictStyleFieldGate(visualEditorType), [visualEditorType])
  const hideTypographyExtras = useMemo(
    () => strictHideTypographyExtras(visualEditorType),
    [visualEditorType],
  )
  const hideLayoutStyleExtras = useMemo(
    () => strictHideLayoutStyleExtras(visualEditorType),
    [visualEditorType],
  )

  useEffect(() => {
    const snap = cloneUniversalPayload(
      extractPayload(element, { existing: existingDraft ?? undefined, uiLang: uiLanguage }),
    )
    openSnapshotRef.current = snap
  }, [element, uiLanguage, id])

  useEffect(() => {
    const next = extractPayload(element, { existing: existingDraft ?? undefined, uiLang: uiLanguage })
    const tx = migrateToBilingual(next.text)
    setTextEn(tx.en)
    setTextUr(tx.ur)
    const ph = migrateToBilingual(next.placeholder)
    setPlaceholderEn(ph.en)
    setPlaceholderUr(ph.ur)
    setBg(next.styles?.backgroundColor ?? '')
    setFg(next.styles?.color ?? '')
    setOpacity(parseFloat(next.styles?.opacity ?? '1') || 1)
    setRadius(next.styles?.borderRadius ?? '')
    setPad(next.styles?.padding ?? '')
    setMar(next.styles?.margin ?? '')
    setFontSize(next.styles?.fontSize ?? '')
    setFontWeight(next.styles?.fontWeight ?? '')
    setFontFamily(next.styles?.fontFamily ?? '')
    setFontStyle(next.styles?.fontStyle ?? '')
    setTextDecoration(next.styles?.textDecoration ?? '')
    setTextAlign(next.styles?.textAlign ?? '')
    setLineHeight(next.styles?.lineHeight ?? '')
    setLetterSpacing(next.styles?.letterSpacing ?? '')
    setTextShadow(next.styles?.textShadow ?? '')
    setBackdropFilter(next.styles?.backdropFilter ?? '')
    setBorder(next.styles?.border ?? '')
    setWidth(next.styles?.width ?? '')
    setHeight(next.styles?.height ?? '')
    setBgGradient(next.styles?.background ?? '')
    setBoxShadow(next.styles?.boxShadow ?? '')
    setObjectFit(next.styles?.objectFit ?? '')

    const m = next.media
    const primary = cmsMediaPrimaryUrl(m ?? undefined) ?? ''
    setElementAssetUrl(isTagMedia ? primary : '')
    setBackgroundImageUrl(isSectionLikeBackground ? primary : '')
    setBackgroundVideoUrl(m?.backgroundVideoSrc ?? '')
    setBackgroundMode(m?.backgroundVideoSrc ? 'video' : 'image')
    setIconAssetUrl(m?.iconSrc ?? '')

    setElementMediaS3Key(String(m?.s3Key || '').trim())
    setBackgroundImageS3Key(m?.backgroundVideoSrc ? '' : String(m?.s3Key || '').trim())
    setBackgroundVideoS3Key(m?.backgroundVideoSrc ? String(m?.s3Key || '').trim() : '')
    setIconMediaS3Key('')

    setElementMediaRemoved(m === null && isTagMedia)
    setBgMediaRemoved(m === null && isSectionLikeBackground)
    setIconRemoved(m === null && Boolean(iconImg))

    setInlineEditOn(false)
    setShowResize(false)
    setActiveTab(
      isPortalFormField ? 'content'
      : isTagMedia || isSectionLikeBackground ? 'media'
      : 'style',
    )
    try {
      element.contentEditable = 'false'
    } catch {
      /* */
    }
  }, [
    element,
    cmsType,
    isTagMedia,
    isSectionLikeBackground,
    iconImg,
    showButtonChrome,
    isPortalFormField,
    uiLanguage,
    id,
  ])

  useEffect(() => {
    if (!libraryPickContext) return
    let cancelled = false
    setMediaLibLoading(true)
    setMediaLibError(false)
    void fetchMediaBySection(pageSlugNorm)
      .then((rows) => {
        if (!cancelled) {
          console.log('MEDIA LOADED:', rows)
          setMediaList(rows)
        }
      })
      .catch((err) => {
        console.error('MEDIA LOAD FAILED:', err)
        if (!cancelled) setMediaLibError(true)
      })
      .finally(() => {
        if (!cancelled) setMediaLibLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [libraryPickContext, pageSlugNorm])

  const buildPatch = useCallback((): UniversalElementPayload => {
    const styles: UniversalElementPayload['styles'] = {
      backgroundColor: bg || undefined,
      color: fg || undefined,
      opacity: String(opacity),
      borderRadius: radius || undefined,
      padding: pad || undefined,
      margin: mar || undefined,
      background: bgGradient || undefined,
      fontSize: fontSize || undefined,
      fontWeight: fontWeight || undefined,
      fontFamily: fontFamily || undefined,
      fontStyle: fontStyle || undefined,
      textDecoration: textDecoration || undefined,
      textAlign: textAlign || undefined,
      lineHeight: lineHeight || undefined,
      letterSpacing: letterSpacing || undefined,
      textShadow: textShadow || undefined,
      backdropFilter: backdropFilter || undefined,
      border: border || undefined,
      width: width || undefined,
      height: height || undefined,
      boxShadow: boxShadow || undefined,
      objectFit: objectFit || undefined,
    }

    let media: UniversalElementPayload['media'] = undefined

    if (isTagMedia) {
      if (elementMediaRemoved) {
        media = null
      } else if (elementAssetUrl) {
        const t: NonNullable<UniversalElementPayload['media']>['type'] =
          cmsType === 'image' ? 'image'
          : cmsType === 'video' ? 'video'
          : cmsType === 'pdf' ? 'pdf'
          : 'audio'
        const u = elementAssetUrl.trim()
        media = {
          url: u,
          src: u,
          type: t,
          ...(elementMediaS3Key ? { s3Key: elementMediaS3Key } : {}),
        }
      }
    } else if (isSectionLikeBackground) {
      if (bgMediaRemoved) {
        media = null
        styles.backgroundImage = null
      } else {
        const m: NonNullable<Exclude<UniversalElementPayload['media'], null>> = {}
        if (backgroundMode === 'image' && backgroundImageUrl) {
          const u = backgroundImageUrl.trim()
          m.src = u
          m.url = u
          m.type = 'image'
          if (backgroundImageS3Key) m.s3Key = backgroundImageS3Key
          styles.backgroundImage = `url("${fixApiUrl(u) ?? u}")`
        } else {
          styles.backgroundImage = null
        }
        if (backgroundMode === 'video' && backgroundVideoUrl) {
          const u = backgroundVideoUrl.trim()
          m.backgroundVideoSrc = u
          m.url = u
          if (!m.type) m.type = 'video'
          if (backgroundVideoS3Key) m.s3Key = backgroundVideoS3Key
        }
        if (cmsMediaPrimaryUrl(m) || m.backgroundVideoSrc) {
          media = m
        }
      }
    }

    if (showButtonChrome && iconImg) {
      if (iconRemoved) {
        media = null
      } else if (iconAssetUrl) {
        const u = iconAssetUrl.trim()
        media = { iconSrc: u, url: u, src: u, type: 'image', ...(iconMediaS3Key ? { s3Key: iconMediaS3Key } : {}) }
      }
    }

    const base: UniversalElementPayload = {
      cmsType: effectiveCmsType,
      tag: element.tagName.toLowerCase(),
      styles,
      media,
    }

    if (cmsType === 'text-static' && (textEditable || isPortalFormField)) {
      return {
        ...base,
        text: { en: textEn, ur: textUr },
        ...(isPortalFormField ? { placeholder: { en: placeholderEn, ur: placeholderUr } } : {}),
      }
    }
    return base
  }, [
    bg,
    fg,
    opacity,
    radius,
    pad,
    mar,
    bgGradient,
    fontSize,
    fontWeight,
    fontFamily,
    fontStyle,
    textDecoration,
    textAlign,
    lineHeight,
    letterSpacing,
    textShadow,
    backdropFilter,
    border,
    width,
    height,
    boxShadow,
    objectFit,
    effectiveCmsType,
    element,
    textEn,
    textUr,
    textEditable,
    isPortalFormField,
    placeholderEn,
    placeholderUr,
    isTagMedia,
    elementMediaRemoved,
    elementAssetUrl,
    isSectionLikeBackground,
    bgMediaRemoved,
    backgroundImageUrl,
    backgroundVideoUrl,
    backgroundMode,
    showButtonChrome,
    iconImg,
    iconRemoved,
    iconAssetUrl,
    iconMediaS3Key,
    elementMediaS3Key,
    backgroundImageS3Key,
    backgroundVideoS3Key,
  ])

  const flushPatch = useCallback(() => {
    if (!uni || !id) return
    const raw = buildPatch()
    const patch = sanitizePayloadForVisualType(visualEditorType, raw, openSnapshotRef.current, {
      isPortalFormField,
    })
    uni.patchElement(pageSlug, id, patch)
    applyPayloadToElement(element, patch, uiLanguage)
  }, [uni, id, buildPatch, pageSlug, element, uiLanguage, visualEditorType, isPortalFormField])

  const patchTextAndSyncDom = useCallback(
    (partial: { en?: string; ur?: string }) => {
      if (!uni || !id) return
      uni.patchElement(pageSlug, id, { text: partial as BilingualOrString })
      const full = uni.getEditedSnapshot()[pageSlug]?.[id]
      if (full) applyPayloadToElement(element, full, uiLanguage)
    },
    [uni, id, pageSlug, element, uiLanguage],
  )

  const patchPlaceholderAndSyncDom = useCallback(
    (partial: { en?: string; ur?: string }) => {
      if (!uni || !id) return
      uni.patchElement(pageSlug, id, { placeholder: partial as BilingualOrString })
      const full = uni.getEditedSnapshot()[pageSlug]?.[id]
      if (full) applyPayloadToElement(element, full, uiLanguage)
    },
    [uni, id, pageSlug, element, uiLanguage],
  )

  useEffect(() => {
    if (isPortalFormField || !inlineEditOn || !textEditable) return
    try {
      element.contentEditable = 'true'
      element.focus()
    } catch {
      /* */
    }
    const onBlur = () => {
      try {
        const t = String(element.innerText ?? '')
        if (!uni || !id || cmsType !== 'text-static') return
        uni.patchElement(pageSlug, id, {
          text: (uiLanguage === 'ur' ? { ur: t } : { en: t }) as unknown as BilingualOrString,
        })
        const snap = uni.getEditedSnapshot()[pageSlug]?.[id]
        const m = migrateToBilingual(snap?.text)
        setTextEn(m.en)
        setTextUr(m.ur)
        if (snap) applyPayloadToElement(element, snap, uiLanguage)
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
  }, [inlineEditOn, textEditable, element, uni, id, cmsType, pageSlug, uiLanguage, isPortalFormField])

  const cancelDebouncedFlush = useCallback(() => {
    if (localDebounceRef.current !== null) {
      window.clearTimeout(localDebounceRef.current)
      localDebounceRef.current = null
    }
  }, [])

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
    const onFlushDraft = () => {
      try {
        flushPatch()
      } catch {
        /* keep save pipeline resilient */
      }
    }
    window.addEventListener(CMS_FLUSH_DRAFT_EVENT, onFlushDraft as EventListener)
    return () => window.removeEventListener(CMS_FLUSH_DRAFT_EVENT, onFlushDraft as EventListener)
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
        applyPayloadToElement(element, snap, uiLanguage)
        uni.replaceElement(pageSlug, id, snap)
      } catch {
        /* */
      }
    }
    onClose()
  }, [uni, element, pageSlug, id, onClose, uiLanguage])

  const handleSave = useCallback(() => {
    if (!uni || saveLockRef.current || uploading) return
    const raw = buildPatch()
    const patch = sanitizePayloadForVisualType(visualEditorType, raw, openSnapshotRef.current, {
      isPortalFormField,
    })
    saveLockRef.current = true
    try {
      applyPayloadToElement(element, patch, uiLanguage)
      uni.replaceElement(pageSlug, id, patch)
      openSnapshotRef.current = cloneUniversalPayload(patch)
      onClose()
    } finally {
      saveLockRef.current = false
    }
  }, [uni, buildPatch, element, pageSlug, id, onClose, uploading, uiLanguage, visualEditorType, isPortalFormField])

  const runUpload = async (
    file: File,
    label: string,
    registerOptions?: {
      type?: CmsMediaLibraryRowType
      mediaType?: MediaType
      isActive?: boolean
      matchedId?: string
    },
  ): Promise<{ url: string; s3Key?: string } | null> => {
    setUploading(true)
    setUploadKind(label)
    setUploadError('')
    try {
      const up = await uploadCmsUniversalMedia(file, pageSlug, registerOptions)
      if (!up?.url) {
        setUploadError(`Failed to upload ${label}. Please try again.`)
        return null
      }
      return { url: up.url, s3Key: up.s3Key }
    } catch (error) {
      const message = error instanceof Error ? error.message : `Failed to upload ${label}. Please try again.`
      setUploadError(message)
      return null
    } finally {
      setUploading(false)
      setUploadKind(null)
    }
  }

  const onUploadElementAsset = async (f: File | undefined) => {
    if (!f || !uni) return
    const isVideo = f.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(String(f.name || ''))
    let res: { url: string; s3Key?: string } | null = null
    if (pageSlugNorm === 'learn' && isVideo) {
      if (!learnCardMatchedId) {
        setUploadError(
          'Click inside a training card first — the video must be mapped to that card (matchedId).',
        )
        return
      }
      res = await runUpload(f, 'video', {
        type: 'video',
        mediaType: 'video',
        isActive: true,
        matchedId: learnCardMatchedId,
      })
    } else {
      res = await runUpload(f, 'asset')
    }
    if (!res?.url) return
    const url = res.url
    const displayUrl = fixApiUrl(url) ?? url
    cancelDebouncedFlush()
    setElementMediaRemoved(false)
    setElementAssetUrl(url)
    setElementMediaS3Key(String(res.s3Key || '').trim())
    if (element instanceof HTMLImageElement || element instanceof HTMLVideoElement || element instanceof HTMLAudioElement) {
      element.src = displayUrl
    } else if (element instanceof HTMLEmbedElement && cmsType === 'pdf') {
      element.src = displayUrl
      element.type = 'application/pdf'
    }
    const mt: NonNullable<UniversalElementPayload['media']>['type'] =
      cmsType === 'image' ? 'image'
      : cmsType === 'video' ? 'video'
      : cmsType === 'pdf' ? 'pdf'
      : 'audio'
    uni.patchElement(pageSlug, id, {
      cmsType: effectiveCmsType,
      tag: elTag,
      media: { url, src: url, type: mt, ...(res.s3Key ? { s3Key: res.s3Key } : {}) },
    })
    const snap = uni.getEditedSnapshot()[pageSlug]?.[id]
    if (snap) applyPayloadToElement(element, snap, uiLanguage)
  }

  const onUploadBackgroundImage = async (f: File | undefined) => {
    if (!f || !uni) return
    const res = await runUpload(f, 'background image', {
      type: 'background',
      mediaType: 'image',
      isActive: true,
    })
    if (!res?.url) return
    const url = res.url
    const displayUrl = fixApiUrl(url) ?? url
    cancelDebouncedFlush()
    setBackgroundMode('image')
    setBgMediaRemoved(false)
    setBackgroundImageUrl(url)
    setBackgroundImageS3Key(String(res.s3Key || '').trim())
    setBackgroundVideoUrl('')
    setBackgroundVideoS3Key('')
    element.style.backgroundImage = `url("${displayUrl}")`
    uni.patchElement(pageSlug, id, {
      cmsType: effectiveCmsType,
      tag: elTag,
      media: { url, src: url, type: 'image', ...(res.s3Key ? { s3Key: res.s3Key } : {}) },
      styles: { backgroundImage: `url("${displayUrl}")` },
    })
    const snap = uni.getEditedSnapshot()[pageSlug]?.[id]
    if (snap) applyPayloadToElement(element, snap, uiLanguage)
  }

  const onUploadBackgroundVideo = async (f: File | undefined) => {
    if (!f || !uni) return
    const res = await runUpload(f, 'background video', {
      type: 'background',
      mediaType: 'video',
      isActive: true,
    })
    if (!res?.url) return
    const url = res.url
    const displayUrl = fixApiUrl(url) ?? url
    cancelDebouncedFlush()
    setBackgroundMode('video')
    setBgMediaRemoved(false)
    setBackgroundImageUrl('')
    setBackgroundImageS3Key('')
    setBackgroundVideoUrl(url)
    setBackgroundVideoS3Key(String(res.s3Key || '').trim())
    const fv = directVideoChild(element)
    if (fv) {
      const source = fv.querySelector('source')
      if (source instanceof HTMLSourceElement) {
        source.src = displayUrl
        fv.load()
      } else {
        fv.src = displayUrl
      }
    }
    element.style.backgroundImage = 'none'
    uni.patchElement(pageSlug, id, {
      cmsType: effectiveCmsType,
      tag: elTag,
      media: {
        backgroundVideoSrc: url,
        url,
        type: 'video',
        ...(res.s3Key ? { s3Key: res.s3Key } : {}),
      },
      styles: { backgroundImage: null },
    })
    const snap = uni.getEditedSnapshot()[pageSlug]?.[id]
    if (snap) applyPayloadToElement(element, snap, uiLanguage)
  }

  const activateExistingBackground = useCallback(
    async (mode: BgMediaMode, url: string) => {
      if (!url) return
      const ok = await postAdminRegisterMedia({
        url,
        section: pageSlug,
        type: 'background',
        mediaType: mode,
        isActive: true,
      })
      if (ok) window.dispatchEvent(new Event('cms-updated'))
    },
    [pageSlug],
  )

  const validateBackgroundUploadFile = useCallback((file: File, mode: BgMediaMode) => {
    const name = String(file.name || '').toLowerCase()
    const mime = String(file.type || '').toLowerCase()
    if (mode === 'image') {
      return (
        mime.startsWith('image/') &&
        (name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.png') || name.endsWith('.webp'))
      )
    }
    return (
      mime.startsWith('video/') &&
      (name.endsWith('.mp4') || name.endsWith('.webm'))
    )
  }, [])

  const handleBackgroundDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      e.stopPropagation()
      setIsBgDropOver(false)
      if (uploading) return
      const file = e.dataTransfer?.files?.[0]
      if (!file || !validateBackgroundUploadFile(file, backgroundMode)) return
      if (backgroundMode === 'image') {
        void onUploadBackgroundImage(file)
        return
      }
      void onUploadBackgroundVideo(file)
    },
    [backgroundMode, onUploadBackgroundImage, onUploadBackgroundVideo, uploading, validateBackgroundUploadFile],
  )

  const onUploadIcon = async (f: File | undefined) => {
    if (!f || !iconImg || !uni) return
    const res = await runUpload(f, 'icon')
    if (!res?.url) return
    const url = res.url
    const displayUrl = fixApiUrl(url) ?? url
    cancelDebouncedFlush()
    setIconRemoved(false)
    setIconAssetUrl(url)
    setIconMediaS3Key(String(res.s3Key || '').trim())
    iconImg.src = displayUrl
    uni.patchElement(pageSlug, id, {
      cmsType: effectiveCmsType,
      tag: elTag,
      media: { iconSrc: url, url, src: url, type: 'image', ...(res.s3Key ? { s3Key: res.s3Key } : {}) },
    })
    const snap = uni.getEditedSnapshot()[pageSlug]?.[id]
    if (snap) applyPayloadToElement(element, snap, uiLanguage)
  }

  const removeElementMedia = () => {
    if (!uni) return
    cancelDebouncedFlush()
    setElementMediaRemoved(true)
    setElementAssetUrl('')
    setElementMediaS3Key('')
    if (element instanceof HTMLImageElement || element instanceof HTMLVideoElement || element instanceof HTMLAudioElement) {
      element.removeAttribute('src')
    } else if (element instanceof HTMLEmbedElement) {
      element.removeAttribute('src')
    }
    uni.patchElement(pageSlug, id, { media: null })
    applyPayloadToElement(
      element,
      extractPayload(element, {
        existing: uni.getEditedSnapshot()[pageSlug]?.[id],
        uiLang: uiLanguage,
      }),
      uiLanguage,
    )
  }

  const removeBackgroundMedia = () => {
    if (!uni) return
    const imageUrl = backgroundImageUrl
    const videoUrl = backgroundVideoUrl
    const section = pageSlug
    cancelDebouncedFlush()
    setBgMediaRemoved(true)
    setBackgroundImageUrl('')
    setBackgroundVideoUrl('')
    setBackgroundImageS3Key('')
    setBackgroundVideoS3Key('')
    setBackgroundMode('image')
    element.style.backgroundImage = 'none'
    const fv = directVideoChild(element)
    if (fv) fv.removeAttribute('src')
    uni.patchElement(pageSlug, id, {
      media: null,
      styles: { backgroundImage: null },
    })
    applyPayloadToElement(
      element,
      extractPayload(element, {
        existing: uni.getEditedSnapshot()[pageSlug]?.[id],
        uiLang: uiLanguage,
      }),
      uiLanguage,
    )
    void (async () => {
      const requests: Promise<boolean>[] = []
      if (imageUrl) {
        requests.push(
          postAdminDeactivateMedia({
            section,
            type: 'background',
            mediaType: 'image',
            url: imageUrl,
          }),
        )
      }
      if (videoUrl) {
        requests.push(
          postAdminDeactivateMedia({
            section,
            type: 'background',
            mediaType: 'video',
            url: videoUrl,
          }),
        )
      }
      if (requests.length === 0) {
        requests.push(postAdminDeactivateMedia({ section, type: 'background' }))
      }
      await Promise.all(requests)
      window.dispatchEvent(new Event('cms-updated'))
    })()
  }

  const removeIcon = () => {
    if (!iconImg || !uni) return
    cancelDebouncedFlush()
    setIconRemoved(true)
    setIconAssetUrl('')
    setIconMediaS3Key('')
    iconImg.removeAttribute('src')
    uni.patchElement(pageSlug, id, { media: null })
    applyPayloadToElement(
      element,
      extractPayload(element, {
        existing: uni.getEditedSnapshot()[pageSlug]?.[id],
        uiLang: uiLanguage,
      }),
      uiLanguage,
    )
  }

  const onResizeSized = useCallback(
    (w: string, h: string) => {
      setWidth(w)
      setHeight(h)
      scheduleLocalFlush()
    },
    [scheduleLocalFlush],
  )

  const kindLabel = `${visualEditorTypeLabel(visualEditorType)} · ${
    uiKind === 'footer' ? 'Footer'
    : uiKind === 'button' ? 'Button / link'
    : uiKind === 'paragraph' ? 'Text'
    : uiKind === 'media' ? 'Media'
    : 'Section / card'
  }`

  const bgColorPicker = /^#/.test(bg) ? bg : '#000000'
  const fgColorPicker = /^#/.test(fg) ? fg : '#ffffff'
  const radiusPx = parseRadiusPx(radius)
  const padParts = useMemo(() => parseBoxFour(pad), [pad])
  const marParts = useMemo(() => parseBoxFour(mar), [mar])

  const setPaddingSide = (side: 'top' | 'right' | 'bottom' | 'left', value: string) => {
    const next = { ...padParts, [side]: value }
    const joined = [next.top, next.right, next.bottom, next.left].map((x) => x || '0px').join(' ')
    setPad(joined)
    element.style.padding = joined
    scheduleLocalFlush()
  }

  const setMarginSide = (side: 'top' | 'right' | 'bottom' | 'left', value: string) => {
    const next = { ...marParts, [side]: value }
    const joined = [next.top, next.right, next.bottom, next.left].map((x) => x || '0px').join(' ')
    setMar(joined)
    element.style.margin = joined
    scheduleLocalFlush()
  }

  const tabs: { id: EditorTab; label: string }[] = [
    { id: 'content', label: 'Content' },
    { id: 'style', label: 'Style' },
    { id: 'media', label: 'Media' },
    { id: 'layout', label: 'Layout' },
  ]

  const showContentTab =
    strictEditorShowContentTab(visualEditorType, isPortalFormField) &&
    (showButtonChrome || showParagraphChrome || isPortalFormField)
  const showMediaTab =
    strictEditorShowMediaTab(visualEditorType) && (isTagMedia || isSectionLikeBackground)

  const mediaForLibraryPicker = useMemo(() => {
    const raw = mediaList.filter((i) => i.isActive !== false && String(i.url || '').trim())
    if (!libraryPickContext) return []
    const learnCardVideo =
      pageSlugNorm === 'learn' &&
      libraryPickContext === 'element' &&
      cmsType === 'video' &&
      Boolean(learnCardMatchedId)
    if (learnCardVideo && learnCardMatchedId) {
      const mid = learnCardMatchedId.toLowerCase()
      return raw.filter((i) => {
        const cat = String(i.matchedId || i.folder || '').toLowerCase()
        return cmsLibraryRowIsVideo(i) && cat === mid
      })
    }
    switch (libraryPickContext) {
      case 'element':
        if (cmsType === 'video') return raw.filter(cmsLibraryRowIsVideo)
        if (cmsType === 'image') return raw.filter(cmsLibraryRowIsImage)
        if (cmsType === 'audio') return raw.filter(cmsLibraryRowIsAudio)
        if (cmsType === 'pdf') return raw.filter(cmsLibraryRowIsPdf)
        return raw
      case 'bg-image':
        return raw.filter(cmsLibraryRowIsImage)
      case 'bg-video':
        return raw.filter(cmsLibraryRowIsVideo)
      case 'icon':
        return raw.filter(cmsLibraryRowIsImage)
      default:
        return raw
    }
  }, [mediaList, libraryPickContext, pageSlugNorm, cmsType, learnCardMatchedId])

  const applyLibrarySelection = useCallback(
    (item: CmsMediaLibraryItem) => {
      const rawUrl = String(item.url || '').trim()
      if (!rawUrl) {
        console.error('Invalid media (no URL):', item)
        return
      }
      if (!uni || !libraryPickContext) return
      const displayUrl = fixApiUrl(rawUrl) ?? rawUrl
      const sk = String(item.s3Key || '').trim()
      const mt = item.type || item.mediaType || 'other'
      cancelDebouncedFlush()
      const ctx = libraryPickContext
      if (ctx === 'element') {
        setElementMediaRemoved(false)
        setElementAssetUrl(rawUrl)
        setElementMediaS3Key(sk)
        if (element instanceof HTMLImageElement || element instanceof HTMLVideoElement || element instanceof HTMLAudioElement) {
          element.src = displayUrl
        } else if (element instanceof HTMLEmbedElement && cmsType === 'pdf') {
          element.src = displayUrl
          element.type = 'application/pdf'
        }
        const tagMt: NonNullable<UniversalElementPayload['media']>['type'] =
          cmsType === 'image' ? 'image'
          : cmsType === 'video' ? 'video'
          : cmsType === 'pdf' ? 'pdf'
          : 'audio'
        uni.patchElement(pageSlug, id, {
          cmsType: effectiveCmsType,
          tag: elTag,
          media: { url: rawUrl, src: rawUrl, type: tagMt, ...(sk ? { s3Key: sk } : {}) },
        })
        const snap = uni.getEditedSnapshot()[pageSlug]?.[id]
        if (snap) applyPayloadToElement(element, snap, uiLanguage)
      } else if (ctx === 'bg-image') {
        setBackgroundMode('image')
        setBgMediaRemoved(false)
        setBackgroundImageUrl(rawUrl)
        setBackgroundImageS3Key(sk)
        setBackgroundVideoUrl('')
        setBackgroundVideoS3Key('')
        element.style.backgroundImage = `url("${displayUrl}")`
        uni.patchElement(pageSlug, id, {
          cmsType: effectiveCmsType,
          tag: elTag,
          media: { url: rawUrl, src: rawUrl, type: 'image', ...(sk ? { s3Key: sk } : {}) },
          styles: { backgroundImage: `url("${displayUrl}")` },
        })
        const snap = uni.getEditedSnapshot()[pageSlug]?.[id]
        if (snap) applyPayloadToElement(element, snap, uiLanguage)
      } else if (ctx === 'bg-video') {
        setBackgroundMode('video')
        setBgMediaRemoved(false)
        setBackgroundImageUrl('')
        setBackgroundImageS3Key('')
        setBackgroundVideoUrl(rawUrl)
        setBackgroundVideoS3Key(sk)
        element.style.backgroundImage = 'none'
        const fv = directVideoChild(element)
        if (fv) {
          const source = fv.querySelector('source')
          if (source instanceof HTMLSourceElement) {
            source.src = displayUrl
            fv.load()
          } else {
            fv.src = displayUrl
          }
        }
        uni.patchElement(pageSlug, id, {
          cmsType: effectiveCmsType,
          tag: elTag,
          media: {
            backgroundVideoSrc: rawUrl,
            url: rawUrl,
            type: 'video',
            ...(sk ? { s3Key: sk } : {}),
          },
          styles: { backgroundImage: null },
        })
        const snap = uni.getEditedSnapshot()[pageSlug]?.[id]
        if (snap) applyPayloadToElement(element, snap, uiLanguage)
      } else if (ctx === 'icon' && iconImg) {
        setIconRemoved(false)
        setIconAssetUrl(rawUrl)
        setIconMediaS3Key(sk)
        iconImg.src = displayUrl
        uni.patchElement(pageSlug, id, {
          cmsType: effectiveCmsType,
          tag: elTag,
          media: { iconSrc: rawUrl, url: rawUrl, src: rawUrl, type: 'image', ...(sk ? { s3Key: sk } : {}) },
        })
        const snap = uni.getEditedSnapshot()[pageSlug]?.[id]
        if (snap) applyPayloadToElement(element, snap, uiLanguage)
      }
      console.log('SELECTED MEDIA:', rawUrl, mt)
      setLibraryPickContext(null)
    },
    [
      uni,
      libraryPickContext,
      cancelDebouncedFlush,
      element,
      cmsType,
      pageSlug,
      id,
      effectiveCmsType,
      elTag,
      uiLanguage,
      iconImg,
    ],
  )

  const mediaStatus = (): string => {
    if (isTagMedia) {
      if (elementMediaRemoved || !elementAssetUrl) return 'No media'
      if (cmsType === 'video') return 'Video active'
      if (cmsType === 'audio') return 'Audio active'
      if (cmsType === 'pdf') return 'PDF active'
      return 'Image active'
    }
    if (isSectionLikeBackground) {
      if (bgMediaRemoved || (!backgroundImageUrl && !backgroundVideoUrl)) return 'No media'
      if (backgroundVideoUrl) return 'Video active'
      return 'Image active'
    }
    if (showButtonChrome && iconImg) {
      if (iconRemoved || !iconAssetUrl) return 'No icon'
      return 'Icon active'
    }
    return ''
  }

  const activeBackgroundLabel =
    isSectionLikeBackground ?
      bgMediaRemoved || (!backgroundImageUrl && !backgroundVideoUrl) ? 'None'
      : backgroundMode === 'video' && backgroundVideoUrl ? 'Video'
      : backgroundImageUrl ? 'Image'
      : backgroundVideoUrl ? 'Video'
      : 'None'
    : 'None'

  const renderMediaPreview = () => {
    const previewSrc = (u: string) => fixApiUrl(u) ?? u
    if (isTagMedia) {
      if (elementMediaRemoved || !elementAssetUrl) {
        return <div className="r360-cms-media-empty">No media uploaded</div>
      }
      if (cmsType === 'image') {
        return <img className="r360-cms-media-preview" src={previewSrc(elementAssetUrl)} alt="" />
      }
      if (cmsType === 'video') {
        const vs = previewSrc(elementAssetUrl)
        return (
          <video
            className="r360-cms-media-preview"
            src={vs}
            controls
            preload="metadata"
            playsInline
            muted
            style={{ width: '100%' }}
            onError={(e) => console.error('VIDEO PLAY ERROR:', elementAssetUrl, e)}
          />
        )
      }
      if (cmsType === 'pdf') {
        return (
          <embed
            className="r360-cms-media-preview"
            type="application/pdf"
            src={previewSrc(elementAssetUrl)}
            title="PDF preview"
          />
        )
      }
      return <div className="r360-cms-media-audio">Audio file attached</div>
    }
    if (isSectionLikeBackground) {
      if (bgMediaRemoved || (!backgroundImageUrl && !backgroundVideoUrl)) {
        return <div className="r360-cms-media-empty">No media uploaded</div>
      }
      if (backgroundMode === 'video' && backgroundVideoUrl) {
        const vs = previewSrc(backgroundVideoUrl)
        return (
          <video
            className="r360-cms-media-preview"
            src={vs}
            controls
            preload="metadata"
            playsInline
            muted
            style={{ width: '100%' }}
            onError={(e) => console.error('VIDEO PLAY ERROR:', backgroundVideoUrl, e)}
          />
        )
      }
      if (backgroundMode === 'image' && backgroundImageUrl) {
        return <img className="r360-cms-media-preview" src={previewSrc(backgroundImageUrl)} alt="" />
      }
    }
    if (showButtonChrome && iconImg) {
      if (iconRemoved || !iconAssetUrl) {
        return <div className="r360-cms-media-empty">No icon image</div>
      }
      return (
        <img
          className="r360-cms-media-preview r360-cms-media-preview--icon"
          src={previewSrc(iconAssetUrl)}
          alt=""
        />
      )
    }
    return <div className="r360-cms-media-empty">No media for this element</div>
  }

  const panel = (
    <div
      className="r360-universal-editor r360-universal-editor--structured"
      style={{ left: pos.left, top: pos.top }}
      role="dialog"
      aria-label="Visual editor"
      data-r360-admin-skip-capture="true"
    >
      <div className="r360-universal-editor-header">
        <div>
          <h4 className="r360-universal-editor-title">Edit element</h4>
          <p className="r360-universal-editor-sub">{kindLabel}</p>
        </div>
        <button type="button" className="r360-universal-editor-close" title="Close (keep preview)" onClick={onClose}>
          ×
        </button>
      </div>
      <p className="r360-universal-editor-hint">
        {containingIframe ? 'Iframe · ' : ''}
        {id.slice(0, 20)}…
      </p>

      <div className="r360-cms-tabs" role="tablist">
        {tabs.map((t) => {
          if (t.id === 'content' && !showContentTab) return null
          if (t.id === 'media' && !showMediaTab) return null
          if (t.id === 'layout' && !strictEditorShowLayoutTab(visualEditorType)) return null
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              className={activeTab === t.id ? 'r360-cms-tab active' : 'r360-cms-tab'}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div className="r360-cms-tab-panel">
        {activeTab === 'content' && showContentTab ?
          <>
            {isPortalFormField ?
              <>
                <label>
                  English — field value
                  <textarea
                    value={textEn}
                    rows={2}
                    dir="ltr"
                    onChange={(e) => {
                      const v = e.target.value
                      setTextEn(v)
                      patchTextAndSyncDom({ en: v })
                    }}
                  />
                </label>
                <label>
                  Urdu — field value
                  <textarea
                    className="r360-cms-urdu-input"
                    value={textUr}
                    rows={2}
                    dir="rtl"
                    onChange={(e) => {
                      const v = e.target.value
                      setTextUr(v)
                      patchTextAndSyncDom({ ur: v })
                    }}
                  />
                </label>
                <label>
                  English — placeholder
                  <textarea
                    value={placeholderEn}
                    rows={2}
                    dir="ltr"
                    onChange={(e) => {
                      const v = e.target.value
                      setPlaceholderEn(v)
                      patchPlaceholderAndSyncDom({ en: v })
                    }}
                  />
                </label>
                <label>
                  Urdu — placeholder
                  <textarea
                    className="r360-cms-urdu-input"
                    value={placeholderUr}
                    rows={2}
                    dir="rtl"
                    onChange={(e) => {
                      const v = e.target.value
                      setPlaceholderUr(v)
                      patchPlaceholderAndSyncDom({ ur: v })
                    }}
                  />
                </label>
              </>
            : null}
            {!isPortalFormField && (showButtonChrome || showParagraphChrome) && textEditable ?
              <label className="r360-universal-editor-inline-toggle">
                <input
                  type="checkbox"
                  checked={inlineEditOn}
                  onChange={(e) => setInlineEditOn(e.target.checked)}
                />
                Edit text on page
              </label>
            : null}
            {!isPortalFormField && (showButtonChrome || showParagraphChrome) && textEditable && !inlineEditOn ?
              <>
                <label>
                  English
                  <textarea
                    value={textEn}
                    dir="ltr"
                    onChange={(e) => {
                      const v = e.target.value
                      setTextEn(v)
                      patchTextAndSyncDom({ en: v })
                    }}
                  />
                </label>
                <label>
                  Urdu
                  <textarea
                    className="r360-cms-urdu-input"
                    value={textUr}
                    dir="rtl"
                    onChange={(e) => {
                      const v = e.target.value
                      setTextUr(v)
                      patchTextAndSyncDom({ ur: v })
                    }}
                  />
                </label>
              </>
            : null}
            {!isPortalFormField && (showButtonChrome || showParagraphChrome) && !textEditable ?
              <p className="r360-universal-editor-hint">Nested markup — use Style for appearance.</p>
            : null}
            {showButtonChrome && iconImg ?
              <div className="r360-cms-media-block" style={{ marginTop: 12 }}>
                <div className="r360-cms-media-label">Button icon</div>
                <div className="r360-cms-media-preview-wrap">
                  {iconAssetUrl && !iconRemoved ?
                    <img src={fixApiUrl(iconAssetUrl) ?? iconAssetUrl} alt="" style={{ maxWidth: '100%', maxHeight: 120 }} />
                  : <p className="r360-universal-editor-hint">No icon</p>}
                </div>
                <div className="r360-cms-media-actions">
                  <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap' }}>
                    <button type="button" disabled={uploading} onClick={() => iconFileInputRef.current?.click()}>
                      Upload New
                    </button>
                    <button type="button" disabled={uploading} onClick={() => setLibraryPickContext('icon')}>
                      Select Existing
                    </button>
                  </div>
                  <input
                    ref={iconFileInputRef}
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    className="r360-cms-file-input"
                    style={{ display: 'none' }}
                    aria-hidden
                    onChange={(e) => {
                      void onUploadIcon(e.target.files?.[0])
                      e.target.value = ''
                    }}
                  />
                  <button type="button" className="secondary" disabled={uploading} onClick={removeIcon}>
                    Remove icon
                  </button>
                </div>
              </div>
            : null}
          </>
        : null}

        {activeTab === 'style' ?
          <>
            {(styleGate.backgroundColor &&
              (showButtonChrome || showParagraphChrome || showContainerChrome || showMediaChrome)) ||
            (styleGate.color && (showButtonChrome || showParagraphChrome || showContainerChrome)) ?
              <div className="row">
                {styleGate.backgroundColor &&
                (showButtonChrome || showParagraphChrome || showContainerChrome || showMediaChrome) ?
                  <label>
                    Background color
                    <ColorPicker
                      value={bgColorPicker}
                      label="Background hex"
                      onChange={(v) => {
                        setBg(v)
                        element.style.backgroundColor = v
                        scheduleLocalFlush()
                      }}
                    />
                  </label>
                : null}
                {styleGate.color && (showButtonChrome || showParagraphChrome || showContainerChrome) ?
                  <label>
                    Text color
                    <ColorPicker
                      value={fgColorPicker}
                      label="Text hex"
                      onChange={(v) => {
                        setFg(v)
                        element.style.color = v
                        scheduleLocalFlush()
                      }}
                    />
                  </label>
                : null}
              </div>
            : null}
            {styleGate.backgroundColor ?
              <div className="r360-cms-palette">
                {['#0f172a', '#1c6ea4', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#f8fafc'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="r360-cms-palette-btn"
                    style={{ backgroundColor: c }}
                    title={`Set background ${c}`}
                    onClick={() => {
                      setBg(c)
                      element.style.backgroundColor = c
                      scheduleLocalFlush()
                    }}
                  />
                ))}
              </div>
            : null}
            {!hideLayoutStyleExtras ?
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
            : null}
            {(showBgFields || showButtonChrome || showContainerChrome) && !hideLayoutStyleExtras ?
              <label>
                Gradient (CSS only — not a file URL)
                <textarea
                  placeholder="e.g. linear-gradient(135deg, #1c6ea4, #0d3d5c)"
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
            {(showButtonChrome || showParagraphChrome) && (styleGate.fontSize || !hideTypographyExtras) ?
              <div className="row">
                {styleGate.fontSize ?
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
                {!hideTypographyExtras ?
                  <>
                    <label>
                      Font family
                      <select
                        value={fontFamily || ''}
                        onChange={(e) => {
                          const v = e.target.value
                          setFontFamily(v)
                          element.style.fontFamily = v || 'inherit'
                          scheduleLocalFlush()
                        }}
                      >
                        <option value="">Default</option>
                        <option value="Inter, Segoe UI, Tahoma, sans-serif">Inter / Segoe</option>
                        <option value="Arial, Helvetica, sans-serif">Arial</option>
                        <option value="Georgia, serif">Georgia</option>
                        <option value="'Times New Roman', Times, serif">Times New Roman</option>
                        <option value="'Noto Nastaliq Urdu', 'Noto Naskh Arabic', serif">Noto Urdu</option>
                      </select>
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
                  </>
                : null}
              </div>
            : null}
            {(showButtonChrome || showParagraphChrome) && !hideTypographyExtras ?
              <div className="row">
                <label>
                  Style
                  <select
                    value={fontStyle || ''}
                    onChange={(e) => {
                      const v = e.target.value
                      setFontStyle(v)
                      element.style.fontStyle = v || 'normal'
                      scheduleLocalFlush()
                    }}
                  >
                    <option value="">Normal</option>
                    <option value="italic">Italic</option>
                  </select>
                </label>
                <label>
                  Decoration
                  <select
                    value={textDecoration || ''}
                    onChange={(e) => {
                      const v = e.target.value
                      setTextDecoration(v)
                      element.style.textDecoration = v || 'none'
                      scheduleLocalFlush()
                    }}
                  >
                    <option value="">None</option>
                    <option value="underline">Underline</option>
                  </select>
                </label>
                <label>
                  Align
                  <select
                    value={textAlign || ''}
                    onChange={(e) => {
                      const v = e.target.value
                      setTextAlign(v)
                      element.style.textAlign = (v || 'initial') as CSSStyleDeclaration['textAlign']
                      scheduleLocalFlush()
                    }}
                  >
                    <option value="">Default</option>
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </label>
              </div>
            : null}
            {(showButtonChrome || showParagraphChrome) && !hideTypographyExtras ?
              <div className="row">
                <label>
                  Line height
                  <input
                    type="text"
                    value={lineHeight}
                    placeholder="e.g. 1.5"
                    onChange={(e) => {
                      const v = e.target.value
                      setLineHeight(v)
                      element.style.lineHeight = v
                      scheduleLocalFlush()
                    }}
                  />
                </label>
                <label>
                  Letter spacing
                  <input
                    type="text"
                    value={letterSpacing}
                    placeholder="e.g. 0.02em"
                    onChange={(e) => {
                      const v = e.target.value
                      setLetterSpacing(v)
                      element.style.letterSpacing = v
                      scheduleLocalFlush()
                    }}
                  />
                </label>
              </div>
            : null}
            {(showButtonChrome || showParagraphChrome) && !hideTypographyExtras ?
              <label>
                Text shadow
                <input
                  type="text"
                  value={textShadow}
                  placeholder="e.g. 0 1px 2px rgba(0,0,0,.3)"
                  onChange={(e) => {
                    const v = e.target.value
                    setTextShadow(v)
                    element.style.textShadow = v
                    scheduleLocalFlush()
                  }}
                />
              </label>
            : null}
            {!hideLayoutStyleExtras ?
              <label>
                Border radius
                <div className="row">
                  <input
                    type="range"
                    min={0}
                    max={64}
                    value={radiusPx}
                    onChange={(e) => {
                      const px = `${e.target.value}px`
                      setRadius(px)
                      element.style.borderRadius = px
                      scheduleLocalFlush()
                    }}
                  />
                  <input
                    type="text"
                    value={radius}
                    onChange={(e) => {
                      setRadius(e.target.value)
                      element.style.borderRadius = e.target.value
                      scheduleLocalFlush()
                    }}
                  />
                </div>
              </label>
            : null}
            {(showContainerChrome || showButtonChrome || showMediaChrome) && !hideLayoutStyleExtras ?
              <label>
                Shadow preset
                <select
                  value={boxShadow}
                  onChange={(e) => {
                    const v = e.target.value
                    setBoxShadow(v)
                    element.style.boxShadow = v || 'none'
                    scheduleLocalFlush()
                  }}
                >
                  <option value="">None</option>
                  <option value="0 4px 12px rgba(0,0,0,0.18)">Soft</option>
                  <option value="0 8px 20px rgba(0,0,0,0.28)">Medium</option>
                  <option value="0 14px 30px rgba(0,0,0,0.4)">Strong</option>
                </select>
                <input
                  type="text"
                  placeholder="Custom shadow"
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
            {(showContainerChrome || showButtonChrome || showMediaChrome) && !hideLayoutStyleExtras ?
              <label className="r360-universal-editor-inline-toggle">
                <input
                  type="checkbox"
                  checked={Boolean(backdropFilter)}
                  onChange={(e) => {
                    const enabled = e.target.checked
                    const next = enabled ? 'blur(12px)' : ''
                    setBackdropFilter(next)
                    ;(element.style as CSSStyleDeclaration & { backdropFilter: string }).backdropFilter = next
                    if (enabled && !border) {
                      const bd = '1px solid rgba(255,255,255,0.2)'
                      setBorder(bd)
                      element.style.border = bd
                    }
                    scheduleLocalFlush()
                  }}
                />
                Glassmorphism
              </label>
            : null}
            {visualEditorType === 'media' && styleGate.objectFit && isTagMedia ?
              <label>
                Object fit
                <select
                  value={objectFit || ''}
                  onChange={(e) => {
                    const v = e.target.value
                    setObjectFit(v)
                    element.style.objectFit = (v || '') as CSSStyleDeclaration['objectFit']
                    scheduleLocalFlush()
                  }}
                >
                  <option value="">Default</option>
                  <option value="contain">Contain</option>
                  <option value="cover">Cover</option>
                  <option value="fill">Fill</option>
                  <option value="none">None</option>
                  <option value="scale-down">Scale down</option>
                </select>
              </label>
            : null}
          </>
        : null}

        {activeTab === 'media' && showMediaTab ?
          <div className="r360-cms-media-block">
            <div className="r360-cms-media-label">Media</div>
            <div className="r360-cms-media-preview-wrap">{renderMediaPreview()}</div>
            <p className="r360-cms-media-status">
              Status: <strong>{mediaStatus()}</strong>
              {uploading && uploadKind ? ` · Uploading ${uploadKind}…` : null}
            </p>
            {uploadError ? <p className="r360-cms-media-status">{uploadError}</p> : null}

            {showMediaChrome || isTagMedia ?
              <div className="r360-cms-media-actions">
                <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap' }}>
                  <button type="button" disabled={uploading} onClick={() => elementFileInputRef.current?.click()}>
                    Upload New
                  </button>
                  <button type="button" disabled={uploading} onClick={() => setLibraryPickContext('element')}>
                    Select Existing
                  </button>
                </div>
                <input
                  ref={elementFileInputRef}
                  type="file"
                  accept="image/*,video/*,audio/*,application/pdf"
                  disabled={uploading}
                  className="r360-cms-file-input"
                  style={{ display: 'none' }}
                  aria-hidden
                  onChange={(e) => {
                    void onUploadElementAsset(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                <button type="button" className="secondary" disabled={uploading} onClick={removeElementMedia}>
                  Remove media
                </button>
              </div>
            : null}

            {isSectionLikeBackground ?
              <div className="r360-cms-media-actions">
                <div className="row">
                  <label className="r360-cms-bg-type-toggle">
                    <input
                      type="radio"
                      name={`r360-bg-type-${id}`}
                      checked={backgroundMode === 'image'}
                      disabled={uploading}
                      onChange={() => {
                        setBackgroundMode('image')
                        setBackgroundVideoUrl('')
                        element.style.backgroundImage = backgroundImageUrl ? `url("${backgroundImageUrl}")` : 'none'
                        if (backgroundImageUrl) {
                          void activateExistingBackground('image', backgroundImageUrl)
                        }
                        scheduleLocalFlush()
                      }}
                    />
                    Image
                  </label>
                  <label className="r360-cms-bg-type-toggle">
                    <input
                      type="radio"
                      name={`r360-bg-type-${id}`}
                      checked={backgroundMode === 'video'}
                      disabled={uploading}
                      onChange={() => {
                        setBackgroundMode('video')
                        setBackgroundImageUrl('')
                        element.style.backgroundImage = 'none'
                        if (backgroundVideoUrl) {
                          void activateExistingBackground('video', backgroundVideoUrl)
                        }
                        scheduleLocalFlush()
                      }}
                    />
                    Video
                  </label>
                  <button
                    type="button"
                    className={backgroundMode === 'image' ? 'primary' : 'secondary'}
                    disabled={uploading}
                    onClick={() => {
                      setBackgroundMode('image')
                      setBackgroundVideoUrl('')
                      element.style.backgroundImage = backgroundImageUrl ? `url("${backgroundImageUrl}")` : 'none'
                      if (backgroundImageUrl) {
                        void activateExistingBackground('image', backgroundImageUrl)
                      }
                      scheduleLocalFlush()
                    }}
                  >
                    Image
                  </button>
                  <button
                    type="button"
                    className={backgroundMode === 'video' ? 'primary' : 'secondary'}
                    disabled={uploading}
                    onClick={() => {
                      setBackgroundMode('video')
                      setBackgroundImageUrl('')
                      element.style.backgroundImage = 'none'
                      if (backgroundVideoUrl) {
                        void activateExistingBackground('video', backgroundVideoUrl)
                      }
                      scheduleLocalFlush()
                    }}
                  >
                    Video
                  </button>
                </div>
                <p className="r360-cms-media-status">
                  Active Background: <strong>{activeBackgroundLabel}</strong>
                </p>
                <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() =>
                      backgroundMode === 'image' ? bgImageFileInputRef.current?.click() : bgVideoFileInputRef.current?.click()
                    }
                  >
                    Upload New
                  </button>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => setLibraryPickContext(backgroundMode === 'image' ? 'bg-image' : 'bg-video')}
                  >
                    Select Existing
                  </button>
                </div>
                <input
                  ref={bgImageFileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  disabled={uploading || backgroundMode !== 'image'}
                  className="r360-cms-file-input"
                  style={{ display: 'none' }}
                  aria-hidden
                  onChange={(e) => {
                    void onUploadBackgroundImage(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                <input
                  ref={bgVideoFileInputRef}
                  type="file"
                  accept=".mp4,.webm,video/mp4,video/webm"
                  disabled={uploading || backgroundMode !== 'video'}
                  className="r360-cms-file-input"
                  style={{ display: 'none' }}
                  aria-hidden
                  onChange={(e) => {
                    void onUploadBackgroundVideo(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                <div
                  className={`r360-cms-dropzone ${isBgDropOver ? 'is-over' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault()
                    if (!uploading) setIsBgDropOver(true)
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault()
                    setIsBgDropOver(false)
                  }}
                  onDrop={handleBackgroundDrop}
                >
                  Drag and drop {backgroundMode === 'image' ? 'JPG/PNG/WEBP' : 'MP4/WEBM'} background here
                </div>
                <button type="button" className="secondary" disabled={uploading} onClick={removeBackgroundMedia}>
                  Remove background media
                </button>
              </div>
            : null}

          </div>
        : null}

        {activeTab === 'layout' ?
          <>
            {showContainerChrome ?
              <>
                <label>
                  Padding (T R B L)
                  <div className="row">
                    <input type="text" placeholder="Top" value={padParts.top} onChange={(e) => setPaddingSide('top', e.target.value)} />
                    <input type="text" placeholder="Right" value={padParts.right} onChange={(e) => setPaddingSide('right', e.target.value)} />
                    <input type="text" placeholder="Bottom" value={padParts.bottom} onChange={(e) => setPaddingSide('bottom', e.target.value)} />
                    <input type="text" placeholder="Left" value={padParts.left} onChange={(e) => setPaddingSide('left', e.target.value)} />
                  </div>
                </label>
                <label>
                  Margin (T R B L)
                  <div className="row">
                    <input type="text" placeholder="Top" value={marParts.top} onChange={(e) => setMarginSide('top', e.target.value)} />
                    <input type="text" placeholder="Right" value={marParts.right} onChange={(e) => setMarginSide('right', e.target.value)} />
                    <input type="text" placeholder="Bottom" value={marParts.bottom} onChange={(e) => setMarginSide('bottom', e.target.value)} />
                    <input type="text" placeholder="Left" value={marParts.left} onChange={(e) => setMarginSide('left', e.target.value)} />
                  </div>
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
            {!showContainerChrome && !showMediaChrome ?
              <p className="r360-universal-editor-hint">Layout options apply to larger blocks.</p>
            : null}
          </>
        : null}
      </div>

      <div className="r360-universal-editor-footer">
        <button type="button" className="secondary" onClick={handleRevert}>
          Cancel
        </button>
        <button type="button" className="primary" disabled={!uni || uploading} onClick={handleSave}>
          Save
        </button>
        <button type="button" className="secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )

  const activeLibraryS3Key =
    libraryPickContext === 'element' ? elementMediaS3Key
    : libraryPickContext === 'bg-image' ? backgroundImageS3Key
    : libraryPickContext === 'bg-video' ? backgroundVideoS3Key
    : libraryPickContext === 'icon' ? iconMediaS3Key
    : ''

  return (
    <>
      {createPortal(panel, document.body)}
      {showResize && (showContainerChrome || showMediaChrome) ?
        <EditorResizeHandle element={element} onSized={onResizeSized} />
      : null}
      {libraryPickContext ?
        createPortal(
          <div
            className="r360-cms-media-library-overlay"
            role="presentation"
            onClick={() => setLibraryPickContext(null)}
          >
            <div
              className="r360-cms-media-library-modal media-library-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Select media"
              onClick={(e) => e.stopPropagation()}
            >
              <h3>Select Media</h3>
              {mediaLibLoading ? <p>Loading media...</p> : null}
              {mediaLibError ? <p style={{ color: 'red' }}>Failed to load media</p> : null}
              {!mediaLibLoading && !mediaLibError && mediaForLibraryPicker.length === 0 ?
                <p className="r360-cms-media-library-empty">No matching items in this section.</p>
              : null}
              <div className="r360-cms-media-library-grid media-grid">
                {mediaForLibraryPicker.map((item) => {
                  const raw = String(item.url || '')
                  const u = fixApiUrl(raw) ?? raw
                  const previewVideo = cmsLibraryRowIsVideo(item)
                  const sk = String(item.s3Key || '')
                  const active = Boolean(activeLibraryS3Key && sk && activeLibraryS3Key === sk)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={active ? 'media-card active' : 'media-card'}
                      onClick={() => applyLibrarySelection(item)}
                    >
                      {previewVideo ?
                        <video
                          src={u}
                          width={150}
                          muted
                          playsInline
                          preload="metadata"
                          onError={() => console.error('Preview error:', item.url)}
                        />
                      : <img src={u} width={150} alt="" />}
                    </button>
                  )
                })}
              </div>
              <button type="button" className="secondary" style={{ marginTop: 12 }} onClick={() => setLibraryPickContext(null)}>
                Close
              </button>
            </div>
          </div>,
          document.body,
        )
      : null}
    </>
  )
}
