import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, Save, Eye, MoreVertical, Tag, Bold, Italic, Code, Link } from 'lucide-react'
import { noteService, fsDB } from '../services/fileSystemDB'
import TagInput from './TagInput'
import FileUpload, { FileGallery } from './FileUpload'
import { marked } from 'marked'
import JSZip from 'jszip'

export default function NoteEditor({ noteId, onClose }) {
  const [note, setNote] = useState(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [tags, setTags] = useState([])
  const [files, setFiles] = useState([])
  const [htmlContent, setHtmlContent] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [showMenu, setShowMenu] = useState(false)
  const textareaRef = useRef(null)
  
  // Check if running on Electron
  const isElectron = typeof window !== 'undefined' && window.electronAPI?.isElectron === true

  // Load note
  useEffect(() => {
    async function loadNote() {
      if (noteId) {
        const loadedNote = await noteService.get(noteId)
        if (loadedNote) {
          setNote(loadedNote)
          setTitle(loadedNote.title)
          setContent(loadedNote.content)
          setTags(loadedNote.tags)
          setFiles(loadedNote.files || [])
        }
      } else {
        setNote({
          title: '',
          content: '',
          tags: [],
          files: [],
          isPinned: false
        })
      }
      setIsLoading(false)
    }
    loadNote()
  }, [noteId])

  // Update preview
  useEffect(() => {
    if (content) {
      const renderer = new marked.Renderer()
      renderer.link = function(href, title, text) {
        const url = href.startsWith('http://') || href.startsWith('https://') ? href : `https://${href}`
        return `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`
      }
      
      marked.setOptions({ breaks: true, async: false, renderer })
      const result = marked.parse(content)
      
      if (typeof result === 'string') {
        setHtmlContent(result)
      } else if (result && typeof result.then === 'function') {
        result.then(html => {
          setHtmlContent(html)
        })
      }
    }
  }, [content])

  // Auto-save
  useEffect(() => {
    const timeout = setTimeout(saveNote, 1000)
    return () => clearTimeout(timeout)
  }, [title, content, tags, files])

  async function saveNote() {
    if (!note) return
    
    const updates = {
      title,
      content,
      tags,
      files,
      updatedAt: new Date()
    }

    if (noteId) {
      await noteService.update(noteId, updates)
    } else {
      const id = await noteService.create(updates)
      onClose()
    }
  }
  
  function handleFilesAdded(newFiles) {
    setFiles([...files, ...newFiles])
  }
  
  function handleFileRemove(fileId) {
    setFiles(files.filter(f => f.id !== fileId))
  }

  async function deleteNote() {
    if (!noteId) return
    if (confirm('Move this note to trash?')) {
      await noteService.update(noteId, { isDeleted: true })
      onClose()
    }
  }

  async function exportNote() {
    try {
      const noteName = title || 'note'
      
      // If no files, export as simple text
      if (!files || files.length === 0) {
        const text = `${title}\n\n${content}\n\nTags: ${tags.join(', ')}`
        const element = document.createElement('a')
        element.setAttribute('href', `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`)
        element.setAttribute('download', `${noteName}.txt`)
        element.style.display = 'none'
        document.body.appendChild(element)
        element.click()
        document.body.removeChild(element)
        return
      }

      // Export as ZIP with attachments
      const zip = new JSZip()
      
      // Add note text file
      const text = `${title}\n\n${content}\n\nTags: ${tags.join(', ')}`
      zip.file(`${noteName}.txt`, text)
      
      // Add attachments folder with all files
      const attachmentsFolder = zip.folder('attachments')
      
      for (const file of files) {
        try {
          let fileData
          
          if (window.electronAPI && file.path) {
            // Desktop: read file as base64
            const base64 = await window.electronAPI.fileSystem.readFileAsBase64(file.path)
            fileData = base64
          } else if (file.relativePath) {
            // Web: get file from media folder
            const dataUrl = await fsDB.getMediaFile(file.relativePath)
            // Convert data URL to binary
            fileData = dataUrl.split(',')[1] // Get base64 part
          }
          
          if (fileData) {
            attachmentsFolder.file(file.name, fileData, { base64: true })
          }
        } catch (err) {
          console.error('Failed to add file to export:', file.name, err)
        }
      }
      
      // Generate ZIP and download
      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(zipBlob)
      const element = document.createElement('a')
      element.setAttribute('href', url)
      element.setAttribute('download', `${noteName}.zip`)
      element.style.display = 'none'
      document.body.appendChild(element)
      element.click()
      document.body.removeChild(element)
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Export failed:', err)
      alert('Export failed: ' + err.message)
    }
  }

  function insertMarkdown(type) {
    if (!textareaRef.current) return
    
    const textarea = textareaRef.current
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selectedText = content.substring(start, end)
    
    let insertText = ''
    let cursorOffset = 0
    
    switch (type) {
      case 'bold':
        insertText = `**${selectedText || 'bold text'}**`
        cursorOffset = selectedText ? 0 : 2
        break
      case 'italic':
        insertText = `*${selectedText || 'italic text'}*`
        cursorOffset = selectedText ? 0 : 1
        break
      case 'code':
        insertText = `\`${selectedText || 'code'}\``
        cursorOffset = selectedText ? 0 : 1
        break
      case 'link':
        insertText = `[${selectedText || 'link text'}](url)`
        cursorOffset = selectedText ? 0 : 1
        break
    }
    
    const newContent = content.substring(0, start) + insertText + content.substring(end)
    setContent(newContent)
    
    // Update cursor position
    setTimeout(() => {
      textarea.focus()
      textarea.setSelectionRange(
        start + insertText.length - cursorOffset,
        start + insertText.length - cursorOffset
      )
    }, 0)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 p-3 md:p-4 border-b border-gray-200 dark:border-gray-800">
        {/* First Row */}
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg flex-shrink-0"
            title="Back"
          >
            <ArrowLeft className="w-4 md:w-5 h-4 md:h-5" />
          </button>
          
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note Title"
            className="flex-1 text-lg md:text-2xl font-semibold bg-transparent border-none focus:outline-none min-w-0"
          />

          <div className="flex items-center space-x-1 flex-shrink-0">
            <button
              onClick={() => insertMarkdown('bold')}
              className="p-1 md:p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-xs md:text-sm"
              title="Bold"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              onClick={() => insertMarkdown('italic')}
              className="p-1 md:p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-xs md:text-sm"
              title="Italic"
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              onClick={() => insertMarkdown('code')}
              className="p-1 md:p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-xs md:text-sm"
              title="Code"
            >
              <Code className="w-4 h-4" />
            </button>
            <button
              onClick={() => insertMarkdown('link')}
              className="p-1 md:p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-xs md:text-sm"
              title="Link"
            >
              <Link className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Second Row - Tags and Actions */}
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <TagInput tags={tags} onChange={setTags} />
          </div>
          
          <FileUpload onFilesAdded={handleFilesAdded} isElectronApp={isElectron} />
          
          <button
            onClick={saveNote}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg flex-shrink-0"
            title="Save"
          >
            <Save className="w-4 md:w-5 h-4 md:h-5" />
          </button>
          
          <div className="relative flex-shrink-0">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
              title="More options"
            >
              <MoreVertical className="w-4 md:w-5 h-4 md:h-5" />
            </button>
            
            {showMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-10">
                <button
                  onClick={() => {
                    exportNote()
                    setShowMenu(false)
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 first:rounded-t-lg text-sm"
                >
                  Export as Text
                </button>
                <button
                  onClick={() => {
                    deleteNote()
                    setShowMenu(false)
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-red-100 dark:hover:bg-red-900 text-red-600 dark:text-red-400 last:rounded-b-lg text-sm"
                >
                  Delete Note
                </button>
              </div>
            )}
          </div>
        </div>
        
        {/* Files Display */}
        {files.length > 0 && (
          <FileGallery files={files} onRemove={handleFileRemove} isElectronApp={isElectron} />
        )}
      </div>
      
      {/* Editor/Preview Side by Side - Desktop / Stacked - Mobile */}
      <div className="flex-1 overflow-auto flex flex-col lg:flex-row">
        {/* Editor */}
        <div className="w-full lg:w-1/2 border-b lg:border-b-0 lg:border-r border-gray-200 dark:border-gray-800 p-4 lg:p-6 flex flex-col min-h-0">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Start typing your note here... (Markdown supported)"
            className="w-full flex-1 bg-transparent border-none focus:outline-none resize-none font-mono text-base lg:text-lg leading-relaxed"
            spellCheck="true"
          />
        </div>
        
        {/* Preview */}
        <div className="w-full lg:w-1/2 overflow-auto p-4 lg:p-6 flex flex-col min-h-0">
          <div 
            className="prose prose-sm lg:prose-base break-words font-mono leading-relaxed max-w-none"
            dangerouslySetInnerHTML={{ __html: htmlContent }}
          />
        </div>
      </div>
      
      {/* Status Bar */}
      <div className="p-2 md:p-3 border-t border-gray-200 dark:border-gray-800 text-xs md:text-sm text-gray-500 dark:text-gray-400">
        <div className="flex flex-col md:flex-row md:justify-between gap-1">
          <span>{content.split(/\s+/).length} words • {content.length} characters</span>
          <span>Last saved: {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </div>
    </div>
  )
}