import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AdministrativeEditingDisabled } from './components/AdministrativeEditingDisabled'

/** Legacy homepage CMS entry — permanently read-only. */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdministrativeEditingDisabled />
  </StrictMode>,
)
