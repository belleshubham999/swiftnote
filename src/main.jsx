import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

// Register service worker for offline support (web only, not Electron)
if ('serviceWorker' in navigator && !window.electronAPI) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js?v=' + Date.now(), {
      scope: '/'
    })
      .then(reg => {
        console.log('[App] SW registered successfully')
        
        // Check for updates every 30 seconds
        setInterval(() => {
          console.log('[App] Checking for SW updates...')
          reg.update()
            .then(() => {
              console.log('[App] SW update check complete')
            })
            .catch(err => console.error('[App] SW update check failed:', err))
        }, 30000)
        
        // Listen for new service worker
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing
          console.log('[App] New SW found, installing...')
          
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // New SW installed and ready
              console.log('[App] New SW ready, will update on next page load')
            }
          })
        })
      })
      .catch(err => console.error('[App] SW registration failed:', err))
  })

  // Clear old caches on app startup
  if ('caches' in window) {
    caches.keys().then(cacheNames => {
      console.log('[App] Found caches:', cacheNames)
      // Delete all caches to force refresh
      cacheNames.forEach(cacheName => {
        if (cacheName.includes('swiftnote')) {
          caches.delete(cacheName).then(() => {
            console.log('[App] Deleted cache:', cacheName)
          })
        }
      })
    })
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)