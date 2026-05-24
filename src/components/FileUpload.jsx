import { useState, useEffect, useRef } from 'react'
import { Upload, X, FileText, Image as ImageIcon, Music, Film, File, Download } from 'lucide-react'
import { fsDB } from '../services/fileSystemDB'

export default function FileUpload({ onFilesAdded, isElectronApp }) {
  const fileInputRef = useRef(null)

  async function handleElectronUpload() {
    try {
      const uploadedFiles = await fsDB.uploadFiles()
      if (uploadedFiles.length > 0) {
        onFilesAdded(uploadedFiles)
      }
    } catch (err) {
      console.error('Upload failed:', err)
    }
  }

  async function handleWebUpload(event) {
    try {
      const files = Array.from(event.target.files || [])
      if (files.length > 0) {
        const uploadedFiles = await fsDB.uploadFiles(files)
        if (uploadedFiles.length > 0) {
          onFilesAdded(uploadedFiles)
        }
      }
      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (err) {
      console.error('Upload failed:', err)
      alert('Upload failed: ' + err.message)
    }
  }

  if (isElectronApp) {
    return (
      <button
        onClick={handleElectronUpload}
        className="flex items-center space-x-2 px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm"
        title="Upload images, PDFs, audio, videos, or files"
      >
        <Upload className="w-4 h-4" />
        <span className="hidden sm:inline">Upload</span>
      </button>
    )
  } else {
    return (
      <>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,audio/*,video/*,.pdf,.doc,.docx,.txt,.xls,.xlsx"
          onChange={handleWebUpload}
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center space-x-2 px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm"
          title="Upload images, PDFs, audio, videos, or files"
        >
          <Upload className="w-4 h-4" />
          <span className="hidden sm:inline">Upload</span>
        </button>
      </>
    )
  }
}

export function FilePreview({ file, onRemove, isElectronApp }) {
  const [imageDataUrl, setImageDataUrl] = useState(file.dataUrl || null)

  useEffect(() => {
    // Load image as base64 data URL
    if (file.type === 'image' && !imageDataUrl) {
      if (isElectronApp && window.electronAPI) {
        // Desktop: read file as base64
        const { fileSystem } = window.electronAPI
        fileSystem.readFileAsBase64(file.path)
          .then(base64 => {
            // Detect MIME type from file extension
            const ext = file.name.split('.').pop()?.toLowerCase()
            let mimeType = 'image/png'
            if (ext === 'jpg' || ext === 'jpeg') mimeType = 'image/jpeg'
            else if (ext === 'gif') mimeType = 'image/gif'
            else if (ext === 'webp') mimeType = 'image/webp'
            else if (ext === 'bmp') mimeType = 'image/bmp'
            
            setImageDataUrl(`data:${mimeType};base64,${base64}`)
          })
          .catch(err => console.error('Failed to load image:', err))
      } else {
        // Web: reload from file system
        fsDB.getMediaFile(file.relativePath)
          .then(dataUrl => {
            setImageDataUrl(dataUrl)
          })
          .catch(err => console.error('Failed to load image:', err))
      }
    }
  }, [file, imageDataUrl, isElectronApp])

  const getIcon = () => {
    switch (file.type) {
      case 'image':
        return <ImageIcon className="w-4 h-4" />
      case 'audio':
        return <Music className="w-4 h-4" />
      case 'video':
        return <Film className="w-4 h-4" />
      case 'pdf':
        return <FileText className="w-4 h-4" />
      default:
        return <File className="w-4 h-4" />
    }
  }

  async function handleDownload() {
    try {
      console.log('Download requested for file:', file);
      const { fileSystem } = window.electronAPI
      console.log('File path:', file.path);
      const result = await fileSystem.downloadFile(file.path)
      console.log('Download successful:', result);
    } catch (err) {
      console.error('Download error:', err);
      if (!err.message.includes('cancelled')) {
        alert('Failed to download file: ' + err.message)
      }
    }
  }

  return (
    <div className="flex items-center space-x-2 p-2 rounded-lg bg-gray-100 dark:bg-gray-700 group">
      {file.type === 'image' && imageDataUrl ? (
        <img
          src={imageDataUrl}
          alt={file.name}
          className="w-8 h-8 object-cover rounded"
        />
      ) : (
        <div className="w-8 h-8 flex items-center justify-center rounded bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-400">
          {getIcon()}
        </div>
      )}
      
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-gray-900 dark:text-gray-100 truncate">
          {file.name}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {file.type}
        </p>
      </div>

      <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={handleDownload}
          className="p-1"
          title="Download file"
        >
          <Download className="w-4 h-4 text-gray-500 hover:text-blue-500" />
        </button>
        {onRemove && (
          <button
            onClick={() => onRemove(file.id)}
            className="p-1"
            title="Remove file"
          >
            <X className="w-4 h-4 text-gray-500 hover:text-red-500" />
          </button>
        )}
      </div>
    </div>
  )
}

export function FileGallery({ files, onRemove, isElectronApp }) {
  if (!files?.length) {
    return null
  }

  return (
    <div className="space-y-2">
      <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Attachments</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {files.map(file => (
          <FilePreview key={file.id} file={file} onRemove={onRemove} isElectronApp={isElectronApp} />
        ))}
      </div>
    </div>
  )
}
