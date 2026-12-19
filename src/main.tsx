import { preloadFeatures } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { guardViewport } from './lib/viewport'
import './styles/globals.css'

// Offline support and silent updates. The new version takes over on the next launch.
// Skipped when the app is embedded in another page, where a service worker cannot be installed.
if (window.self === window.top) registerSW({ immediate: true })

guardViewport()

// Layout and drag code is fetched on demand; warm it up so the first reorder is instant.
void preloadFeatures()

// iOS only applies :active styles when a touch listener exists somewhere on the page.
document.addEventListener('touchstart', () => {}, { passive: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
