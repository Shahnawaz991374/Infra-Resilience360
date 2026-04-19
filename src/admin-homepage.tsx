import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './admin/homepage-wysiwyg.css'
import { HomepageWysiwygApp } from './admin/homepage/HomepageWysiwygApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HomepageWysiwygApp />
  </StrictMode>,
)
