/**
 * Offline detection and notification service
 */

export class OfflineManager {
  constructor() {
    this.isOnline = navigator.onLine
    this.listeners = []
    this.init()
  }

  init() {
    // Listen for online/offline events
    window.addEventListener('online', () => {
      this.setOnline(true)
    })
    window.addEventListener('offline', () => {
      this.setOnline(false)
    })

    // Periodically check connectivity via network information API
    if ('connection' in navigator) {
      navigator.connection?.addEventListener('change', () => {
        this.checkConnectivity()
      })
    }
  }

  setOnline(isOnline) {
    if (this.isOnline !== isOnline) {
      this.isOnline = isOnline
      this.notifyListeners()
    }
  }

  checkConnectivity() {
    // Use fetch to verify actual connectivity
    if (navigator.onLine) {
      fetch('/favicon.svg', { 
        method: 'HEAD',
        mode: 'no-cors',
        cache: 'no-store'
      })
        .then(() => {
          this.setOnline(true)
        })
        .catch(() => {
          this.setOnline(false)
        })
    } else {
      this.setOnline(false)
    }
  }

  subscribe(callback) {
    this.listeners.push(callback)
    // Call immediately with current state
    callback(this.isOnline)
    // Return unsubscribe function
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback)
    }
  }

  notifyListeners() {
    this.listeners.forEach(listener => {
      listener(this.isOnline)
    })
  }

  getStatus() {
    return {
      isOnline: this.isOnline,
      message: this.isOnline ? 'Online' : 'Offline - Working with cached data'
    }
  }
}

export const offlineManager = new OfflineManager()
