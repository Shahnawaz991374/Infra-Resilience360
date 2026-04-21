import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { useEffect, useState } from 'react'
import type { SectionKey } from '../../types/sectionKeys'
import type { HomepageConfigCard, HomepageConfigPayload, HomepageFooterLocaleBlock } from '../../types/homepageConfig'
import { homeCardMeta } from '../../constants/homepageGrid'
import { migrateToBilingual } from '../../utils/bilingualText'
import { resolveSectionMediaUrl } from '../../utils/sectionMediaUrl'
import { InlineEditorShell, type InlineEditorTabId } from './InlineEditorShell'

const toBi = (v: unknown) => migrateToBilingual(v)

export type HomepageEditPopoverEditTarget =
  | { kind: 'hero' }
  | { kind: 'page' }
  | { kind: 'footer' }
  | { kind: 'card'; route: SectionKey }

export type HomepageEditPopoverContentProps = {
  editTarget: HomepageEditPopoverEditTarget
  cfg: HomepageConfigPayload
  updateCfg: (patch: Partial<HomepageConfigPayload>) => void
  patchCard: (route: string, patch: Partial<HomepageConfigCard>) => void
  cardForEdit: HomepageConfigCard | undefined
  cardEditIndex: number
  pendingBgImage: File | null
  setPendingBgImage: Dispatch<SetStateAction<File | null>>
  pendingBgVideo: File | null
  setPendingBgVideo: Dispatch<SetStateAction<File | null>>
  pendingCardIconByIndex: Record<number, File>
  setPendingCardIconByIndex: Dispatch<SetStateAction<Record<number, File>>>
  pendingCardBgByIndex: Record<number, File>
  setPendingCardBgByIndex: Dispatch<SetStateAction<Record<number, File>>>
  /** When set, replaces the default bottom Close button (e.g. admin card actions). */
  footerSlot?: ReactNode
  /** Default bottom button label when `footerSlot` is omitted */
  dismissLabel?: string
  onDismiss: () => void
}

function MediaHint({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={`muted hp-inline-editor-hint${className ? ` ${className}` : ''}`}>{children}</p>
}

function ActiveMediaLine({ label, value }: { label: string; value: string }) {
  const v = String(value ?? '').trim()
  if (!v) return <p className="muted hp-inline-editor-hint">{label}: (none)</p>
  return (
    <p className="hp-inline-editor-active-line">
      <strong>{label}:</strong> <span className="hp-inline-editor-active-url">{v}</span>
    </p>
  )
}

export function HomepageEditPopoverContent({
  editTarget,
  cfg,
  updateCfg,
  patchCard,
  cardForEdit,
  cardEditIndex,
  pendingBgImage,
  setPendingBgImage,
  pendingBgVideo,
  setPendingBgVideo,
  pendingCardIconByIndex,
  setPendingCardIconByIndex,
  pendingCardBgByIndex,
  setPendingCardBgByIndex,
  footerSlot,
  dismissLabel = 'Close',
  onDismiss,
}: HomepageEditPopoverContentProps) {
  const [activeTab, setActiveTab] = useState<InlineEditorTabId>('style')

  useEffect(() => {
    setActiveTab('style')
  }, [editTarget])

  const pageImageResolved = resolveSectionMediaUrl(cfg.backgroundImage || '')
  const pageVideoResolved = resolveSectionMediaUrl(cfg.backgroundVideo || '')

  if (editTarget.kind === 'hero') {
    return (
      <>
        <InlineEditorShell
          title="Hero text"
          activeTab={activeTab}
          onTabChange={setActiveTab}
          styleTab={
            <>
              <label>
                Text color
                <input
                  type="color"
                  value={/^#/.test(cfg.colors.text) ? cfg.colors.text : '#0b1a2b'}
                  onChange={(e) => updateCfg({ colors: { ...cfg.colors, text: e.target.value } })}
                />
              </label>
              <MediaHint>
                Solid theme colors only — no separate gradient field for hero text in CMS.
              </MediaHint>
            </>
          }
          layoutTab={
            <>
              <label>
                Title (English)
                <input
                  type="text"
                  value={toBi(cfg.text.title).en}
                  onChange={(e) =>
                    updateCfg({
                      text: { ...cfg.text, title: { ...toBi(cfg.text.title), en: e.target.value } },
                      hero: { ...cfg.hero, title: { ...toBi(cfg.hero.title), en: e.target.value } },
                    })
                  }
                />
              </label>
              <label>
                Title (Urdu)
                <input
                  type="text"
                  dir="rtl"
                  placeholder="Urdu text"
                  value={toBi(cfg.text.title).ur}
                  onChange={(e) =>
                    updateCfg({
                      text: { ...cfg.text, title: { ...toBi(cfg.text.title), ur: e.target.value } },
                      hero: { ...cfg.hero, title: { ...toBi(cfg.hero.title), ur: e.target.value } },
                    })
                  }
                />
              </label>
              <label>
                Subtitle (English)
                <input
                  type="text"
                  value={toBi(cfg.text.subtitle).en}
                  onChange={(e) =>
                    updateCfg({
                      text: { ...cfg.text, subtitle: { ...toBi(cfg.text.subtitle), en: e.target.value } },
                      hero: { ...cfg.hero, subtitle: { ...toBi(cfg.hero.subtitle), en: e.target.value } },
                    })
                  }
                />
              </label>
              <label>
                Subtitle (Urdu)
                <input
                  type="text"
                  dir="rtl"
                  placeholder="Urdu text"
                  value={toBi(cfg.text.subtitle).ur}
                  onChange={(e) =>
                    updateCfg({
                      text: { ...cfg.text, subtitle: { ...toBi(cfg.text.subtitle), ur: e.target.value } },
                      hero: { ...cfg.hero, subtitle: { ...toBi(cfg.hero.subtitle), ur: e.target.value } },
                    })
                  }
                />
              </label>
            </>
          }
          mediaTab={
            <>
              <MediaHint>
                Hero has no dedicated background media. Use <strong>Page background → Media</strong> for shell
                image/video (same pipeline as the background editor).
              </MediaHint>
            </>
          }
        />
        {footerSlot ?? (
          <button type="button" className="secondary hp-inline-editor-dismiss" onClick={onDismiss}>
            {dismissLabel}
          </button>
        )}
      </>
    )
  }

  if (editTarget.kind === 'page') {
    return (
      <>
        <InlineEditorShell
          title="Page background"
          activeTab={activeTab}
          onTabChange={setActiveTab}
          styleTab={
            <>
              <label>
                Primary (theme)
                <input
                  type="color"
                  value={/^#/.test(cfg.colors.primary) ? cfg.colors.primary : '#005f73'}
                  onChange={(e) => updateCfg({ colors: { ...cfg.colors, primary: e.target.value } })}
                />
              </label>
              <label>
                Secondary (theme)
                <input
                  type="color"
                  value={/^#/.test(cfg.colors.secondary) ? cfg.colors.secondary : '#0a9396'}
                  onChange={(e) => updateCfg({ colors: { ...cfg.colors, secondary: e.target.value } })}
                />
              </label>
              <MediaHint>
                Theme uses solid colors in CMS; full-screen gradients are not stored as a separate field.
              </MediaHint>
            </>
          }
          layoutTab={
            <>
              <label className="switch-row">
                <span>Use background on all app pages (not only home)</span>
                <input
                  type="checkbox"
                  checked={cfg.backgroundScope === 'global'}
                  onChange={(e) => updateCfg({ backgroundScope: e.target.checked ? 'global' : 'home' })}
                />
              </label>
              <p className="muted hp-inline-editor-hint" style={{ marginTop: 0 }}>
                When enabled, this image or video fills section views too. Each section can still override via Page BG
                in edit mode (saved to that page in the CMS).
              </p>
              <label className="switch-row">
                <span>Use video background</span>
                <input
                  type="checkbox"
                  checked={cfg.isVideoEnabled}
                  onChange={(e) => updateCfg({ isVideoEnabled: e.target.checked })}
                />
              </label>
            </>
          }
          mediaTab={
            <>
              <MediaHint>Media source is upload-only. URLs are managed by S3 + Mongo automatically.</MediaHint>
              <ActiveMediaLine label="Active image URL" value={cfg.backgroundImage || ''} />
              <ActiveMediaLine label="Active video URL" value={cfg.backgroundVideo || ''} />
              {pageImageResolved ?
                <div className="hp-inline-editor-preview">
                  <span className="hp-inline-editor-preview-label">Image preview</span>
                  <img src={pageImageResolved} alt="" className="hp-inline-editor-preview-img" />
                </div>
              : null}
              {cfg.isVideoEnabled && pageVideoResolved ?
                <div className="hp-inline-editor-preview">
                  <span className="hp-inline-editor-preview-label">Video preview</span>
                  <video src={pageVideoResolved} className="hp-inline-editor-preview-video" controls muted playsInline />
                </div>
              : null}
              <label>
                Upload background image (saved with Save; requires S3)
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPendingBgImage(e.target.files?.[0] ?? null)}
                />
              </label>
              {pendingBgImage ?
                <p className="muted hp-inline-editor-hint">
                  Pending: {pendingBgImage.name}{' '}
                  <button type="button" className="secondary" onClick={() => setPendingBgImage(null)}>
                    Clear
                  </button>
                </p>
              : null}
              <label>
                Upload background video (saved with Save; requires S3)
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setPendingBgVideo(e.target.files?.[0] ?? null)}
                />
              </label>
              {pendingBgVideo ?
                <p className="muted hp-inline-editor-hint">
                  Pending: {pendingBgVideo.name}{' '}
                  <button type="button" className="secondary" onClick={() => setPendingBgVideo(null)}>
                    Clear
                  </button>
                </p>
              : null}
              <div className="hp-inline-editor-remove-row">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    updateCfg({ backgroundImage: '' })
                    setPendingBgImage(null)
                  }}
                >
                  Remove saved background image
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    updateCfg({ backgroundVideo: '' })
                    setPendingBgVideo(null)
                  }}
                >
                  Remove saved background video
                </button>
              </div>
              <p className="muted hp-inline-editor-hint" style={{ marginTop: 8 }}>
                URL fields update the preview immediately; file uploads are sent on Save (multipart to S3 when configured).
              </p>
            </>
          }
        />
        {footerSlot ?? (
          <button type="button" className="secondary hp-inline-editor-dismiss" onClick={onDismiss}>
            {dismissLabel}
          </button>
        )}
      </>
    )
  }

  if (editTarget.kind === 'footer') {
    return (
      <>
        <InlineEditorShell
          title="Footer"
          activeTab={activeTab}
          onTabChange={setActiveTab}
          styleTab={
            <MediaHint>Footer lines use locale defaults when empty; no separate style tokens here.</MediaHint>
          }
          layoutTab={
            <>
              <MediaHint className="hp-inline-editor-hint--flush">
                Leave a field empty to keep the default from locale files for that language.
              </MediaHint>
              {(['en', 'ur'] as const).map((lang) => (
                <div key={lang} style={{ marginTop: 10 }}>
                  <h5 className="hp-inline-editor-subhead">{lang === 'en' ? 'English' : 'Urdu'}</h5>
                  {(
                    [
                      ['taglineBefore', 'Line before bold phrase'],
                      ['taglineStrong', 'Bold phrase'],
                      ['taglineAfter', 'Line after bold phrase'],
                      ['versionLine', 'Version / build line'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={`${lang}-${key}`}>
                      {label}
                      <input
                        type="text"
                        value={(cfg.footer?.[lang] as HomepageFooterLocaleBlock | undefined)?.[key] ?? ''}
                        onChange={(e) =>
                          updateCfg({
                            footer: {
                              ...cfg.footer,
                              [lang]: {
                                ...(cfg.footer?.[lang] ?? {}),
                                [key]: e.target.value,
                              },
                            },
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              ))}
            </>
          }
          mediaTab={<MediaHint>No media attachments for the footer strip.</MediaHint>}
        />
        {footerSlot ?? (
          <button type="button" className="secondary hp-inline-editor-dismiss" onClick={onDismiss}>
            {dismissLabel}
          </button>
        )}
      </>
    )
  }

  if (editTarget.kind === 'card' && !cardForEdit) {
    return (
      <>
        <p className="muted hp-inline-editor-hint">Card configuration was not found for this tile.</p>
        {footerSlot ?? (
          <button type="button" className="secondary hp-inline-editor-dismiss" onClick={onDismiss}>
            {dismissLabel}
          </button>
        )}
      </>
    )
  }

  if (editTarget.kind === 'card' && cardForEdit) {
    const route = editTarget.route
    const iconResolved = resolveSectionMediaUrl(String(cardForEdit.icon ?? '').trim())
    const cardBgResolved = resolveSectionMediaUrl(String(cardForEdit.backgroundImage ?? '').trim())
    const bgLooksVideo =
      /\.(mp4|webm|ogg)(\?|#|$)/i.test(cardBgResolved) || /\/video\//i.test(cardBgResolved)
    const cardMediaStatus = cardBgResolved ?
        bgLooksVideo ? 'Video active'
        : 'Image active'
      : 'No media'
    const showIconImg = /^https?:\/\//i.test(String(cardForEdit.icon ?? '').trim()) || String(cardForEdit.icon ?? '').includes('/api/content/media')

    return (
      <>
        <InlineEditorShell
          title={`Card · ${route}`}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          styleTab={
            <>
              <label>
                Background style (color or gradient CSS)
                <input
                  type="text"
                  value={cardForEdit.color}
                  onChange={(e) => patchCard(route, { color: e.target.value })}
                  placeholder="e.g. linear-gradient(135deg, #1c6ea4, #0d3d5c)"
                />
              </label>
              <label>
                Background color
                <input
                  type="color"
                  value={/^#/.test(cardForEdit.color) ? cardForEdit.color : '#005f73'}
                  onChange={(e) => patchCard(route, { color: e.target.value })}
                />
              </label>
              <label>
                Text color
                <input
                  type="text"
                  value={cardForEdit.textColor}
                  onChange={(e) => patchCard(route, { textColor: e.target.value })}
                  placeholder="#ffffff"
                />
              </label>
              <label>
                Opacity ({Math.round((cardForEdit.transparency ?? 1) * 100)}%)
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round((cardForEdit.transparency ?? 1) * 100)}
                  onChange={(e) =>
                    patchCard(route, {
                      transparency: Math.min(1, Math.max(0, Number(e.target.value) / 100)),
                    })
                  }
                />
              </label>
              <label>
                Corner radius (px)
                <input
                  type="number"
                  min={0}
                  max={64}
                  value={typeof cardForEdit.borderRadius === 'number' ? cardForEdit.borderRadius : ''}
                  onChange={(e) =>
                    patchCard(route, {
                      borderRadius:
                        e.target.value === '' ? undefined : Math.min(64, Math.max(0, Number(e.target.value))),
                    })
                  }
                  placeholder="Default"
                />
              </label>
              <label className="switch-row">
                <span>Shadow</span>
                <input
                  type="checkbox"
                  checked={cardForEdit.shadow !== false}
                  onChange={(e) => patchCard(route, { shadow: e.target.checked })}
                />
              </label>
              <label>
                Font family
                <input
                  type="text"
                  value={cardForEdit.fontFamily ?? ''}
                  onChange={(e) => patchCard(route, { fontFamily: e.target.value })}
                  placeholder="e.g. Inter, Noto Sans, serif"
                />
              </label>
              <label>
                Font size
                <input
                  type="text"
                  value={cardForEdit.fontSize ?? ''}
                  onChange={(e) => patchCard(route, { fontSize: e.target.value })}
                  placeholder="e.g. 1.2rem"
                />
              </label>
              <label>
                Font weight
                <input
                  type="text"
                  value={cardForEdit.fontWeight ?? ''}
                  onChange={(e) => patchCard(route, { fontWeight: e.target.value })}
                  placeholder="e.g. 700"
                />
              </label>
              <label>
                Line height
                <input
                  type="text"
                  value={cardForEdit.lineHeight ?? ''}
                  onChange={(e) => patchCard(route, { lineHeight: e.target.value })}
                  placeholder="e.g. 1.3"
                />
              </label>
              <label>
                Letter spacing
                <input
                  type="text"
                  value={cardForEdit.letterSpacing ?? ''}
                  onChange={(e) => patchCard(route, { letterSpacing: e.target.value })}
                  placeholder="e.g. 0.01em"
                />
              </label>
              <label>
                Gradient (CSS)
                <input
                  type="text"
                  value={cardForEdit.backgroundGradient ?? ''}
                  onChange={(e) => patchCard(route, { backgroundGradient: e.target.value })}
                  placeholder="e.g. linear-gradient(135deg, #1c6ea4, #0d3d5c)"
                />
              </label>
              <MediaHint>Style changes apply instantly in preview and are saved in homepage config.</MediaHint>
            </>
          }
          layoutTab={
            <>
              <label>
                Size
                <select
                  value={cardForEdit.size}
                  onChange={(e) =>
                    patchCard(route, {
                      size: e.target.value as 'small' | 'medium' | 'large',
                    })
                  }
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </label>
              <MediaHint className="hp-inline-editor-hint--flush">
                Size drives responsive width/height behavior of the card across devices.
              </MediaHint>
              <label className="switch-row">
                <span>Enabled</span>
                <input
                  type="checkbox"
                  checked={cardForEdit.enabled !== false}
                  onChange={(e) => patchCard(route, { enabled: e.target.checked })}
                />
              </label>
              <label>
                Text alignment
                <select
                  value={cardForEdit.textAlign ?? 'left'}
                  onChange={(e) => patchCard(route, { textAlign: e.target.value as 'left' | 'center' | 'right' })}
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </label>
              <label>
                Padding
                <input
                  type="text"
                  value={cardForEdit.padding ?? ''}
                  onChange={(e) => patchCard(route, { padding: e.target.value })}
                  placeholder="e.g. 12px 14px"
                />
              </label>
              <label>
                Margin
                <input
                  type="text"
                  value={cardForEdit.margin ?? ''}
                  onChange={(e) => patchCard(route, { margin: e.target.value })}
                  placeholder="e.g. 8px 0"
                />
              </label>
              <label>
                Width
                <input
                  type="text"
                  value={cardForEdit.width ?? ''}
                  onChange={(e) => patchCard(route, { width: e.target.value })}
                  placeholder="e.g. 100%"
                />
              </label>
              <label>
                Height
                <input
                  type="text"
                  value={cardForEdit.height ?? ''}
                  onChange={(e) => patchCard(route, { height: e.target.value })}
                  placeholder="e.g. 160px"
                />
              </label>
              <label>
                Border
                <input
                  type="text"
                  value={cardForEdit.border ?? ''}
                  onChange={(e) => patchCard(route, { border: e.target.value })}
                  placeholder="e.g. 1px solid rgba(255,255,255,0.3)"
                />
              </label>
              <label>
                Title (English)
                <input
                  type="text"
                  value={toBi(cardForEdit.title).en}
                  onChange={(e) =>
                    patchCard(route, {
                      title: { ...toBi(cardForEdit.title), en: e.target.value },
                    })
                  }
                />
              </label>
              <label>
                Title (Urdu)
                <input
                  type="text"
                  dir="rtl"
                  placeholder="Urdu text"
                  value={toBi(cardForEdit.title).ur}
                  onChange={(e) =>
                    patchCard(route, {
                      title: { ...toBi(cardForEdit.title), ur: e.target.value },
                    })
                  }
                />
              </label>
              <label>
                Subtitle (English)
                <input
                  type="text"
                  value={toBi(cardForEdit.subtitle).en}
                  onChange={(e) =>
                    patchCard(route, {
                      subtitle: { ...toBi(cardForEdit.subtitle), en: e.target.value },
                    })
                  }
                />
              </label>
              <label>
                Subtitle (Urdu)
                <input
                  type="text"
                  dir="rtl"
                  placeholder="Urdu text"
                  value={toBi(cardForEdit.subtitle).ur}
                  onChange={(e) =>
                    patchCard(route, {
                      subtitle: { ...toBi(cardForEdit.subtitle), ur: e.target.value },
                    })
                  }
                />
              </label>
            </>
          }
          mediaTab={
            <>
              <MediaHint>Card media is upload-only. Manual media URLs are disabled for uploads.</MediaHint>
              <p className="hp-inline-editor-active-line">
                <strong>Active media status:</strong> <span>{cardMediaStatus}</span>
              </p>
              <ActiveMediaLine label="Icon value" value={String(cardForEdit.icon ?? '')} />
              <ActiveMediaLine label="Card background URL" value={String(cardForEdit.backgroundImage ?? '')} />
              {showIconImg && iconResolved ?
                <div className="hp-inline-editor-preview">
                  <span className="hp-inline-editor-preview-label">Icon preview</span>
                  <img src={iconResolved} alt="" className="hp-inline-editor-preview-img hp-inline-editor-preview-img--icon" />
                </div>
              : null}
              {cardBgResolved ?
                <div className="hp-inline-editor-preview">
                  <span className="hp-inline-editor-preview-label">Background preview</span>
                  {bgLooksVideo ?
                    <video src={cardBgResolved} className="hp-inline-editor-preview-video" controls muted playsInline />
                  : <img src={cardBgResolved} alt="" className="hp-inline-editor-preview-img" />}
                </div>
              : null}
              <label>
                Icon (emoji or image URL)
                <input
                  type="text"
                  value={cardForEdit.icon}
                  onChange={(e) => patchCard(route, { icon: e.target.value })}
                />
              </label>
              <button
                type="button"
                className="secondary hp-inline-editor-fullbtn"
                onClick={() =>
                  patchCard(route, {
                    icon: homeCardMeta[route]?.icon ?? '📌',
                  })
                }
              >
                Reset icon to default
              </button>
              {cardEditIndex >= 0 ?
                <>
                  <label>
                    Upload icon image (Save; S3)
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (!f) return
                        setPendingCardIconByIndex((prev) => ({ ...prev, [cardEditIndex]: f }))
                      }}
                    />
                  </label>
                  {pendingCardIconByIndex[cardEditIndex] ?
                    <p className="muted hp-inline-editor-hint">
                      Pending icon: {pendingCardIconByIndex[cardEditIndex].name}{' '}
                      <button
                        type="button"
                        className="secondary"
                        onClick={() =>
                          setPendingCardIconByIndex((prev) => {
                            const n = { ...prev }
                            delete n[cardEditIndex]
                            return n
                          })
                        }
                      >
                        Clear
                      </button>
                    </p>
                  : null}
                  <label>
                    Upload card media (image/video · Save; S3)
                    <input
                      type="file"
                      accept="image/*,video/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (!f) return
                        setPendingCardBgByIndex((prev) => ({ ...prev, [cardEditIndex]: f }))
                      }}
                    />
                  </label>
                  {pendingCardBgByIndex[cardEditIndex] ?
                    <p className="muted hp-inline-editor-hint">
                      Pending background: {pendingCardBgByIndex[cardEditIndex].name}{' '}
                      <button
                        type="button"
                        className="secondary"
                        onClick={() =>
                          setPendingCardBgByIndex((prev) => {
                            const n = { ...prev }
                            delete n[cardEditIndex]
                            return n
                          })
                        }
                      >
                        Clear
                      </button>
                    </p>
                  : null}
                  <div className="hp-inline-editor-remove-row">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => patchCard(route, { backgroundImage: '' })}
                    >
                      Remove saved card background
                    </button>
                  </div>
                </>
              : null}
            </>
          }
        />
        {footerSlot ?? (
          <button type="button" className="secondary hp-inline-editor-dismiss" onClick={onDismiss}>
            {dismissLabel}
          </button>
        )}
      </>
    )
  }

  return null
}
