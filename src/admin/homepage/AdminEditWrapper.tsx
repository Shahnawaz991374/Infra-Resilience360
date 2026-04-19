import type { ReactNode } from 'react'

/**
 * Admin iframe only: wraps the same shell + grid as the public app (`HomePageView` + `HomePageHomeBody`).
 * Click targets and hover outlines live on those components; the floating editor is portaled by `HomepageWysiwygApp`
 * so it stacks above the canvas.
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
