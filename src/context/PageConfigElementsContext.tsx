import { createContext, useContext, type ReactNode } from 'react'
import type { UniversalElementPayload } from '../admin/universalEditTypes'
import type { Language } from '../types/sectionKeys'

export type PageConfigElementsContextValue = {
  pageSlug: string
  elements: Record<string, UniversalElementPayload>
  reload: () => Promise<void>
  language: Language
}

const PageConfigElementsContext = createContext<PageConfigElementsContextValue | null>(null)

export function PageConfigElementsProvider({
  value,
  children,
}: {
  value: PageConfigElementsContextValue
  children: ReactNode
}) {
  return <PageConfigElementsContext.Provider value={value}>{children}</PageConfigElementsContext.Provider>
}

export function usePageConfigElementsContext(): PageConfigElementsContextValue | null {
  return useContext(PageConfigElementsContext)
}
