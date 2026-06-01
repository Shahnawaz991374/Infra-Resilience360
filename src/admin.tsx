import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AdministrativeEditingDisabled } from './components/AdministrativeEditingDisabled'

/** Legacy admin entry — permanently read-only; public app uses `main.tsx` / `index.html`. */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdministrativeEditingDisabled />
  </StrictMode>,
)
