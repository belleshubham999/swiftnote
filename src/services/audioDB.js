/**
 * Audio Recording Service
 * Uses File System Access API for both Electron and Web
 * Electron: via IPC handlers
 * Web: native File System Access API
 */

import { fsDB } from './fileSystemDB'

// Detect environment
const isElectronApp = () => {
  if (typeof window === 'undefined') return false
  return window.electronAPI?.isElectron === true
}

class AudioDB {
  constructor() {
    this.initialized = false
    this.isElectron = isElectronApp()
    this.webDbHandle = null // File system handle for web version
    console.log('[AudioDB] Environment:', this.isElectron ? 'Electron' : 'Web (File System API)')
  }

  /**
   * Convert blob to base64 string
   */
  blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => {
        const base64 = reader.result.split(',')[1]
        resolve(base64)
      }
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  }

  /**
   * Convert base64 string to blob
   */
  base64ToBlob(base64String) {
    const binaryString = atob(base64String)
    const bytes = new Uint8Array(binaryString.length)
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i)
    }
    return new Blob([bytes], { type: 'audio/webm' })
  }

  /**
   * Get database folder handle (for web version)
   */
  async getWebDbFolder() {
    if (this.webDbHandle) return this.webDbHandle

    try {
      // Try to get persisted handle first
      this.webDbHandle = await fsDB.dbHandle
      if (this.webDbHandle) {
        console.log('[AudioDB] Using persisted file system handle')
        return this.webDbHandle
      }

      console.log('[AudioDB] No file system access yet')
      return null
    } catch (error) {
      console.error('[AudioDB] Error getting web db folder:', error)
      return null
    }
  }

  /**
   * Get all recordings
   */
  async getRecordings() {
    try {
      console.log('[AudioDB] Getting recordings, isElectron:', this.isElectron)
      
      if (this.isElectron) {
        return await this.getRecordingsElectron()
      } else {
        return await this.getRecordingsWeb()
      }
    } catch (error) {
      console.error('[AudioDB] Failed to get recordings:', error)
      return []
    }
  }

  async getRecordingsElectron() {
    try {
      console.log('[AudioDB] Getting Electron recordings...')
      
      if (!window.electronAPI?.fileSystem) {
        console.error('[AudioDB] electronAPI.fileSystem not available')
        return []
      }

      const fileSystem = window.electronAPI.fileSystem
      const folderPath = await fsDB.getPersistedFolderPath()
      
      if (!folderPath) {
        console.log('[AudioDB] No folder path initialized yet')
        return []
      }

      console.log('[AudioDB] Folder path:', folderPath)

      const recordingsPath = await fileSystem.pathJoin(folderPath, 'recordings.json')
      const exists = await fileSystem.fileExists(recordingsPath)

      if (!exists) {
        console.log('[AudioDB] recordings.json does not exist')
        return []
      }

      const content = await fileSystem.readFile(recordingsPath)
      const recordings = JSON.parse(content)
      console.log('[AudioDB] Loaded recordings from Electron:', recordings.length)
      return recordings
    } catch (error) {
      console.error('[AudioDB] Failed to get Electron recordings:', error)
      return []
    }
  }

  async getRecordingsWeb() {
    try {
      console.log('[AudioDB] Getting Web recordings from File System API...')
      
      const dbHandle = await this.getWebDbFolder()
      if (!dbHandle) {
        console.log('[AudioDB] File system not initialized')
        return []
      }

      try {
        const recordingsFile = await dbHandle.getFileHandle('recordings.json')
        const file = await recordingsFile.getFile()
        const content = await file.text()
        const recordings = JSON.parse(content)
        console.log('[AudioDB] Loaded recordings from Web:', recordings.length)
        return recordings
      } catch (err) {
        if (err.name === 'NotFoundError') {
          console.log('[AudioDB] recordings.json does not exist')
          return []
        }
        throw err
      }
    } catch (error) {
      console.error('[AudioDB] Failed to get Web recordings:', error)
      return []
    }
  }

  /**
   * Get audio blob by recording ID
   */
  async getAudioBlob(recordingId) {
    try {
      console.log('[AudioDB] Getting blob for recording:', recordingId)
      
      if (this.isElectron) {
        return await this.getAudioBlobElectron(recordingId)
      } else {
        return await this.getAudioBlobWeb(recordingId)
      }
    } catch (error) {
      console.error('[AudioDB] Failed to load audio blob:', error)
      throw error
    }
  }

  async getAudioBlobElectron(recordingId) {
    try {
      console.log('[AudioDB] Getting Electron blob:', recordingId)
      
      const fileSystem = window.electronAPI.fileSystem
      const folderPath = await fsDB.getPersistedFolderPath()
      if (!folderPath) throw new Error('Folder path not initialized')

      const audioFolderPath = await fileSystem.pathJoin(folderPath, 'audio')
      const filePath = await fileSystem.pathJoin(audioFolderPath, `${recordingId}.webm`)

      console.log('[AudioDB] Reading file:', filePath)
      const base64 = await fileSystem.readFileAsBase64(filePath)
      console.log('[AudioDB] Loaded base64, length:', base64.length)
      
      const blob = this.base64ToBlob(base64)
      console.log('[AudioDB] Converted to blob, size:', blob.size)
      return blob
    } catch (error) {
      console.error('[AudioDB] Failed to get audio blob from Electron:', error)
      throw error
    }
  }

  async getAudioBlobWeb(recordingId) {
    try {
      console.log('[AudioDB] Getting Web blob:', recordingId)
      
      const dbHandle = await this.getWebDbFolder()
      if (!dbHandle) throw new Error('File system not initialized')

      const audioFolder = await dbHandle.getDirectoryHandle('audio', { create: false })
      const audioFile = await audioFolder.getFileHandle(`${recordingId}.webm`)
      const file = await audioFile.getFile()
      
      console.log('[AudioDB] Found blob, size:', file.size)
      return file
    } catch (error) {
      console.error('[AudioDB] Failed to get audio blob from Web:', error)
      throw error
    }
  }

  /**
   * Save recording with audio blob
   */
  async saveRecording(recordingData, audioBlob) {
    try {
      console.log('[AudioDB] Saving recording:', recordingData.id, 'isElectron:', this.isElectron)
      
      if (this.isElectron) {
        return await this.saveRecordingElectron(recordingData, audioBlob)
      } else {
        return await this.saveRecordingWeb(recordingData, audioBlob)
      }
    } catch (error) {
      console.error('[AudioDB] Failed to save recording:', error)
      throw error
    }
  }

  async saveRecordingElectron(recordingData, audioBlob) {
    try {
      console.log('[AudioDB] Saving to Electron filesystem')
      
      const fileSystem = window.electronAPI.fileSystem
      const folderPath = await fsDB.getPersistedFolderPath()
      if (!folderPath) throw new Error('Folder path not initialized')

      console.log('[AudioDB] Folder path:', folderPath)

      // Create audio folder if needed
      const audioFolderPath = await fileSystem.pathJoin(folderPath, 'audio')
      const audioFolderExists = await fileSystem.fileExists(audioFolderPath)
      if (!audioFolderExists) {
        console.log('[AudioDB] Creating audio folder')
        await fileSystem.createDir(audioFolderPath)
      }

      // Convert blob to base64
      console.log('[AudioDB] Converting blob to base64')
      const base64Data = await this.blobToBase64(audioBlob)
      console.log('[AudioDB] Base64 length:', base64Data.length)

      // Save audio file
      const audioFilePath = await fileSystem.pathJoin(audioFolderPath, `${recordingData.id}.webm`)
      console.log('[AudioDB] Saving audio file:', audioFilePath)
      
      await fileSystem.writeFileBase64(audioFilePath, base64Data)
      console.log('[AudioDB] Audio file saved')

      // Save metadata
      const recordingsPath = await fileSystem.pathJoin(folderPath, 'recordings.json')
      const recordingsContent = await fileSystem.fileExists(recordingsPath)
        ? await fileSystem.readFile(recordingsPath)
        : '[]'

      const recordings = JSON.parse(recordingsContent)
      recordings.push({
        id: recordingData.id,
        name: recordingData.name,
        createdAt: recordingData.createdAt,
        size: audioBlob.size,
        timestamp: recordingData.timestamp
      })

      await fileSystem.writeFile(recordingsPath, JSON.stringify(recordings, null, 2))
      console.log('[AudioDB] Metadata saved')

      return recordingData
    } catch (error) {
      console.error('[AudioDB] Failed to save recording to Electron:', error)
      throw error
    }
  }

  async saveRecordingWeb(recordingData, audioBlob) {
    try {
      console.log('[AudioDB] Saving to Web File System API')
      
      const dbHandle = await this.getWebDbFolder()
      if (!dbHandle) throw new Error('File system not initialized. Please enable file system access.')

      // Create audio folder
      let audioFolder
      try {
        audioFolder = await dbHandle.getDirectoryHandle('audio')
      } catch (err) {
        if (err.name === 'NotFoundError') {
          console.log('[AudioDB] Creating audio folder')
          audioFolder = await dbHandle.getDirectoryHandle('audio', { create: true })
        } else {
          throw err
        }
      }

      // Save audio file
      const audioFileName = `${recordingData.id}.webm`
      console.log('[AudioDB] Saving audio file:', audioFileName)
      
      const audioFileHandle = await audioFolder.getFileHandle(audioFileName, { create: true })
      const writable = await audioFileHandle.createWritable()
      await writable.write(audioBlob)
      await writable.close()
      console.log('[AudioDB] Audio file saved')

      // Save metadata
      let recordings = []
      try {
        const recordingsFile = await dbHandle.getFileHandle('recordings.json')
        const file = await recordingsFile.getFile()
        const content = await file.text()
        recordings = JSON.parse(content)
      } catch (err) {
        // File doesn't exist yet, start with empty array
        console.log('[AudioDB] Creating new recordings.json')
      }

      recordings.push({
        id: recordingData.id,
        name: recordingData.name,
        createdAt: recordingData.createdAt,
        size: audioBlob.size,
        timestamp: recordingData.timestamp
      })

      const recordingsFileHandle = await dbHandle.getFileHandle('recordings.json', { create: true })
      const writable2 = await recordingsFileHandle.createWritable()
      await writable2.write(JSON.stringify(recordings, null, 2))
      await writable2.close()
      console.log('[AudioDB] Metadata saved')

      return recordingData
    } catch (error) {
      console.error('[AudioDB] Failed to save recording to Web:', error)
      throw error
    }
  }

  /**
   * Delete recording
   */
  async deleteRecording(recordingId) {
    try {
      console.log('[AudioDB] Deleting recording:', recordingId)
      
      if (this.isElectron) {
        return await this.deleteRecordingElectron(recordingId)
      } else {
        return await this.deleteRecordingWeb(recordingId)
      }
    } catch (error) {
      console.error('[AudioDB] Failed to delete recording:', error)
      throw error
    }
  }

  async deleteRecordingElectron(recordingId) {
    try {
      console.log('[AudioDB] Deleting from Electron')
      
      const fileSystem = window.electronAPI.fileSystem
      const folderPath = await fsDB.getPersistedFolderPath()
      if (!folderPath) throw new Error('Folder path not initialized')

      // Delete audio file
      const audioFolderPath = await fileSystem.pathJoin(folderPath, 'audio')
      const audioFilePath = await fileSystem.pathJoin(audioFolderPath, `${recordingId}.webm`)

      try {
        await fileSystem.deleteFile(audioFilePath)
        console.log('[AudioDB] Audio file deleted')
      } catch (err) {
        console.warn('[AudioDB] Could not delete audio file:', err)
      }

      // Update metadata
      const recordingsPath = await fileSystem.pathJoin(folderPath, 'recordings.json')
      const content = await fileSystem.readFile(recordingsPath)
      let recordings = JSON.parse(content)
      recordings = recordings.filter(r => r.id !== recordingId)
      await fileSystem.writeFile(recordingsPath, JSON.stringify(recordings, null, 2))
      console.log('[AudioDB] Metadata updated')
    } catch (error) {
      console.error('[AudioDB] Failed to delete recording from Electron:', error)
      throw error
    }
  }

  async deleteRecordingWeb(recordingId) {
    try {
      console.log('[AudioDB] Deleting from Web')
      
      const dbHandle = await this.getWebDbFolder()
      if (!dbHandle) throw new Error('File system not initialized')

      const audioFolder = await dbHandle.getDirectoryHandle('audio')
      
      try {
        await audioFolder.removeEntry(`${recordingId}.webm`)
        console.log('[AudioDB] Audio file deleted')
      } catch (err) {
        console.warn('[AudioDB] Could not delete audio file:', err)
      }

      // Update metadata
      const recordingsFile = await dbHandle.getFileHandle('recordings.json')
      const file = await recordingsFile.getFile()
      const content = await file.text()
      let recordings = JSON.parse(content)
      recordings = recordings.filter(r => r.id !== recordingId)
      
      const writable = await recordingsFile.createWritable()
      await writable.write(JSON.stringify(recordings, null, 2))
      await writable.close()
      console.log('[AudioDB] Metadata updated')
    } catch (error) {
      console.error('[AudioDB] Failed to delete recording from Web:', error)
      throw error
    }
  }
}

export const audioDb = new AudioDB()

// Audio recording operations
export const audioService = {
  async create(blob) {
    const recordingId = Date.now().toString()
    const now = new Date()

    const recording = {
      id: recordingId,
      name: `Recording ${now.toLocaleTimeString()}`,
      createdAt: now.toISOString(),
      size: blob.size,
      timestamp: Date.now()
    }

    try {
      await audioDb.saveRecording(recording, blob)
      return recording
    } catch (error) {
      console.error('[audioService] Failed to create recording:', error)
      throw error
    }
  },

  async getAll() {
    return await audioDb.getRecordings()
  },

  async getBlob(id) {
    return await audioDb.getAudioBlob(id)
  },

  async delete(id) {
    return await audioDb.deleteRecording(id)
  }
}
