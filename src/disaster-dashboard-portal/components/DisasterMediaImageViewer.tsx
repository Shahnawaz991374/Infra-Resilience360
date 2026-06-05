import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ImageIcon, Minus, Plus, RotateCcw, X, ZoomIn } from 'lucide-react'

const IMAGE_UNAVAILABLE = 'Image unavailable'

type DisasterMediaImageViewerProps = {
  src: string
  alt: string
}

export function DisasterMediaImageViewer({ src, alt }: DisasterMediaImageViewerProps) {
  const [thumbFailed, setThumbFailed] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [modalFailed, setModalFailed] = useState(false)
  const [scale, setScale] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; panX: number; panY: number } | null>(
    null,
  )
  const viewportRef = useRef<HTMLDivElement>(null)

  const resetTransform = useCallback(() => {
    setScale(1)
    setPan({ x: 0, y: 0 })
  }, [])

  useEffect(() => {
    if (!modalOpen) return
    resetTransform()
    setModalFailed(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)

    const viewport = viewportRef.current
    const clampScale = (next: number) => Math.min(4, Math.max(1, next))
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.15 : -0.15
      setScale((s) => clampScale(s + delta))
    }
    viewport?.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
      viewport?.removeEventListener('wheel', onWheel)
    }
  }, [modalOpen, resetTransform])

  const clampScale = (next: number) => Math.min(4, Math.max(1, next))

  const onPointerDown = (e: React.PointerEvent) => {
    if (scale <= 1) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current?.active) return
    setPan({
      x: dragRef.current.panX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.panY + (e.clientY - dragRef.current.startY),
    })
  }

  const onPointerUp = () => {
    if (dragRef.current) dragRef.current.active = false
  }

  if (!src?.trim() || thumbFailed) {
    return (
      <div className="dd-media-fallback" role="status">
        <ImageIcon className="dd-media-fallback__icon" aria-hidden />
        {IMAGE_UNAVAILABLE}
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        className="dd-media-image-thumb"
        onClick={() => setModalOpen(true)}
        aria-label={`View fullscreen image: ${alt}`}
      >
        <img
          src={src}
          alt={alt}
          className="dd-media-image-thumb__img"
          loading="lazy"
          decoding="async"
          onError={() => setThumbFailed(true)}
        />
        <span className="dd-media-image-thumb__hint">
          <ZoomIn className="w-4 h-4" aria-hidden />
          Tap to enlarge
        </span>
      </button>

      {modalOpen &&
        createPortal(
          <div
            className="dd-media-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`${alt} — fullscreen`}
            onClick={() => setModalOpen(false)}
          >
            <div className="dd-media-lightbox__panel" onClick={(e) => e.stopPropagation()}>
              <div className="dd-media-lightbox__toolbar">
                <span className="dd-media-lightbox__title">{alt}</span>
                <div className="dd-media-lightbox__tools">
                  <button
                    type="button"
                    className="dd-media-lightbox__tool"
                    onClick={() => setScale((s) => clampScale(s - 0.25))}
                    aria-label="Zoom out"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    className="dd-media-lightbox__tool"
                    onClick={() => setScale((s) => clampScale(s + 0.25))}
                    aria-label="Zoom in"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    className="dd-media-lightbox__tool"
                    onClick={resetTransform}
                    aria-label="Reset zoom and pan"
                  >
                    <RotateCcw className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    className="dd-media-lightbox__tool dd-media-lightbox__close"
                    onClick={() => setModalOpen(false)}
                    aria-label="Close"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              <div
                ref={viewportRef}
                className="dd-media-lightbox__viewport"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                style={{ touchAction: scale > 1 ? 'none' : 'pan-y' }}
              >
                {modalFailed ? (
                  <div className="dd-media-fallback dd-media-fallback--on-dark">{IMAGE_UNAVAILABLE}</div>
                ) : (
                  <img
                    src={src}
                    alt={alt}
                    className="dd-media-lightbox__img"
                    draggable={false}
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
                    }}
                    onError={() => setModalFailed(true)}
                  />
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
