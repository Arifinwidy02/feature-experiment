import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { loadDevFeatureFlagOverrides } from '@/services/dev-feature-flag.service'

if (import.meta.env.DEV) {
  loadDevFeatureFlagOverrides()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
