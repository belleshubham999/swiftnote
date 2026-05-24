import { useState, useEffect } from 'react'
import { Minus, Square, X } from 'lucide-react'

export default function CustomTitlebar() {
  const [isMaximized, setIsMaximized] = useState(false)
  const [darkMode, setDarkMode] = useState(false)

  useEffect(() => {
    console.log('[CustomTitlebar] Mounted, electronAPI:', !!window.electronAPI)
    if (!window.electronAPI) return

    const checkMaximized = async () => {
      try {
        const maxState = await window.electronAPI.window.isMaximized()
        setIsMaximized(maxState)
      } catch (err) {
        console.error('Error checking maximized state:', err)
      }
    }
    checkMaximized()

    // Check periodically since IPC doesn't have event listeners
    const interval = setInterval(checkMaximized, 500)
    
    // Check dark mode
    const checkDarkMode = () => {
      setDarkMode(document.documentElement.classList.contains('dark'))
    }
    checkDarkMode()
    
    const observer = new MutationObserver(checkDarkMode)
    observer.observe(document.documentElement, { attributes: true })
    
    return () => {
      clearInterval(interval)
      observer.disconnect()
    }
  }, [])

  const handleMinimize = () => {
    if (window.electronAPI) window.electronAPI.window.minimize()
  }

  const handleMaximize = async () => {
    if (window.electronAPI) {
      await window.electronAPI.window.maximize()
      const maxState = await window.electronAPI.window.isMaximized()
      setIsMaximized(maxState)
    }
  }

  const handleClose = () => {
    if (window.electronAPI) window.electronAPI.window.close()
  }

  return (
    <div
      className="fixed top-0 left-0 right-0 h-12 flex items-center justify-center px-4 select-none border-b transition-all z-50"
      style={{
        WebkitAppRegion: 'drag',
        backgroundColor: darkMode ? '#2d1b46' : '#f8fafc',
        backgroundImage: darkMode
          ? 'linear-gradient(135deg, rgba(255, 255, 255, 0.07) 0%, rgba(255, 255, 255, 0.03) 100%)'
          : 'linear-gradient(135deg, rgba(255, 255, 255, 0.4) 0%, rgba(255, 255, 255, 0.2) 100%)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottomColor: darkMode ? 'rgba(216, 180, 254, 0.15)' : 'rgba(0, 0, 0, 0.08)',
        boxShadow: darkMode
          ? 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 4px 16px rgba(0, 0, 0, 0.4)'
          : 'inset 0 1px 0 rgba(255, 255, 255, 0.5), 0 4px 12px rgba(0, 0, 0, 0.08)'
      }}
    >
      {/* Title with icon - Centered */}
      <div className="flex items-center gap-2.5">
        <img 
          src="./favicon.ico"
          alt="SwiftNote"
          className="w-5 h-5 object-contain"
          style={{ imageRendering: 'crisp-edges' }}
          onError={(e) => {
            console.log('Favicon failed to load from:', e.target.src)
            e.target.style.display = 'none'
          }}
        />
        <span
          className="text-base"
          style={{
            color: darkMode ? '#ffffff' : '#4c1d95',
            fontWeight: 600,
            letterSpacing: '0.3px'
          }}
        >
          SwiftNote
        </span>
      </div>

      {/* Window Controls - Right side */}
      <div
        className="absolute right-0 flex items-center gap-3 pr-4"
        style={{ WebkitAppRegion: 'no-drag' }}
      >
        {/* Minimize */}
        <button
          onClick={handleMinimize}
          className="group relative w-8 h-8 flex items-center justify-center rounded-full transition-all duration-200 hover:scale-110 active:scale-95"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0)' }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = darkMode
              ? 'rgba(125, 211, 252, 0.2)'
              : 'rgba(14, 165, 233, 0.15)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0)'
          }}
          title="Minimize"
        >
          <Minus
            className="w-4 h-4"
            style={{ color: darkMode ? '#d8b4fe' : '#7c3aed' }}
            strokeWidth={2.5}
          />
        </button>

        {/* Maximize */}
        <button
          onClick={handleMaximize}
          className="group relative w-8 h-8 flex items-center justify-center rounded-full transition-all duration-200 hover:scale-110 active:scale-95"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0)' }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = darkMode
              ? 'rgba(134, 239, 172, 0.2)'
              : 'rgba(16, 185, 129, 0.15)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0)'
          }}
          title={isMaximized ? 'Restore' : 'Maximize'}
        >
          <Square
            className="w-4 h-4"
            strokeWidth={2}
            style={{
              color: darkMode ? '#d8b4fe' : '#7c3aed',
              fill: isMaximized ? (darkMode ? '#d8b4fe' : '#7c3aed') : 'none'
            }}
          />
        </button>

        {/* Close */}
        <button
          onClick={handleClose}
          className="group relative w-8 h-8 flex items-center justify-center rounded-full transition-all duration-200 hover:scale-110 active:scale-95"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0)' }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = darkMode
              ? 'rgba(252, 165, 165, 0.2)'
              : 'rgba(239, 68, 68, 0.15)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0)'
          }}
          title="Close"
        >
          <X
            className="w-4 h-4"
            style={{ color: darkMode ? '#d8b4fe' : '#7c3aed' }}
            strokeWidth={2.5}
          />
        </button>
      </div>
    </div>
  )
}
