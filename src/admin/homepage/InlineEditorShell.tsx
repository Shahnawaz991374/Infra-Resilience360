import type { ReactNode } from 'react'

export type InlineEditorTabId = 'style' | 'layout' | 'media'

const TAB_LABELS: Record<InlineEditorTabId, string> = {
  style: 'Style',
  layout: 'Layout',
  media: 'Media',
}

type InlineEditorShellProps = {
  title: string
  activeTab: InlineEditorTabId
  onTabChange: (tab: InlineEditorTabId) => void
  styleTab: ReactNode
  layoutTab: ReactNode
  mediaTab: ReactNode
}

/** Shared tab chrome for homepage inline editors (matches background / page editor structure). */
export function InlineEditorShell({
  title,
  activeTab,
  onTabChange,
  styleTab,
  layoutTab,
  mediaTab,
}: InlineEditorShellProps) {
  const tabs = (['style', 'layout', 'media'] as const).map((id) => (
    <button
      key={id}
      type="button"
      role="tab"
      aria-selected={activeTab === id}
      id={`hp-tab-${id}`}
      className={activeTab === id ? 'r360-cms-tab active' : 'r360-cms-tab'}
      onClick={() => onTabChange(id)}
    >
      {TAB_LABELS[id]}
    </button>
  ))

  return (
    <div className="hp-inline-editor">
      <h4 className="hp-inline-editor-title">{title}</h4>
      <div className="r360-cms-tabs hp-inline-editor-tabs" role="tablist" aria-label="Editor sections">
        {tabs}
      </div>
      <div
        className="r360-cms-tab-panel hp-inline-editor-panel"
        role="tabpanel"
        aria-labelledby={`hp-tab-${activeTab}`}
      >
        {activeTab === 'style' && styleTab}
        {activeTab === 'layout' && layoutTab}
        {activeTab === 'media' && mediaTab}
      </div>
    </div>
  )
}
