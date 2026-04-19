import { createContext, useContext, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'

type Value = {
  pageSlug: string
  setPageSlug: Dispatch<SetStateAction<string>>
}

const AdminUniversalPageContext = createContext<Value | null>(null)

export function AdminUniversalPageProvider({ children }: { children: ReactNode }) {
  const [pageSlug, setPageSlug] = useState('homepage')
  const value = useMemo(() => ({ pageSlug, setPageSlug }), [pageSlug])
  return <AdminUniversalPageContext.Provider value={value}>{children}</AdminUniversalPageContext.Provider>
}

export function useAdminUniversalPage(): Value | null {
  return useContext(AdminUniversalPageContext)
}
