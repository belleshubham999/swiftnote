import { useState } from 'react'
import { FileText, Star, Archive, Trash2, FolderPlus, Tag, Plus, Music } from 'lucide-react'

export default function Sidebar({ tags, selectedTag, onSelectTag, onCreateNote, filter, onFilterChange, mode, onModeChange }) {
  const [newTag, setNewTag] = useState('')

  function handleCreateTag() {
    if (newTag.trim()) {
      // In real app, save to database
      setNewTag('')
    }
  }

  return (
    <aside className="w-64 border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col">
      {/* Navigation */}
      <nav className="p-4 space-y-1">
        <button
          onClick={() => {
            onFilterChange('all')
            onSelectTag(null)
          }}
          className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-left ${
            filter === 'all' ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300' : ''
          }`}
        >
          <FileText className="w-5 h-5" />
          <span>All Notes</span>
        </button>
        
        <button
          onClick={() => {
            onFilterChange('pinned')
            onSelectTag(null)
          }}
          className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-left ${
            filter === 'pinned' ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300' : ''
          }`}
        >
          <Star className="w-5 h-5" />
          <span>Pinned</span>
        </button>
        
        
        <button
          onClick={() => {
            onFilterChange('trash')
            onSelectTag(null)
          }}
          className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-left ${
            filter === 'trash' ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300' : ''
          }`}
        >
          <Trash2 className="w-5 h-5" />
          <span>Trash</span>
        </button>
      </nav>



      {/* Navigation - Additional Modes */}
      <div className="border-t border-gray-200 dark:border-gray-800 p-4 space-y-1">
        <button
          onClick={() => onModeChange('audio')}
          className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-left ${
            mode === 'audio' ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300' : ''
          }`}
        >
          <Music className="w-5 h-5" />
          <span>Audio</span>
        </button>
      </div>

      {/* New Note Button */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-800">
        <button
          onClick={onCreateNote}
          className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center justify-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>New Note</span>
        </button>
      </div>
      </aside>
      )
      }