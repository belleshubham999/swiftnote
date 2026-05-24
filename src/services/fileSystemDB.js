/**
 * File System Access API based database service
 * Replaces Dexie with native file system storage
 * Includes encryption layer for data protection
 */

import { encryptData, decryptData } from './encryption'

const DB_FOLDER_NAME = 'SwiftNoteDB'
const NOTES_FILE = 'notes.json'
const TAGS_FILE = 'tags.json'
const SETTINGS_FILE = 'settings.json'
const PASSWORD_HASH_FILE = '.hash'
const MEDIA_FOLDER_NAME = 'media'

// Detect if running in Electron
const isElectron = () => {
  try {
    // Method 1: Check for electronAPI (set by preload)
    if (typeof window !== 'undefined' && window.electronAPI?.isElectron === true) {
      console.log('[FileSystemDB] Electron detected via electronAPI')
      return true
    }

    // Method 2: Check for Electron in user agent
    if (typeof navigator !== 'undefined' && navigator.userAgent.includes('Electron')) {
      console.log('[FileSystemDB] Electron detected via user agent')
      return true
    }

    // Method 3: Check if electron is available globally
    if (typeof process !== 'undefined' && process.versions && process.versions.electron) {
      console.log('[FileSystemDB] Electron detected via process.versions')
      return true
    }

    console.log('[FileSystemDB] Not running in Electron')
    return false
  } catch (err) {
    console.log('[FileSystemDB] Electron detection error:', err)
    return false
  }
}

class FileSystemDB {
  constructor() {
    this.dbHandle = null
    this.initialized = false
    this.encryptionEnabled = true // Always enabled by default
    this.isElectronApp = isElectron()
  }

  /**
   * Check if encryption is enabled
   */
  isEncrypted() {
    return this.encryptionEnabled
  }

  /**
   * Request persistent storage directory (Web only)
   * This prompts the user to select a folder once
   */
  async requestDbFolder() {
    if (this.dbHandle) return this.dbHandle

    try {
      // Show file picker starting in Documents (closest to home)
      // User should navigate to ~/swiftnote or create swiftnote folder
      const selectedHandle = await window.showDirectoryPicker({
        id: 'swiftnote-db',
        mode: 'readwrite',
        startIn: 'documents'
      })

      this.dbHandle = selectedHandle

      // Store the handle for future access (don't fail if this fails)
      try {
        await this.persistHandle(this.dbHandle)
      } catch (err) {
        console.warn('Could not persist folder handle:', err)
        // Continue anyway - handle will work for this session
      }

      this.initialized = true
      return this.dbHandle
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Failed to request DB folder:', err)
      }
      throw err // Re-throw the original error
    }
  }

  /**
   * Get the default swiftnote folder path without creating it
   */
  async getDefaultFolderPath() {
    try {
      if (!window.electronAPI) {
        throw new Error('Electron API not available')
      }

      const { fileSystem } = window.electronAPI
      const homeDir = await fileSystem.getHomePath()
      const swiftnotePath = await fileSystem.pathJoin(homeDir, 'swiftnote')
      
      return swiftnotePath
    } catch (err) {
      console.error('Failed to get default folder path:', err)
      throw err
    }
  }

  /**
   * Get or create the swiftnote folder in user's home directory (Desktop/Electron only)
   * No permission prompt needed - uses Electron's native file system access
   */
  async getElectronDbFolder() {
    try {
      // Check if electronAPI is available
      if (!window.electronAPI) {
        throw new Error('Electron API not available. Make sure preload script is loaded.')
      }

      const { fileSystem } = window.electronAPI

      if (!fileSystem) {
        throw new Error('File system API not exposed by preload script')
      }

      // Get the home directory
      const homeDir = await fileSystem.getHomePath()
      const swiftnotePath = await fileSystem.pathJoin(homeDir, 'swiftnote')

      // Create folder if it doesn't exist
      const exists = await fileSystem.fileExists(swiftnotePath)
      if (!exists) {
        await fileSystem.createDir(swiftnotePath)
        console.log('Created swiftnote folder:', swiftnotePath)
      }

      console.log('Using swiftnote folder:', swiftnotePath)
      return swiftnotePath
    } catch (err) {
      console.error('Failed to get Electron DB folder:', err)
      throw err
    }
  }

  /**
   * Persist the handle using IndexedDB (for cross-session access on web)
   */
  async persistHandle(handle) {
    return new Promise((resolve, reject) => {
      try {
        this.getIndexedDB().then(db => {
          console.log('Persisting folder handle to IndexedDB...')
          const tx = db.transaction('handles', 'readwrite')
          const store = tx.objectStore('handles')
          const request = store.put({ id: 'dbHandle', handle })
          
          request.onerror = () => {
            console.error('Failed to persist handle:', request.error)
            reject(request.error)
          }
          
          request.onsuccess = () => {
            console.log('Folder handle persisted successfully')
            resolve()
          }
          
          tx.onerror = () => {
            console.error('Transaction error:', tx.error)
            reject(tx.error)
          }
        }).catch(err => {
          console.error('Error getting IndexedDB:', err)
          reject(err)
        })
      } catch (err) {
        console.error('Persist handle error:', err)
        reject(err)
      }
    })
  }

  /**
   * Persist folder path for Electron (stores in IndexedDB for consistency)
   */
  async persistFolderPath(folderPath) {
    return new Promise((resolve, reject) => {
      try {
        this.getIndexedDB().then(db => {
          console.log('Persisting folder path to IndexedDB...')
          const tx = db.transaction('handles', 'readwrite')
          const store = tx.objectStore('handles')
          const request = store.put({ id: 'electronFolderPath', folderPath })
          
          request.onerror = () => {
            console.error('Failed to persist folder path:', request.error)
            reject(request.error)
          }
          
          request.onsuccess = () => {
            console.log('Folder path persisted successfully')
            resolve()
          }
        }).catch(err => {
          console.error('Error getting IndexedDB:', err)
          reject(err)
        })
      } catch (err) {
        console.error('Persist folder path error:', err)
        reject(err)
      }
    })
  }

  /**
   * Retrieve persisted folder path for Electron
   */
  async getPersistedFolderPath() {
    return new Promise((resolve) => {
      try {
        console.log('Attempting to retrieve persisted folder path...')
        this.getIndexedDB().then(db => {
          const tx = db.transaction('handles', 'readonly')
          const store = tx.objectStore('handles')
          const request = store.get('electronFolderPath')
          
          request.onerror = () => {
            console.warn('Could not retrieve persisted folder path:', request.error)
            resolve(null)
          }
          
          request.onsuccess = () => {
            const result = request.result
            if (result?.folderPath) {
              console.log('Found persisted folder path:', result.folderPath)
              resolve(result.folderPath)
            } else {
              console.log('No persisted folder path found in IndexedDB')
              resolve(null)
            }
          }
        }).catch(err => {
          console.warn('IndexedDB error:', err)
          resolve(null)
        })
      } catch (err) {
        console.warn('Could not retrieve persisted folder path:', err)
        resolve(null)
      }
    })
  }

  /**
   * Retrieve persisted handle
   */
  async getPersistedHandle() {
    return new Promise((resolve) => {
      try {
        console.log('Attempting to retrieve persisted folder handle...')
        this.getIndexedDB().then(db => {
          const tx = db.transaction('handles', 'readonly')
          const store = tx.objectStore('handles')
          const request = store.get('dbHandle')
          
          request.onerror = () => {
            console.warn('Could not retrieve persisted handle:', request.error)
            resolve(null)
          }
          
          request.onsuccess = () => {
            const result = request.result
            if (result?.handle) {
              console.log('Found persisted folder handle!')
              resolve(result.handle)
            } else {
              console.log('No persisted folder handle found in IndexedDB')
              resolve(null)
            }
          }
          
          tx.onerror = () => {
            console.warn('Transaction error:', tx.error)
            resolve(null)
          }
        }).catch(err => {
          console.warn('IndexedDB error:', err)
          resolve(null)
        })
      } catch (err) {
        console.warn('Could not retrieve persisted handle:', err)
        resolve(null)
      }
    })
  }

  /**
   * Initialize IndexedDB for handle persistence
   */
  async getIndexedDB() {
    return new Promise((resolve, reject) => {
      try {
        const request = indexedDB.open('SwiftNoteHandles', 3)
        
        request.onerror = () => {
          console.error('IndexedDB error:', request.error)
          reject(request.error)
        }
        
        request.onsuccess = () => {
          resolve(request.result)
        }
        
        request.onupgradeneeded = (e) => {
          try {
            const db = e.target.result
            // Delete old store if it exists (from version 1)
            if (db.objectStoreNames.contains('handles')) {
              db.deleteObjectStore('handles')
            }
            // Create fresh object store with 'id' as keyPath
            db.createObjectStore('handles', { keyPath: 'id' })
            // Create audio store for storing audio metadata
            if (!db.objectStoreNames.contains('audio')) {
              db.createObjectStore('audio', { keyPath: 'id' })
            }
            console.log('IndexedDB upgraded to v2 with proper keyPath')
          } catch (err) {
            console.error('IndexedDB upgrade error:', err)
            reject(err)
          }
        }
      } catch (err) {
        console.error('IndexedDB open error:', err)
        reject(err)
      }
    })
  }

  /**
   * Ensure DB folder exists and is accessible
   * Platform-specific: Uses File System Access API on web, native FS on Electron
   */
  async ensureDbFolder() {
    if (this.initialized && this.dbHandle) return this.dbHandle

    if (this.isElectronApp) {
      // Desktop: Use Electron's native file system access
      try {
        const folderPath = await this.getElectronDbFolder()
        this.dbHandle = folderPath
        this.initialized = true
        return folderPath
      } catch (err) {
        console.error('Failed to initialize Electron DB folder:', err)
        throw err
      }
    } else {
      // Web: Use File System Access API with persisted handle
      try {
        let handle = await this.getPersistedHandle()

        if (!handle) {
          // Request new permission if no persisted handle
          handle = await this.requestDbFolder()
        }

        this.dbHandle = handle
        this.initialized = true
        return handle
      } catch (err) {
        console.error('Failed to ensure DB folder:', err)
        throw err
      }
    }
  }

  /**
   * Get or create a file in the DB folder
   * Platform-specific: Returns DirectoryHandle/FileHandle for web, file path for Electron
   */
  async getFileHandle(filename, createIfMissing = true) {
    const folderHandle = await this.ensureDbFolder()

    if (this.isElectronApp) {
      // For Electron, return the full file path
      const { fileSystem } = window.electronAPI
      const filePath = await fileSystem.pathJoin(folderHandle, filename)

      if (createIfMissing) {
        const exists = await fileSystem.fileExists(filePath)
        if (!exists) {
          // Create empty file
          await fileSystem.writeFile(filePath, '')
        }
      }

      return filePath
    } else {
      // For web, use File System Access API
      try {
        return await folderHandle.getFileHandle(filename, { create: createIfMissing })
      } catch (err) {
        if (err.name === 'NotFoundError' && createIfMissing) {
          return await folderHandle.getFileHandle(filename, { create: true })
        }
        throw err
      }
    }
  }

  /**
   * Read JSON from file (with automatic decryption)
   * Platform-specific implementation
   */
  async readJSON(filename) {
    try {
      let text
      
      if (this.isElectronApp) {
        // Electron: Read from file path
        const { fileSystem } = window.electronAPI
        const filePath = await this.getFileHandle(filename, false)
        text = await fileSystem.readFile(filePath)
      } else {
        // Web: Use File System Access API
        const fileHandle = await this.getFileHandle(filename, false)
        const file = await fileHandle.getFile()
        text = await file.text()
      }

      if (!text) return []

      // Try to decrypt if file looks encrypted
      if (text.startsWith('{')) {
        try {
          const parsed = JSON.parse(text)
          if (parsed.v && parsed.a && parsed.data) {
            // Looks like encrypted data
            const decrypted = await decryptData(text)
            return decrypted
          }
        } catch (err) {
          // Not encrypted, return as is
        }
      }

      return JSON.parse(text)
    } catch (err) {
      if (err.name === 'NotFoundError' || err.code === 'ENOENT') {
        return []
      }
      throw err
    }
  }

  /**
   * Write JSON to file (with automatic encryption)
   * Platform-specific implementation
   */
  async writeJSON(filename, data) {
    try {
      // Always encrypt data
      const content = await encryptData(data)

      if (this.isElectronApp) {
        // Electron: Write to file path
        const { fileSystem } = window.electronAPI
        const filePath = await this.getFileHandle(filename, true)
        await fileSystem.writeFile(filePath, content)
      } else {
        // Web: Use File System Access API
        const fileHandle = await this.getFileHandle(filename, true)
        const writable = await fileHandle.createWritable()

        try {
          await writable.write(content)
          await writable.close()
        } catch (err) {
          await writable.close()
          throw err
        }
      }
    } catch (err) {
      console.error('Failed to write JSON:', err)
      throw err
    }
  }

  /**
   * Initialize database (without requesting permission)
   * For web: Only works if folder is already selected and persisted
   * For desktop: Automatically uses/creates the swiftnote folder
   */
  async init() {
    try {
      if (this.isElectronApp) {
        // Desktop: Check for persisted folder first, else use default
        console.log('Initializing Electron DB...')
        
        // Try to retrieve persisted folder path
        const persistedPath = await this.getPersistedFolderPath()
        if (persistedPath) {
          // Use persisted folder
          this.dbHandle = persistedPath
          this.initialized = true
          console.log('Using persisted folder:', persistedPath)
        } else {
          // Use default folder
          await this.ensureDbFolder()
        }
        
        // Verify files exist or create them
        await this.getFileHandle(NOTES_FILE, true)
        await this.getFileHandle(TAGS_FILE, true)
        await this.getFileHandle(SETTINGS_FILE, true)
        return
      } else {
        // Web: Try to use persisted handle first
        const persistedHandle = await this.getPersistedHandle()
        
        if (persistedHandle) {
          try {
            // Check if we still have permission to access the folder
            const permission = await persistedHandle.queryPermission({ mode: 'readwrite' })
            if (permission === 'granted') {
              this.dbHandle = persistedHandle
              this.initialized = true
              // Verify files exist
              await this.getFileHandle(NOTES_FILE, true)
              await this.getFileHandle(TAGS_FILE, true)
              await this.getFileHandle(SETTINGS_FILE, true)
              return
            } else if (permission === 'prompt') {
              // Permission revoked - need to request again
              console.log('Permission prompt required, will need to select folder again')
              await this.clearPersistedHandle()
            }
          } catch (err) {
            console.warn('Persisted handle no longer valid:', err)
            // Clean up invalid handle
            await this.clearPersistedHandle()
          }
        }

        // No valid persisted handle - requires user interaction
        throw new Error('File system folder not selected. Please select a folder to store your notes.')
      }
    } catch (err) {
      console.error('Failed to initialize database:', err)
      throw err
    }
  }

  /**
   * Request folder permission and initialize
   * Web only: Must be called in response to user gesture (e.g., button click)
   * Desktop: Not needed - initialization is automatic
   */
  async initWithPermission() {
    try {
      if (this.isElectronApp) {
        // Desktop: Should not be called, but handle gracefully
        console.warn('initWithPermission called on desktop - using automatic initialization')
        await this.init()
        return
      }

      // Web: Request folder selection (requires user gesture)
      await this.requestDbFolder()
      
      // Verify files exist or create empty ones
      await this.getFileHandle(NOTES_FILE, true)
      await this.getFileHandle(TAGS_FILE, true)
      await this.getFileHandle(SETTINGS_FILE, true)
    } catch (err) {
      console.error('Failed to initialize database with permission:', err)
      throw err
    }
  }

  /**
   * Clear persisted handle
   */
  async clearPersistedHandle() {
    try {
      const db = await this.getIndexedDB()
      const tx = db.transaction('handles', 'readwrite')
      await tx.objectStore('handles').delete('dbHandle')
    } catch (err) {
      console.warn('Failed to clear persisted handle:', err)
    }
  }

  /**
   * Switch to default swiftnote folder (Desktop only)
   */
  async switchToDefaultFolder() {
    if (!this.isElectronApp) {
      throw new Error('This method is only available on desktop')
    }

    try {
      const { fileSystem } = window.electronAPI
      const defaultPath = await this.getDefaultFolderPath()
      
      // Verify folder exists or create it
      const exists = await fileSystem.fileExists(defaultPath)
      if (!exists) {
        await fileSystem.createDir(defaultPath)
      }
      
      // Update the db handle
      this.dbHandle = defaultPath
      this.initialized = true
      
      // Persist the folder path
      await this.persistFolderPath(defaultPath)
      
      // Create necessary files
      await this.getFileHandle('notes.json', true)
      await this.getFileHandle('tags.json', true)
      await this.getFileHandle('settings.json', true)
      
      console.log('Switched to default folder:', defaultPath)
      return defaultPath
    } catch (err) {
      console.error('Failed to switch to default folder:', err)
      throw err
    }
  }

  /**
   * Change folder for both web and desktop
   * Web: Shows file picker, stores handle in IndexedDB
   * Desktop: Shows native folder dialog, updates stored folder path
   */
  async changeFolder() {
    if (this.isElectronApp) {
      // Desktop: Use native folder picker
      try {
        const { fileSystem } = window.electronAPI
        const newFolderPath = await fileSystem.selectFolder()
        
        // Verify folder exists or create it
        const exists = await fileSystem.fileExists(newFolderPath)
        if (!exists) {
          await fileSystem.createDir(newFolderPath)
        }
        
        // Update the db handle
        this.dbHandle = newFolderPath
        this.initialized = true
        
        // Persist the folder path for next session
        await this.persistFolderPath(newFolderPath)
        
        // Create necessary files
        await this.getFileHandle('notes.json', true)
        await this.getFileHandle('tags.json', true)
        await this.getFileHandle('settings.json', true)
        
        console.log('Folder changed to:', newFolderPath)
        return newFolderPath
      } catch (err) {
        if (err.message.includes('cancelled')) {
          throw new Error('Folder selection cancelled')
        }
        throw err
      }
    } else {
      // Web: Clear persisted handle and request new one
      await this.clearPersistedHandle()
      await this.requestDbFolder()
      await this.getFileHandle('notes.json', true)
      await this.getFileHandle('tags.json', true)
      await this.getFileHandle('settings.json', true)
    }
  }

  /**
   * Upload files (Works on both web and desktop)
   */
  async uploadFiles(fileList) {
    if (this.isElectronApp) {
      return await this.uploadFilesElectron()
    } else {
      return await this.uploadFilesWeb(fileList)
    }
  }

  /**
   * Upload files on web using File System Access API
   */
  async uploadFilesWeb(fileList) {
    if (!fileList || fileList.length === 0) {
      return []
    }

    try {
      // Get the root folder handle (where notes are stored)
      const folderHandle = this.dbHandle

      // Get or create media folder
      const mediaFolder = await folderHandle.getDirectoryHandle(MEDIA_FOLDER_NAME, { create: true })

      const uploadedFiles = []

      for (const file of fileList) {
        try {
          // Create or overwrite file
          const fileHandle = await mediaFolder.getFileHandle(file.name, { create: true })
          const writable = await fileHandle.createWritable()
          await writable.write(file)
          await writable.close()

          // Create data URL for preview
          const dataUrl = await this.createDataUrl(file)

          uploadedFiles.push({
            id: Date.now().toString() + Math.random(),
            name: file.name,
            path: `${MEDIA_FOLDER_NAME}/${file.name}`,
            relativePath: `${MEDIA_FOLDER_NAME}/${file.name}`,
            uploadedAt: new Date().toISOString(),
            type: this.getFileType(file.name),
            dataUrl: dataUrl,
            fileHandle: fileHandle  // Store for web access
          })
        } catch (err) {
          console.error('Failed to save file:', file.name, err)
        }
      }

      return uploadedFiles
    } catch (err) {
      console.error('Upload failed:', err)
      throw err
    }
  }

  /**
   * Upload files on desktop using Electron
   */
  async uploadFilesElectron() {
    try {
      const { fileSystem } = window.electronAPI
      
      // Select files
      const filePaths = await fileSystem.selectFiles()
      if (!filePaths.length) {
        return []
      }

      // Get or create media folder
      const folderPath = this.dbHandle
      const mediaPath = await fileSystem.pathJoin(folderPath, MEDIA_FOLDER_NAME)
      const mediaExists = await fileSystem.fileExists(mediaPath)
      if (!mediaExists) {
        await fileSystem.createDir(mediaPath)
      }

      // Copy files and collect metadata
      const uploadedFiles = []
      for (const sourcePath of filePaths) {
        const fileName = fileSystem.basename(sourcePath)
        const destPath = await fileSystem.pathJoin(mediaPath, fileName)
        
        try {
          await fileSystem.copyFile(sourcePath, destPath)
          
          uploadedFiles.push({
            id: Date.now().toString() + Math.random(),
            name: fileName,
            path: destPath,  // Full path for desktop access
            relativePath: `${MEDIA_FOLDER_NAME}/${fileName}`,  // Relative path for cross-platform consistency
            uploadedAt: new Date().toISOString(),
            type: this.getFileType(fileName)
          })
        } catch (err) {
          console.error('Failed to copy file:', fileName, err)
        }
      }

      return uploadedFiles
    } catch (err) {
      if (err.message.includes('cancelled')) {
        return []
      }
      throw err
    }
  }

  /**
   * Create data URL from File object (Web only)
   */
  async createDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => resolve(e.target.result)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  /**
   * Get file from media folder (Works on both platforms)
   * Returns data URL for images, or file content for other types
   */
  async getMediaFile(relativePath) {
    if (this.isElectronApp) {
      // Desktop: Use Electron file system
      try {
        const { fileSystem } = window.electronAPI
        const folderPath = this.dbHandle
        const filePath = await fileSystem.pathJoin(folderPath, relativePath)
        const fileExists = await fileSystem.fileExists(filePath)
        
        if (!fileExists) {
          throw new Error('File not found: ' + relativePath)
        }
        
        const ext = relativePath.split('.').pop()?.toLowerCase()
        if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) {
          // Return as base64 data URL
          const base64 = await fileSystem.readFileAsBase64(filePath)
          let mimeType = 'image/png'
          if (ext === 'jpg' || ext === 'jpeg') mimeType = 'image/jpeg'
          else if (ext === 'gif') mimeType = 'image/gif'
          else if (ext === 'webp') mimeType = 'image/webp'
          else if (ext === 'bmp') mimeType = 'image/bmp'
          return `data:${mimeType};base64,${base64}`
        }
        
        return filePath
      } catch (err) {
        console.error('Failed to get media file:', err)
        throw err
      }
    } else {
      // Web: Use File System Access API
      try {
        const folderHandle = this.dbHandle
        const parts = relativePath.split('/')
        
        // Navigate to media folder
        let currentHandle = folderHandle
        for (let i = 0; i < parts.length - 1; i++) {
          currentHandle = await currentHandle.getDirectoryHandle(parts[i], { create: false })
        }
        
        // Get the file
        const fileName = parts[parts.length - 1]
        const fileHandle = await currentHandle.getFileHandle(fileName)
        const file = await fileHandle.getFile()
        
        // Return as data URL
        return await this.createDataUrl(file)
      } catch (err) {
        console.error('Failed to get media file:', err)
        throw err
      }
    }
  }

  /**
   * Get file type based on extension
   */
  getFileType(fileName) {
    const ext = fileName.split('.').pop()?.toLowerCase() || ''
    
    if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) return 'image'
    if (['mp3', 'wav', 'flac', 'm4a', 'ogg'].includes(ext)) return 'audio'
    if (['mp4', 'avi', 'mov', 'mkv', 'webm'].includes(ext)) return 'video'
    if (ext === 'pdf') return 'pdf'
    
    return 'file'
  }

  /**
   * Read file as base64 (Desktop only)
   */
  async readFileAsBase64(filePath) {
    if (!this.isElectronApp) {
      throw new Error('This method is only available on desktop')
    }

    try {
      const { fileSystem } = window.electronAPI
      const fileContent = await fileSystem.readFile(filePath)
      return Buffer.from(fileContent, 'binary').toString('base64')
    } catch (err) {
      console.error('Failed to read file as base64:', err)
      throw err
    }
  }

  /**
   * Load all notes
   */
  async getNotes() {
    return await this.readJSON(NOTES_FILE)
  }

  /**
   * Load all tags
   */
  async getTags() {
    return await this.readJSON(TAGS_FILE)
  }

  /**
   * Load all settings
   */
  async getSettings() {
    const data = await this.readJSON(SETTINGS_FILE)
    return Array.isArray(data) ? data : []
  }

  /**
   * Save notes
   */
  async saveNotes(notes) {
    await this.writeJSON(NOTES_FILE, notes)
  }

  /**
   * Save tags
   */
  async saveTags(tags) {
    await this.writeJSON(TAGS_FILE, tags)
  }

  /**
   * Save settings
   */
  async saveSettings(settings) {
    await this.writeJSON(SETTINGS_FILE, settings)
  }

  /**
   * Export all data as JSON
   */
  async exportAllData() {
    const [notes, tags, settings] = await Promise.all([
      this.getNotes(),
      this.getTags(),
      this.getSettings()
    ])

    return {
      version: 1,
      exportDate: new Date().toISOString(),
      notes,
      tags,
      settings
    }
  }

  /**
   * Import data from JSON
   */
  async importData(data) {
    if (!data.notes || !data.tags || !data.settings) {
      throw new Error('Invalid import data format')
    }

    await Promise.all([
      this.saveNotes(data.notes),
      this.saveTags(data.tags),
      this.saveSettings(data.settings)
    ])
  }
}

export const fsDB = new FileSystemDB()

// Note operations
export const noteService = {
  async create(note) {
    const newNote = {
      id: Date.now().toString(),
      title: note.title || 'Untitled Note',
      content: note.content || '',
      tags: note.tags || [],
      isPinned: note.isPinned || false,
      isDeleted: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      wordCount: (note.content || '').split(/\s+/).filter(w => w.length > 0).length
    }

    const notes = await fsDB.getNotes()
    notes.push(newNote)
    await fsDB.saveNotes(notes)

    // Update tag counts
    for (const tag of newNote.tags) {
      await tagService.incrementCount(tag)
    }

    return newNote.id
  },

  async get(id) {
    const notes = await fsDB.getNotes()
    return notes.find(n => n.id === id)
  },

  async getAll() {
    return await fsDB.getNotes()
  },

  async update(id, updates) {
    const notes = await fsDB.getNotes()
    const index = notes.findIndex(n => n.id === id)

    if (index === -1) throw new Error(`Note ${id} not found`)

    const note = notes[index]

    // Update word count if content changes
    if (updates.content) {
      updates.wordCount = updates.content.split(/\s+/).filter(w => w.length > 0).length
    }

    updates.updatedAt = new Date().toISOString()

    // Handle tag updates
    if (updates.tags) {
      const oldTags = note.tags || []
      const newTags = updates.tags || []

      // Decrement count for removed tags
      for (const tag of oldTags) {
        if (!newTags.includes(tag)) {
          await tagService.decrementCount(tag)
        }
      }

      // Increment count for new tags
      for (const tag of newTags) {
        if (!oldTags.includes(tag)) {
          await tagService.incrementCount(tag)
        }
      }
    }

    notes[index] = { ...note, ...updates }
    await fsDB.saveNotes(notes)

    return notes[index]
  },

  async delete(id) {
    const notes = await fsDB.getNotes()
    const note = notes.find(n => n.id === id)

    if (!note) throw new Error(`Note ${id} not found`)

    // Decrement tag counts
    if (note.tags) {
      for (const tag of note.tags) {
        await tagService.decrementCount(tag)
      }
    }

    const filtered = notes.filter(n => n.id !== id)
    await fsDB.saveNotes(filtered)
  },

  async search(query) {
    const notes = await this.getAll()
    const lowercaseQuery = query.toLowerCase()

    return notes.filter(
      note =>
        note.title.toLowerCase().includes(lowercaseQuery) ||
        note.content.toLowerCase().includes(lowercaseQuery) ||
        note.tags.some(tag => tag.toLowerCase().includes(lowercaseQuery))
    )
  }
}

// Tag operations
export const tagService = {
  async create(name, color = '#3b82f6') {
    const tags = await fsDB.getTags()
    const existing = tags.find(t => t.name === name)

    if (existing) {
      return existing.id
    }

    const newTag = {
      id: Date.now().toString(),
      name,
      color,
      count: 0,
      createdAt: new Date().toISOString()
    }

    tags.push(newTag)
    await fsDB.saveTags(tags)

    return newTag.id
  },

  async getAll() {
    const tags = await fsDB.getTags()
    return tags.filter(t => t.count > 0) // Only return tags with notes
  },

  async incrementCount(name) {
    const tags = await fsDB.getTags()
    let tag = tags.find(t => t.name === name)

    if (tag) {
      tag.count = (tag.count || 0) + 1
    } else {
      tag = {
        id: Date.now().toString(),
        name,
        color: '#3b82f6',
        count: 1,
        createdAt: new Date().toISOString()
      }
      tags.push(tag)
    }

    await fsDB.saveTags(tags)
  },

  async decrementCount(name) {
    const tags = await fsDB.getTags()
    const tag = tags.find(t => t.name === name)

    if (tag) {
      tag.count = Math.max(0, tag.count - 1)
      if (tag.count === 0) {
        // Don't delete, just set count to 0
        // This preserves tag metadata
      }
    }

    await fsDB.saveTags(tags)
  },

  async delete(name) {
    const tags = await fsDB.getTags()
    const filtered = tags.filter(t => t.name !== name)
    await fsDB.saveTags(filtered)
  }
}

// Settings operations
export const settingsService = {
  async get(key) {
    const settings = await fsDB.getSettings()
    const setting = settings.find(s => s.key === key)
    return setting?.value ?? null
  },

  async set(key, value) {
    const settings = await fsDB.getSettings()
    const index = settings.findIndex(s => s.key === key)

    const newSetting = {
      key,
      value,
      updatedAt: new Date().toISOString()
    }

    if (index === -1) {
      settings.push(newSetting)
    } else {
      settings[index] = newSetting
    }

    await fsDB.saveSettings(settings)
  },

  async getAll() {
    return await fsDB.getSettings()
  },

  async delete(key) {
    const settings = await fsDB.getSettings()
    const filtered = settings.filter(s => s.key !== key)
    await fsDB.saveSettings(filtered)
  }
}
