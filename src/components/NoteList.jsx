import { useState } from 'react'
import { Star, MoreVertical, RotateCcw, Trash2, Download } from 'lucide-react'
import { format } from 'date-fns'
import { noteService } from '../services/fileSystemDB'

export default function NoteList({ notes, onSelectNote, onRefresh, isTrash, onRestore, onPermanentDelete }) {
  
  function exportNote(note) {
    const text = `${note.title}\n\n${note.content}\n\nTags: ${note.tags.join(', ')}`
    const element = document.createElement('a')
    element.setAttribute('href', `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`)
    element.setAttribute('download', `${note.title || 'note'}.txt`)
    element.style.display = 'none'
    document.body.appendChild(element)
    element.click()
    document.body.removeChild(element)
  }

  function moveToTrash(id) {
    setConfirmDialog({
      type: 'trash',
      noteId: id,
      title: 'Move to Trash?',
      message: 'This note will be moved to trash and can be restored later.',
      onConfirm: async () => {
        await noteService.update(id, { isDeleted: true })
        setConfirmDialog(null)
        onRefresh()
      }
    })
  }

  function permanentDelete(id) {
    setConfirmDialog({
      type: 'permanent',
      noteId: id,
      title: 'Permanently Delete?',
      message: 'This action cannot be undone. The note will be permanently deleted.',
      onConfirm: async () => {
        await noteService.delete(id)
        setConfirmDialog(null)
        onRefresh()
      }
    })
  }
  
  const [openMenu, setOpenMenu] = useState(null)
  const [confirmDialog, setConfirmDialog] = useState(null)
  function formatDate(date) {
    return format(new Date(date), 'MMM d, yyyy')
  }

  function getExcerpt(content, maxLength = 100) {
    const plainText = content.replace(/[#*_`\[\]!]/g, '').replace(/\n/g, ' ')
    return plainText.length > maxLength 
      ? plainText.substring(0, maxLength) + '...' 
      : plainText
  }

  async function togglePin(id, currentPin) {
    await noteService.update(id, { isPinned: !currentPin })
    onRefresh()
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {notes.map(note => (
        <article
          key={note.id}
          onClick={() => onSelectNote(note.id)}
          className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 cursor-pointer hover:shadow-md transition-shadow group min-h-[125px] flex flex-col"
        >
          <div className={`p-3 sm:p-4 flex-1 ${note.isDeleted ? 'opacity-50' : ''}`}>
            {/* Header */}
            <div className="flex items-start justify-between mb-3 gap-2">
              <h3 className="font-semibold text-sm sm:text-lg truncate flex-1">
                {note.title || 'Untitled Note'}
              </h3>
              
              {!isTrash && (
                <div className="flex items-center space-x-0.5 sm:space-x-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex-shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      togglePin(note.id, note.isPinned)
                    }}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded active:bg-gray-100 dark:active:bg-gray-800"
                    title={note.isPinned ? 'Unpin' : 'Pin'}
                  >
                    <Star
                      className={`w-3 sm:w-4 h-3 sm:h-4 ${note.isPinned ? 'fill-yellow-400 text-yellow-400' : 'text-gray-400'}`}
                    />
                  </button>
                  
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      exportNote(note)
                    }}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded active:bg-gray-100 dark:active:bg-gray-800"
                    title="Export"
                  >
                    <Download className="w-3 sm:w-4 h-3 sm:h-4 text-gray-400" />
                  </button>
                  
                  <div className="relative">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setOpenMenu(openMenu === note.id ? null : note.id)
                      }}
                      className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded active:bg-gray-100 dark:active:bg-gray-800"
                      title="More options"
                    >
                      <MoreVertical className="w-3 sm:w-4 h-3 sm:h-4 text-gray-400" />
                    </button>
                    
                    {openMenu === note.id && (
                      <div className="absolute right-0 mt-2 w-32 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-10">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            moveToTrash(note.id)
                            setOpenMenu(null)
                          }}
                          className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700 text-red-600 dark:text-red-400 text-sm"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            
            {/* Content Preview */}
            <p className="text-gray-600 dark:text-gray-400 text-xs sm:text-sm mb-3 sm:mb-4 line-clamp-2 sm:line-clamp-3 break-words">
              {getExcerpt(note.content, 80)}
            </p>
            
            {/* Tags */}
            {note.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-3 sm:mb-4">
                {note.tags.slice(0, 2).map((tag, index) => (
                  <span 
                    key={index}
                    className="px-2 py-0.5 text-xs rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 line-clamp-1"
                  >
                    {tag}
                  </span>
                ))}
                {note.tags.length > 2 && (
                  <span className="px-2 py-0.5 text-xs rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                    +{note.tags.length - 2}
                  </span>
                )}
              </div>
            )}
            
            {/* Footer */}
            <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
              <span className="truncate">{formatDate(note.updatedAt)}</span>
              <div className="flex items-center space-x-1 sm:space-x-3 flex-shrink-0">
                <span className="hidden sm:inline">{note.wordCount || 0} words</span>
                <span className="sm:hidden text-xs">{note.wordCount || 0}w</span>
                {note.isPinned && (
                  <Star className="w-3 h-3 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                )}
              </div>
            </div>
          </div>
          
          {/* Action Buttons (not affected by opacity) */}
          {isTrash && (
            <div className="p-3 sm:p-4 pt-0 flex items-center space-x-2 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onRestore(note.id)
                }}
                className="flex-1 p-2 text-xs sm:text-sm hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700 rounded flex items-center justify-center space-x-1 sm:space-x-2 transition-colors"
                title="Restore"
              >
                <RotateCcw className="w-3 sm:w-4 h-3 sm:h-4" />
                <span>Restore</span>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  permanentDelete(note.id)
                }}
                className="flex-1 p-2 text-xs sm:text-sm hover:bg-red-100 dark:hover:bg-red-900 active:bg-red-100 dark:active:bg-red-900 text-red-600 dark:text-red-400 rounded flex items-center justify-center space-x-1 sm:space-x-2 transition-colors"
                title="Permanently Delete"
              >
                <Trash2 className="w-3 sm:w-4 h-3 sm:h-4" />
                <span>Delete</span>
              </button>
            </div>
          )}
          </article>
          ))}

          {/* Confirmation Dialog */}
          {confirmDialog && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4 sm:p-6 max-w-sm w-full">
            <h3 className="text-base sm:text-lg font-semibold mb-2">
              {confirmDialog.title}
            </h3>
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mb-6">
              {confirmDialog.message}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 sm:space-x-3">
              <button
                onClick={() => setConfirmDialog(null)}
                className="flex-1 px-4 py-2 rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700 text-sm sm:text-base font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDialog.onConfirm}
                className={`flex-1 px-4 py-2 rounded text-white text-sm sm:text-base font-medium transition-colors ${
                  confirmDialog.type === 'permanent' 
                    ? 'bg-red-600 hover:bg-red-700 active:bg-red-700' 
                    : 'bg-primary-600 hover:bg-primary-700 active:bg-primary-700'
                }`}
              >
                {confirmDialog.type === 'permanent' ? 'Delete' : 'Move to Trash'}
              </button>
            </div>
          </div>
          </div>
          )}

      {notes.length === 0 && (
        <div className="col-span-full text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-700">
            <svg className="w-full h-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
            No notes found
          </h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Create your first note to get started
          </p>
        </div>
      )}
    </div>
  )
}