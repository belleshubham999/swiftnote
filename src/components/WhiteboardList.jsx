import { useEffect, useState } from 'react'
import { Plus, Trash2, Image as ImageIcon } from 'lucide-react'
import { whiteboardService } from '../services/whiteboardDB'

export default function WhiteboardList({ onSelectWhiteboard, onCreateNew }) {
  const [whiteboards, setWhiteboards] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    loadWhiteboards()
  }, [])

  async function loadWhiteboards() {
    try {
      const loaded = await whiteboardService.getAll()
      setWhiteboards(loaded.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)))
    } catch (err) {
      console.error('Failed to load whiteboards:', err)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleDelete(id, e) {
    e.stopPropagation()
    if (confirm('Delete this whiteboard?')) {
      await whiteboardService.delete(id)
      loadWhiteboards()
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto h-full flex flex-col p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Whiteboards</h1>
          <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 mt-1">{whiteboards.length} whiteboard{whiteboards.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={onCreateNew}
          className="w-full sm:w-auto flex items-center justify-center sm:justify-start space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 active:bg-primary-700 transition-colors font-medium text-sm"
        >
          <Plus className="w-5 h-5" />
          <span>New Whiteboard</span>
        </button>
      </div>

      {/* Empty State */}
      {whiteboards.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center">
            <ImageIcon className="w-12 sm:w-16 h-12 sm:h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <h2 className="text-lg sm:text-xl font-semibold text-gray-600 dark:text-gray-400 mb-2">No whiteboards yet</h2>
            <p className="text-sm sm:text-base text-gray-500 dark:text-gray-500 mb-6">Create your first whiteboard to get started</p>
            <button
              onClick={onCreateNew}
              className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 active:bg-primary-700 transition-colors font-medium text-sm sm:text-base"
            >
              Create Whiteboard
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {whiteboards.map(wb => (
            <div
              key={wb.id}
              onClick={() => onSelectWhiteboard(wb.id)}
              className="group cursor-pointer bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-lg transition-shadow"
            >
              {/* Thumbnail */}
              <div className="aspect-video bg-gray-100 dark:bg-gray-700 flex items-center justify-center overflow-hidden">
                {wb.content ? (
                  <img
                    src={wb.content}
                    alt={wb.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-gray-400">
                    <ImageIcon className="w-8 h-8 mb-2" />
                    <span className="text-sm">Empty</span>
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="p-3 sm:p-4">
                <h3 className="font-semibold truncate text-sm sm:text-base text-gray-900 dark:text-gray-100">
                  {wb.title}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                  Updated {new Date(wb.updatedAt).toLocaleDateString()} 
                  <span className="hidden sm:inline"> at {new Date(wb.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </p>

                {/* Delete button */}
                <button
                  onClick={(e) => handleDelete(wb.id, e)}
                  className="mt-3 w-full py-2 px-3 flex items-center justify-center gap-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 active:bg-red-50 dark:active:bg-red-900/20 rounded text-xs sm:text-sm transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100 font-medium"
                >
                  <Trash2 className="w-3 sm:w-4 h-3 sm:h-4" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
