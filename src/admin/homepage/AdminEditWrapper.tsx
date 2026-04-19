import type { ReactNode } from 'react'

/**
 * Admin iframe only: wraps the real user homepage shell for WYSIWYG editing.
 * Does not render alternative layout — only scopes the edit canvas and exposes data attributes for styling/QA.
 */
export function AdminEditWrapper({
  isEditMode,
  children,
}: {
  isEditMode: boolean
  children: ReactNode
}) {
  return (
    <div
      className="admin-homepage-edit-wrapper"
      data-admin-hp-edit={isEditMode ? 'true' : 'false'}
    >
      {children}
    </div>
  )
}
