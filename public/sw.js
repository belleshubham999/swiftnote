// Cache version - increment this to bust all caches
const CACHE_VERSION = 'swiftnote-v2-' + Date.now()
const CACHE = CACHE_VERSION

// App shell - MUST be cached for offline to work
const APP_SHELL = [
  '/',
  '/index.html'
]

self.addEventListener('install', event => {
  console.log('[SW] Installing - version:', CACHE_VERSION)
  event.waitUntil(
    caches.open(CACHE).then(cache => {
      console.log('[SW] Caching app shell')
      return cache.addAll(APP_SHELL)
        .then(() => {
          console.log('[SW] App shell cached successfully')
        })
        .catch(err => {
          console.error('[SW] Failed to cache app shell:', err)
          // Continue even if cache fails
        })
    })
  )
  self.skipWaiting() // Activate immediately
})

self.addEventListener('activate', event => {
  console.log('[SW] Activating')
  event.waitUntil(
    caches.keys().then(cacheNames => {
      console.log('[SW] Found caches:', cacheNames)
      return Promise.all(
        cacheNames
          .filter(name => {
            // Delete all old caches
            const isOld = name !== CACHE
            if (isOld) {
              console.log('[SW] Deleting old cache:', name)
            }
            return isOld
          })
          .map(name => caches.delete(name))
      )
    })
  )
  self.clients.claim() // Take control immediately
})

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  
  // Only handle same-origin GET requests
  if (url.origin !== self.location.origin) return
  if (request.method !== 'GET') return

  // CRITICAL: Handle navigation requests (page refreshes, redirects)
  if (request.mode === 'navigate') {
    console.log('[SW] Navigation request - always fetch fresh')
    event.respondWith(
      fetch(request)
        .then(response => {
          // Always cache successful navigations
          if (response && response.status === 200) {
            caches.open(CACHE).then(cache => {
              cache.put(request, response.clone())
            })
          }
          return response
        })
        .catch(err => {
          // Offline: serve cached index.html for any navigation
          console.log('[SW] Offline - serving cached index.html')
          return caches.match('/index.html')
        })
    )
    return
  }

  // For JS, CSS, images: network first, then cache
  event.respondWith(
    fetch(request)
      .then(response => {
        // Cache successful responses
        if (response && response.status === 200) {
          console.log('[SW] Fetched and caching:', request.url)
          caches.open(CACHE).then(cache => {
            cache.put(request, response.clone())
          })
        }
        return response
      })
      .catch(err => {
        // Network failed, try cache
        console.log('[SW] Network failed, trying cache:', request.url)
        return caches.match(request)
          .then(cached => {
            if (cached) {
              console.log('[SW] Served from cache:', request.url)
              return cached
            }
            console.log('[SW] Not cached and offline:', request.url)
            return new Response('Offline', { status: 503 })
          })
      })
  )
})
