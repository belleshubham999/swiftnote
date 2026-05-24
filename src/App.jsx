import { useState, useEffect } from 'react'
import { FileText, Plus, Search, Settings, Moon, Sun, Palette, Calendar as CalendarIcon, Minus, Square, X, Music, Download } from 'lucide-react'
import { noteService, tagService, settingsService, fsDB } from './services/fileSystemDB'
import { whiteboardService } from './services/whiteboardDB'
import Sidebar from './components/Sidebar'
import NoteList from './components/NoteList'
import NoteEditor from './components/NoteEditor'
import SettingsModal from './components/SettingsModal'
import MobileMenu from './components/MobileMenu'
import OfflineIndicator from './components/OfflineIndicator'
import WhiteboardList from './components/WhiteboardList'
import WhiteboardEditor from './components/WhiteboardEditor'
import Calendar from './components/Calendar'
import RankModal from './components/RankModal'
import CustomTitlebar from './components/CustomTitlebar'
import AudioRecorder from './components/AudioRecorder'

import './App.css'

function App() {
  const [notes, setNotes] = useState([])
  const [tags, setTags] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTag, setSelectedTag] = useState(null)
  const [selectedNoteId, setSelectedNoteId] = useState(null)
  const [showEditor, setShowEditor] = useState(false)
  const [darkMode, setDarkMode] = useState(false)
  const [filter, setFilter] = useState('all')
  const [isLoading, setIsLoading] = useState(true)
  const [showPermissionRequest, setShowPermissionRequest] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [folderPath, setFolderPath] = useState('')
  const [showMobileSidebar, setShowMobileSidebar] = useState(false)
  const [mode, setMode] = useState('notes') // 'notes', 'whiteboards', 'calendar', or 'audio'
  const [selectedWhiteboardId, setSelectedWhiteboardId] = useState(null)
  const [showRankModal, setShowRankModal] = useState(false)
  const [isElectron, setIsElectron] = useState(false)
  const [isMaximized, setIsMaximized] = useState(false)

  // Initialize on first load
  useEffect(() => {
    initializeApp()
    // Check for Electron API
    if (typeof window.electronAPI !== 'undefined') {
      setIsElectron(true)
      checkWindowState()
      // Check window state periodically
      const interval = setInterval(checkWindowState, 500)
      return () => clearInterval(interval)
    }
  }, [])

  const checkWindowState = async () => {
    if (window.electronAPI?.window?.isMaximized) {
      try {
        const maxed = await window.electronAPI.window.isMaximized()
        setIsMaximized(maxed)
      } catch (err) {
        console.error('Error checking window state:', err)
      }
    }
  }

  const handleMinimize = () => window.electronAPI?.window?.minimize?.()
  const handleMaximize = () => {
    window.electronAPI?.window?.maximize?.()
    setTimeout(checkWindowState, 100)
  }
  const handleClose = () => window.electronAPI?.window?.close?.()

  async function initializeApp() {
    try {
      // For Electron: This will auto-initialize with ~/swiftnote folder
      // For Web: This will try to use persisted handle
      console.log('Attempting to initialize...')
      await fsDB.init()
      console.log('Successfully initialized')
      
      // If successful, load data immediately
      await loadData()
    } catch (error) {
      // Only web apps without persisted folder reach here
      console.log('Folder not initialized yet:', error.message)
      setShowPermissionRequest(true)
      setIsLoading(false)
    }
  }

  async function handleRequestPermission() {
    // Web only: Request folder selection (requires user gesture - we have it from click)
    setShowPermissionRequest(false)
    setIsLoading(true)
    
    try {
      console.log('Requesting folder selection...')
      await fsDB.initWithPermission()
      console.log('Folder selected and initialized successfully')
      
      // Load data immediately
      await loadData()
    } catch (error) {
      console.error('Failed to select folder:', error.name, error.message)
      if (error.name === 'AbortError') {
        // User cancelled directory picker
        console.log('User cancelled folder selection')
        setShowPermissionRequest(true)
        setIsLoading(false)
      } else {
        console.log('Error details:', error.name, error.message)
        // Show brief message and retry
        setShowPermissionRequest(true)
        setIsLoading(false)
      }
    }
  }

  async function loadData() {
    try {
      const [notesData, tagsData] = await Promise.all([
        noteService.getAll(),
        tagService.getAll()
      ])
      
      setNotes(notesData)
      setTags(tagsData)
      
      // Load settings
      const savedDarkMode = await settingsService.get('darkMode')
      if (savedDarkMode !== null) {
        setDarkMode(savedDarkMode)
        document.documentElement.classList.toggle('dark', savedDarkMode)
      }

      // Get folder path for settings
      if (fsDB.dbHandle) {
        try {
          setFolderPath(fsDB.dbHandle.name)
        } catch (err) {
          console.warn('Could not get folder name:', err)
        }
      }
    } catch (error) {
      console.error('Failed to load data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  // Filter notes
  const filteredNotes = notes
    .filter(note => {
      // Never show deleted notes except in trash
      if (note.isDeleted && filter !== 'trash') return false
      
      // Filter by status
      if (filter === 'pinned' && !note.isPinned) return false
      if (filter === 'trash' && !note.isDeleted) return false
      
      // Filter by tag
      if (selectedTag && !note.tags.includes(selectedTag)) return false
      
      // Filter by search query
      if (!searchQuery) return true
      
      const query = searchQuery.toLowerCase()
      return (
        note.title.toLowerCase().includes(query) ||
        note.content.toLowerCase().includes(query) ||
        note.tags.some(tag => tag.toLowerCase().includes(query))
      )
    })
    .sort((a, b) => {
      // Pinned first, then by update date
      if (a.isPinned && !b.isPinned) return -1
      if (!a.isPinned && b.isPinned) return 1
      return new Date(b.updatedAt) - new Date(a.updatedAt)
    })

  // Stats
  const stats = {
    totalNotes: notes.length,
    totalWords: notes.reduce((sum, note) => sum + (note.wordCount || 0), 0),
    pinnedCount: notes.filter(n => n.isPinned).length
  }

  // Handlers
  function handleCreateNote() {
    setSelectedNoteId(null)
    setShowEditor(true)
  }

  function handleSelectNote(id) {
    const note = notes.find(n => n.id === id)
    if (note && note.isDeleted) return
    setSelectedNoteId(id)
    setShowEditor(true)
  }

  function handleCloseEditor() {
    setShowEditor(false)
    setSelectedNoteId(null)
    loadData() // Refresh notes
  }

  async function restoreNote(id) {
    await noteService.update(id, { isDeleted: false })
    loadData()
  }

  async function permanentlyDeleteNote(id) {
    if (confirm('Permanently delete this note? This cannot be undone.')) {
      await noteService.delete(id)
      loadData()
    }
  }

  function toggleDarkMode() {
    const newDarkMode = !darkMode
    setDarkMode(newDarkMode)
    document.documentElement.classList.toggle('dark', newDarkMode)
    settingsService.set('darkMode', newDarkMode)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  // Permission request screen (first time)
  if (showPermissionRequest) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-900">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 max-w-md w-full mx-4">
          <div className="mb-6">
            <div className="flex items-center space-x-2 mb-2">
              <FileText className="w-8 h-8 text-primary-600" />
              <h2 className="text-2xl font-bold">SwiftNote</h2>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">Your secure local notes</p>
          </div>

          <div className="mb-6 p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
            <h3 className="font-semibold text-blue-900 dark:text-blue-200 mb-2">File System Access Required</h3>
            <p className="text-sm text-blue-800 dark:text-blue-300 mb-3">
              SwiftNote needs access to your file system to store your notes securely.
            </p>
            <p className="text-xs text-blue-700 dark:text-blue-400 font-mono bg-white dark:bg-gray-900 p-2 rounded">
              Recommended folder: ~/swiftnote
            </p>
          </div>

          <button
            onClick={handleRequestPermission}
            className="w-full px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium mb-3"
          >
            Grant Permission & Select Folder
          </button>

          <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
            Your notes are stored on your computer only. No data leaves your device.
          </p>
          <p className="text-xs text-gray-600 dark:text-gray-500 text-center mt-2">
            <span className="font-semibold">Note:</span> Navigate to your home folder, then open or create a folder named <span className="font-mono">swiftnote</span>
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 transition-colors flex flex-col">
      {/* Custom Titlebar */}
      {isElectron && <CustomTitlebar />}
      
      {/* Offline Indicator */}
      <OfflineIndicator />
      
      {/* Main Layout */}
      <div className="flex flex-1 overflow-hidden pt-10">
        {/* Sidebar - Desktop */}
        <div className="hidden lg:block">
          <Sidebar 
            tags={tags}
            selectedTag={selectedTag}
            onSelectTag={setSelectedTag}
            onCreateNote={handleCreateNote}
            filter={filter}
            onFilterChange={setFilter}
            mode={mode}
            onModeChange={setMode}
          />
        </div>

        {/* Sidebar - Mobile Overlay */}
        {showMobileSidebar && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
            onClick={() => setShowMobileSidebar(false)}
          />
        )}
        <div className={`fixed left-0 top-0 h-full z-50 transform transition-transform lg:hidden ${showMobileSidebar ? 'translate-x-0' : '-translate-x-full'}`}>
          <Sidebar 
            tags={tags}
            selectedTag={selectedTag}
            onSelectTag={(tag) => {
              setSelectedTag(tag)
              setShowMobileSidebar(false)
            }}
            onCreateNote={() => {
              handleCreateNote()
              setShowMobileSidebar(false)
            }}
            filter={filter}
            onFilterChange={(f) => {
              setFilter(f)
              setShowMobileSidebar(false)
            }}
            mode={mode}
            onModeChange={(m) => {
              setMode(m)
              setShowMobileSidebar(false)
            }}
          />
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header */}
          <header className="flex items-center justify-between p-3 md:p-4 border-b border-gray-200 dark:border-gray-800 flex-wrap gap-3">
            <div className="flex items-center space-x-2 md:space-x-4">
              {/* Mobile Menu */}
              <MobileMenu 
                isOpen={showMobileSidebar}
                onToggle={() => setShowMobileSidebar(!showMobileSidebar)}
              />

              <div className="flex items-center space-x-2">
                 <img src="./favicon.ico" alt="SwiftNote" className="w-5 md:w-6 h-5 md:h-6" onError={(e) => e.target.style.display = 'none'} />
                 <h1 className="text-lg md:text-xl font-semibold sr-only">SwiftNote</h1>
                 <span className="text-lg md:text-xl font-semibold" aria-hidden="true">SwiftNote</span>
               </div>
            </div>
              
            {/* Search - Hide on small mobile, show on tablet+ */}
            <div className="relative hidden sm:block flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                id="search-notes-desktop"
                name="search-notes"
                type="text"
                placeholder="Search..."
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex items-center space-x-2">
              {/* New Note Button - Icon on mobile, text on desktop */}
              <button
                onClick={handleCreateNote}
                aria-label="Create new note"
                className="px-2 md:px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-1 md:space-x-2 text-sm"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden md:inline">New</span>
              </button>

              {/* Calendar Toggle */}
              <button
                onClick={() => {
                  setMode(mode === 'calendar' ? 'notes' : 'calendar')
                  setShowEditor(false)
                  setSelectedNoteId(null)
                  setSelectedWhiteboardId(null)
                }}
                aria-label={mode === 'calendar' ? 'Switch to notes' : 'View calendar'}
                className={`px-3 md:px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 text-sm ${
                  mode === 'calendar'
                    ? 'bg-primary-100 dark:bg-primary-900 text-primary-600 dark:text-primary-400'
                    : 'hover:bg-gray-200 dark:hover:bg-gray-800'
                }`}
                title={mode === 'calendar' ? 'Go to Notes' : 'View calendar'}
              >
                <CalendarIcon className="w-4 md:w-5 h-4 md:h-5" />
                <span className="hidden md:inline">{mode === 'calendar' ? 'Notes' : 'Calendar'}</span>
              </button>

              {/* Whiteboard Toggle */}
              <button
                onClick={() => {
                  setMode(mode === 'whiteboards' ? 'notes' : 'whiteboards')
                  setShowEditor(false)
                  setSelectedNoteId(null)
                  setSelectedWhiteboardId(null)
                }}
                aria-label={mode === 'whiteboards' ? 'Switch to notes' : 'View whiteboards'}
                className={`px-3 md:px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 text-sm ${
                  mode === 'whiteboards'
                    ? 'bg-primary-100 dark:bg-primary-900 text-primary-600 dark:text-primary-400'
                    : 'hover:bg-gray-200 dark:hover:bg-gray-800'
                }`}
                title={mode === 'whiteboards' ? 'Go to Notes' : 'View whiteboards'}
              >
                <Palette className="w-4 md:w-5 h-4 md:h-5" />
                <span className="hidden md:inline">{mode === 'whiteboards' ? 'Notes' : 'Whiteboard'}</span>
              </button>

              {/* Audio Toggle */}
              <button
                onClick={() => {
                  setMode(mode === 'audio' ? 'notes' : 'audio')
                  setShowEditor(false)
                  setSelectedNoteId(null)
                  setSelectedWhiteboardId(null)
                }}
                aria-label={mode === 'audio' ? 'Switch to notes' : 'View audio'}
                className={`px-3 md:px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 text-sm ${
                  mode === 'audio'
                    ? 'bg-primary-100 dark:bg-primary-900 text-primary-600 dark:text-primary-400'
                    : 'hover:bg-gray-200 dark:hover:bg-gray-800'
                }`}
                title={mode === 'audio' ? 'Go to Notes' : 'View audio'}
              >
                <Music className="w-4 md:w-5 h-4 md:h-5" />
                <span className="hidden md:inline">{mode === 'audio' ? 'Notes' : 'Audio'}</span>
              </button>

              {/* Dark Mode Toggle */}
              <button
                onClick={toggleDarkMode}
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800"
                title="Toggle dark mode"
              >
                {darkMode ? <Sun className="w-4 md:w-5 h-4 md:h-5" /> : <Moon className="w-4 md:w-5 h-4 md:h-5" />}
              </button>

              {/* Download App Button - Only show on web */}
              {!isElectron && (
                <a
                  href="https://drive.usercontent.google.com/download?id=1RWv81Y092Ef262a9RE-3KJMEUO-Crsnv&export=download&confirm=t"
                  download="SwiftNote-1.0.0.exe"
                  aria-label="Download SwiftNote app"
                  className="px-2 md:px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-1 md:space-x-2 text-sm"
                  title="Download Windows app"
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden md:inline">Download App</span>
                </a>
              )}

              {/* Settings */}
              <button
                onClick={() => setShowSettings(true)}
                aria-label="Open settings"
                className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800"
                title="Settings"
              >
                <Settings className="w-4 md:w-5 h-4 md:h-5" />
              </button>
            </div>
          </header>

          {/* Search Bar - Mobile only */}
          <div className="px-3 py-2 border-b border-gray-200 dark:border-gray-800 sm:hidden">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                id="search-notes-mobile"
                name="search-notes"
                type="text"
                placeholder="Search notes..."
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {/* Stats Bar */}
          <div className="px-4 py-2 bg-gray-100 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-6 text-sm">
                <div>
                  <span className="font-medium">{stats.totalNotes}</span>
                  <span className="text-gray-500 dark:text-gray-400 ml-1">notes</span>
                </div>
                <div>
                  <span className="font-medium">{stats.totalWords}</span>
                  <span className="text-gray-500 dark:text-gray-400 ml-1">words</span>
                </div>
                <div>
                  <span className="font-medium">{stats.pinnedCount}</span>
                  <span className="text-gray-500 dark:text-gray-400 ml-1">pinned</span>
                </div>
                {selectedTag && (
                  <div className="flex items-center space-x-2">
                    <span className="text-gray-500 dark:text-gray-400">Filtered by:</span>
                    <span className="px-2 py-1 rounded-full bg-primary-100 dark:bg-primary-900 text-primary-800 dark:text-primary-200 text-xs">
                      {selectedTag}
                    </span>
                    <button
                      onClick={() => setSelectedTag(null)}
                      className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>
              <button
                onClick={() => setShowRankModal(true)}
                className="px-4 py-1 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors font-medium text-sm"
              >
                See Rank
              </button>
            </div>
          </div>

          {/* Content Area */}
          <main className="flex-1 overflow-auto p-6">
            {mode === 'notes' ? (
              // Notes Mode
              showEditor ? (
                <NoteEditor
                  noteId={selectedNoteId}
                  onClose={handleCloseEditor}
                />
              ) : (
                <NoteList
                  notes={filteredNotes}
                  onSelectNote={handleSelectNote}
                  onRefresh={loadData}
                  isTrash={filter === 'trash'}
                  onRestore={restoreNote}
                  onPermanentDelete={permanentlyDeleteNote}
                />
              )
            ) : mode === 'calendar' ? (
              // Calendar Mode
              <div className="flex items-center justify-center h-full">
                <Calendar notes={notes} />
              </div>
            ) : mode === 'audio' ? (
              // Audio Mode
              <AudioRecorder />
            ) : (
              // Whiteboards Mode
              selectedWhiteboardId ? (
                <WhiteboardEditor
                  whiteboardId={selectedWhiteboardId}
                  onClose={() => setSelectedWhiteboardId(null)}
                />
              ) : (
                <WhiteboardList
                  onSelectWhiteboard={setSelectedWhiteboardId}
                  onCreateNew={async () => {
                    const wb = await whiteboardService.create('New Whiteboard')
                    setSelectedWhiteboardId(wb.id)
                  }}
                />
              )
            )}
          </main>
        </div>
      </div>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        folderPath={folderPath}
        onFolderChange={loadData}
      />

      {/* Rank Modal */}
      <RankModal
        isOpen={showRankModal}
        onClose={() => setShowRankModal(false)}
        notes={notes}
      />
    </div>
  )
}

export default App