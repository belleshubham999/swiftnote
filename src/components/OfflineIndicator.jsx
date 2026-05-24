import { useState, useEffect } from 'react'
import { WifiOff } from 'lucide-react'
import { offlineManager } from '../services/offline'

export default function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(true)

  useEffect(() => {
    // Only show in production (offline works with service workers in prod build)
    if (import.meta.env.DEV) {
      return
    }

    // Subscribe to online/offline changes
    const unsubscribe = offlineManager.subscribe(online => {
      setIsOnline(online)
    })

    return unsubscribe
  }, [])

  if (isOnline || import.meta.env.DEV) {
    return null // Don't show when online or in dev mode
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 max-w-sm bg-amber-100 dark:bg-amber-900 border border-amber-400 dark:border-amber-600 rounded-lg p-3 flex items-center gap-2 shadow-lg z-50">
      <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-300 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
          You're offline
        </p>
        <p className="text-xs text-amber-800 dark:text-amber-200">
          Using cached data. Changes will sync when online.
        </p>
      </div>
    </div>
  )
}
