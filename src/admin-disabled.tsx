import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AdministrativeEditingDisabled } from './components/AdministrativeEditingDisabled'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdministrativeEditingDisabled />
  </StrictMode>,
)
