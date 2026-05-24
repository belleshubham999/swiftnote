import { useState, useEffect } from 'react'
import { X, RotateCcw, Download, Upload, Trash2, Home, AlertCircle } from 'lucide-react'
import { fsDB } from '../services/fileSystemDB'
import { exportDataToFile, importDataFromFile } from '../services/migration'
import { permissionManager } from '../services/permissions'

export default function SettingsModal({ isOpen, onClose, folderPath, onFolderChange }) {
  const [isChangingFolder, setIsChangingFolder] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [defaultFolderPath, setDefaultFolderPath] = useState(null)
  const [isDefaultFolder, setIsDefaultFolder] = useState(false)
  const [privacyNotice, setPrivacyNotice] = useState(permissionManager.getPrivacyNotice())

  // Check if running in Electron
  const isElectron = typeof window !== 'undefined' && window.electronAPI?.isElectron === true

  // Get default folder path on mount or when isOpen changes
  useEffect(() => {
    if (isOpen && isElectron) {
      fsDB.getDefaultFolderPath().then(path => {
        setDefaultFolderPath(path)
        // Check if current folder is the default
        setIsDefaultFolder(folderPath === path)
      }).catch(err => {
        console.warn('Failed to get default folder path:', err)
      })
    }
  }, [isOpen, folderPath, isElectron])

  if (!isOpen) return null

  async function handleChangeFolder() {
    setError('')
    try {
      // Use unified changeFolder method that works on both platforms
      const newFolderPath = await fsDB.changeFolder()
      onFolderChange?.()
      setSuccess('Folder changed successfully!')
      setTimeout(() => {
        window.location.reload()
      }, 1500)
    } catch (err) {
      if (err.name === 'AbortError' || err.message.includes('cancelled')) {
        // User cancelled, don't show error
        return
      }
      
      // Use permission manager for better error messages
      if (isElectron) {
        const permResult = permissionManager.handlePermissionError(err, { action: 'changeFolder' })
        setError(permResult.message)
      } else {
        setError('Failed to change folder: ' + err.message)
      }
    }
  }

  async function handleUseDefaultFolder() {
    setError('')
    try {
      await fsDB.switchToDefaultFolder()
      onFolderChange?.()
      setSuccess('Switched to default folder!')
      setTimeout(() => {
        window.location.reload()
      }, 1500)
    } catch (err) {
      setError('Failed to switch to default folder: ' + err.message)
    }
  }

  async function handleExportData() {
    setError('')
    try {
      await exportDataToFile()
      setSuccess('Data exported successfully!')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError('Failed to export data')
    }
  }

  async function handleImportData() {
    setError('')
    try {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.json'
      input.onchange = async (e) => {
        const file = e.target.files?.[0]
        if (file) {
          await importDataFromFile(file)
          setSuccess('Data imported successfully!')
          setTimeout(() => {
            window.location.reload()
          }, 1500)
        }
      }
      input.click()
    } catch (err) {
      setError('Failed to import data')
    }
  }

  async function handleClearData() {
    if (confirm('Are you sure? This will delete all your notes permanently!')) {
      setError('')
      try {
        // Clear all data by writing empty arrays
        await fsDB.saveNotes([])
        await fsDB.saveTags([])
        await fsDB.saveSettings([])
        setSuccess('All data cleared!')
        setTimeout(() => {
          window.location.reload()
        }, 1500)
      } catch (err) {
        setError('Failed to clear data')
      }
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg max-w-md w-full mx-4 max-h-96 overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
          <h2 className="text-xl font-bold">Settings</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Error Message */}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 text-sm">
              {success}
            </div>
          )}

          {/* Folder Section */}
          <div>
            <h2 className="font-semibold mb-3 text-sm">Data Folder</h2>
            <div className="space-y-2">
              <div className="p-3 rounded-lg bg-gray-100 dark:bg-gray-700 text-sm">
                <p className="text-gray-600 dark:text-gray-400 mb-1">
                  {isElectron ? 'Current folder (Desktop)' : 'Current folder'}
                </p>
                <p className="font-mono text-xs break-all text-gray-900 dark:text-gray-100">
                  {folderPath || 'Not selected'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleChangeFolder}
                  className="flex items-center justify-center space-x-2 px-3 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors text-sm"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Change</span>
                </button>
                {isElectron && (
                  <button
                    onClick={handleUseDefaultFolder}
                    disabled={isDefaultFolder}
                    className={`flex items-center justify-center space-x-2 px-3 py-2 rounded-lg transition-colors text-sm ${
                      isDefaultFolder
                        ? 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                    title={isDefaultFolder ? 'Already using default folder' : 'Switch to default folder'}
                  >
                    <Home className="w-4 h-4" />
                    <span>Default</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Backup Section */}
          <div>
            <h2 className="font-semibold mb-3 text-sm">Backup & Restore</h2>
            <div className="space-y-2">
              <button
                onClick={handleExportData}
                className="w-full flex items-center justify-center space-x-2 px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm"
              >
                <Download className="w-4 h-4" />
                <span>Export Backup</span>
              </button>
              <button
                onClick={handleImportData}
                className="w-full flex items-center justify-center space-x-2 px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm"
              >
                <Upload className="w-4 h-4" />
                <span>Import Backup</span>
              </button>
            </div>
          </div>

          {/* Danger Zone */}
          <div>
            <h2 className="font-semibold mb-3 text-sm text-red-600 dark:text-red-400">Danger Zone</h2>
            <button
              onClick={handleClearData}
              className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-200 dark:hover:bg-red-900/40 transition-colors text-sm"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear All Data</span>
            </button>
          </div>

          {/* Privacy Notice */}
          <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
            <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
              <AlertCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-blue-700 dark:text-blue-300">
                <p className="font-semibold mb-1">Privacy & Permissions</p>
                {isElectron ? (
                  <p>{privacyNotice.message}</p>
                ) : (
                  <p>SwiftNote stores your notes in the folder you select using the File System Access API. Your browser will ask for permission to access this folder, which you can grant or revoke at any time in your browser settings.</p>
                )}
              </div>
            </div>
          </div>

          {/* About Section */}
          <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
            <h2 className="font-semibold mb-2 text-sm">About</h2>
            <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
              <p><strong>SwiftNote</strong> v1.0.0</p>
              <p>A secure local notes application with file system storage and AES-256-GCM encryption.</p>
              <p className="mt-2">Your data is stored locally on your computer and encrypted before being saved.</p>
              {isElectron && (
                <p className="mt-2 text-blue-600 dark:text-blue-400">
                  Platform: {permissionManager.platform.charAt(0).toUpperCase() + permissionManager.platform.slice(1)}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
