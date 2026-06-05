import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, GraduationCap, Images, X } from 'lucide-react'
import { MATERIAL_HUB_GUIDANCE_COUNT, MATERIAL_HUB_GUIDANCE_ITEMS } from '@/config/materialHubGuidance'
import { mockHubs } from '@/config/materialHubCatalog'
import { MaterialHubMediaImage, MaterialHubMediaVideo } from '../../components/MaterialHubMedia'

const galleryCardThemes = [
  {
    shell: 'from-emerald-50/95 via-teal-50/90 to-sky-100/75',
    border: 'border-emerald-200/85',
    imageBorder: 'border-emerald-300/70',
    title: 'text-emerald-950',
    hoverGlow: 'hover:shadow-emerald-200/80',
  },
  {
    shell: 'from-slate-50/95 via-blue-50/90 to-sky-100/75',
    border: 'border-blue-200/85',
    imageBorder: 'border-blue-300/70',
    title: 'text-slate-900',
    hoverGlow: 'hover:shadow-blue-200/80',
  },
  {
    shell: 'from-amber-50/95 via-orange-50/85 to-stone-100/75',
    border: 'border-amber-200/85',
    imageBorder: 'border-amber-300/70',
    title: 'text-amber-950',
    hoverGlow: 'hover:shadow-amber-200/80',
  },
  {
    shell: 'from-cyan-50/95 via-teal-50/90 to-emerald-100/75',
    border: 'border-teal-200/85',
    imageBorder: 'border-teal-300/70',
    title: 'text-teal-950',
    hoverGlow: 'hover:shadow-teal-200/80',
  },
  {
    shell: 'from-slate-100/95 via-zinc-50/90 to-stone-100/80',
    border: 'border-slate-300/75',
    imageBorder: 'border-slate-300/70',
    title: 'text-slate-900',
    hoverGlow: 'hover:shadow-slate-300/80',
  },
] as const

export function TrainingPortal() {
  const guidanceItems = MATERIAL_HUB_GUIDANCE_ITEMS
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [touchStartX, setTouchStartX] = useState<number | null>(null)
  const [touchEndX, setTouchEndX] = useState<number | null>(null)

  const activeItem = guidanceItems[activeIndex]

  const openLightbox = (index: number) => {
    setActiveIndex(index)
    setLightboxOpen(true)
  }

  const closeLightbox = () => setLightboxOpen(false)

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % guidanceItems.length)
  }

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + guidanceItems.length) % guidanceItems.length)
  }

  useEffect(() => {
    if (!lightboxOpen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeLightbox()
      if (event.key === 'ArrowRight') goNext()
      if (event.key === 'ArrowLeft') goPrev()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxOpen, guidanceItems.length])

  useEffect(() => {
    if (!lightboxOpen || !activeItem) return

    const neighbors = [
      guidanceItems[activeIndex]?.media.preview,
      guidanceItems[(activeIndex - 1 + guidanceItems.length) % guidanceItems.length]?.media.preview,
      guidanceItems[(activeIndex + 1) % guidanceItems.length]?.media.preview,
    ]

    neighbors.forEach((src) => {
      if (!src) return
      const img = new Image()
      img.src = src
    })
  }, [activeIndex, lightboxOpen, activeItem, guidanceItems])

  const onTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    setTouchStartX(event.changedTouches[0]?.clientX ?? null)
    setTouchEndX(null)
  }

  const onTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    setTouchEndX(event.changedTouches[0]?.clientX ?? null)
  }

  const onTouchEnd = () => {
    if (touchStartX === null || touchEndX === null) return
    const swipeDistance = touchStartX - touchEndX
    if (swipeDistance > 45) goNext()
    else if (swipeDistance < -45) goPrev()
  }

  const lightboxPreview = useMemo(
    () => activeItem?.media.preview ?? activeItem?.media.image,
    [activeItem],
  )

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Material Hub Guidance Gallery</h1>
        <p className="text-xl text-gray-600">
          Image-first guidance resources served from NDMA Material Hub S3 storage
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="bg-gradient-to-br from-emerald-600 to-emerald-700 rounded-xl p-6 text-white shadow-lg">
          <GraduationCap className="h-10 w-10 mb-3 opacity-80" />
          <div className="text-3xl font-bold mb-2">{mockHubs.length}</div>
          <div className="text-emerald-100">Active Material Hubs</div>
        </div>

        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-6 text-white shadow-lg">
          <Images className="h-10 w-10 mb-3 opacity-80" />
          <div className="text-3xl font-bold mb-2">{MATERIAL_HUB_GUIDANCE_COUNT}</div>
          <div className="text-blue-100">Guidance Resources</div>
        </div>

        <div className="bg-gradient-to-br from-purple-600 to-purple-700 rounded-xl p-6 text-white shadow-lg">
          <Images className="h-10 w-10 mb-3 opacity-80" />
          <div className="text-3xl font-bold mb-2">{guidanceItems.filter((g) => g.media.video).length}</div>
          <div className="text-purple-100">Video Guides Available</div>
        </div>
      </div>

      <div className="bg-gradient-to-br from-slate-50 via-cyan-50 to-emerald-50/90 rounded-2xl p-8 mb-12 border border-slate-200/80 shadow-sm shadow-slate-200/70">
        <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
          <Images className="h-7 w-7 mr-3 text-emerald-600" />
          Guidance Library
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {guidanceItems.map((item, idx) => {
            const theme = galleryCardThemes[idx % galleryCardThemes.length]
            const previewSrc = item.media.preview ?? item.media.image

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openLightbox(idx)}
                className={`
                  mh-guidance-card group w-full min-w-0 max-w-full text-left rounded-2xl border ${theme.border}
                  bg-gradient-to-br ${theme.shell} p-4 shadow-md shadow-slate-200/65
                  transition-all duration-300 cursor-pointer
                  hover:-translate-y-1 hover:shadow-xl ${theme.hoverGlow}
                `}
              >
                <div className={`rounded-xl h-40 mb-4 overflow-hidden border ${theme.imageBorder} bg-white/70`}>
                  <MaterialHubMediaImage
                    src={previewSrc}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    wrapperClassName="h-40 w-full"
                  />
                </div>
                <h3 className={`font-bold mb-2 ${theme.title}`}>{item.title}</h3>
                <p className="text-sm text-gray-600 line-clamp-2">{item.description}</p>
              </button>
            )
          })}
        </div>
      </div>

      {lightboxOpen && activeItem && (
        <div
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm p-3 sm:p-6"
          onClick={closeLightbox}
          aria-modal="true"
          role="dialog"
        >
          <div
            className="relative mx-auto flex h-full w-full max-w-6xl items-center justify-center"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeLightbox}
              className="absolute right-2 top-2 z-20 rounded-full bg-white/12 p-2 text-white hover:bg-white/20 transition-colors sm:right-4 sm:top-4"
              aria-label="Close gallery"
            >
              <X className="h-6 w-6" />
            </button>

            <button
              type="button"
              onClick={goPrev}
              className="absolute left-1 z-20 rounded-full bg-white/12 p-2 text-white hover:bg-white/20 transition-colors sm:left-4"
              aria-label="Previous image"
            >
              <ChevronLeft className="h-7 w-7" />
            </button>

            <button
              type="button"
              onClick={goNext}
              className="absolute right-1 z-20 rounded-full bg-white/12 p-2 text-white hover:bg-white/20 transition-colors sm:right-4"
              aria-label="Next image"
            >
              <ChevronRight className="h-7 w-7" />
            </button>

            <div className="w-full max-w-5xl overflow-hidden rounded-2xl bg-slate-950/60 shadow-2xl ring-1 ring-white/15">
              <div
                className="relative flex items-center justify-center bg-black/50 px-2 py-4 sm:px-6 sm:py-6 min-h-[200px]"
                onTouchStart={onTouchStart}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
              >
                {activeItem.media.video ? (
                  <MaterialHubMediaVideo
                    src={activeItem.media.video}
                    poster={lightboxPreview}
                    className="max-h-[62vh] w-full rounded-lg object-contain"
                    wrapperClassName="max-h-[62vh] w-full min-h-[200px]"
                  />
                ) : (
                  <MaterialHubMediaImage
                    src={lightboxPreview}
                    alt={activeItem.title}
                    className="max-h-[62vh] w-full rounded-lg object-contain"
                    wrapperClassName="max-h-[62vh] w-full min-h-[200px]"
                    loading="eager"
                  />
                )}
              </div>

              <div className="border-t border-white/10 bg-slate-900/80 px-4 py-4 sm:px-6">
                <div className="mb-1 text-base font-semibold text-white sm:text-lg">{activeItem.title}</div>
                <p className="text-sm text-slate-200 sm:text-base">{activeItem.description}</p>
                <div className="mt-2 text-xs text-slate-400 sm:text-sm">
                  {activeIndex + 1} / {guidanceItems.length}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
