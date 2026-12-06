import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// Restore a deep link bounced through GitHub Pages' 404.html fallback.
const redirect = sessionStorage.getItem('ezkos:redirect')
if (redirect) {
  sessionStorage.removeItem('ezkos:redirect')
  history.replaceState(null, '', redirect)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
