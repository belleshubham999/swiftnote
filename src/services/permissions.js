/**
 * System Privacy Control Handler
 * Respects macOS, Windows, and Linux permission models
 */

export class PermissionManager {
  constructor() {
    this.platform = this.detectPlatform()
  }

  detectPlatform() {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent
      if (ua.includes('Macintosh') || ua.includes('Mac OS')) return 'macos'
      if (ua.includes('Windows')) return 'windows'
      if (ua.includes('Linux')) return 'linux'
    }
    return 'unknown'
  }

  /**
   * Handle permission errors with platform-specific messages
   */
  handlePermissionError(error, context = {}) {
    const message = this.getPermissionMessage(error, context)
    return {
      allowed: false,
      message,
      platform: this.platform,
      error: error.message
    }
  }

  /**
   * Get user-friendly permission error messages
   */
  getPermissionMessage(error, context = {}) {
    const errorMsg = error.message || error.name || ''
    const errorCode = error.code || ''

    // macOS-specific
    if (this.platform === 'macos') {
      if (errorMsg.includes('EACCES') || errorMsg.includes('Permission denied')) {
        return `SwiftNote needs access to your files. Go to System Preferences > Security & Privacy > Files and Folders, then grant SwiftNote access to the folder you want to use.`
      }
      if (errorMsg.includes('ENOTDIR')) {
        return `The selected path is not a directory. Please select a valid folder.`
      }
    }

    // Windows-specific
    if (this.platform === 'windows') {
      if (errorMsg.includes('EACCES') || errorMsg.includes('denied')) {
        return `Access denied. The folder may be protected by Windows UAC. Try selecting a folder in your Documents or a custom location without restrictions.`
      }
      if (errorMsg.includes('ENOENT')) {
        return `The folder was not found. Please ensure the path exists and try again.`
      }
      if (errorMsg.includes('Unsupported')) {
        return `This folder type is not supported on Windows. Please try another location.`
      }
    }

    // Linux-specific
    if (this.platform === 'linux') {
      if (errorMsg.includes('EACCES') || errorMsg.includes('Permission denied')) {
        return `Permission denied. Check that you have read/write permissions for this folder. Try: chmod 755 /path/to/folder`
      }
      if (errorMsg.includes('ENOENT')) {
        return `The folder was not found. Please ensure the path exists and you have permission to access it.`
      }
    }

    // Generic fallback
    if (errorMsg.includes('EACCES')) {
      return `Permission denied. SwiftNote doesn't have access to this folder. Please choose another location or check your system permissions.`
    }
    if (errorMsg.includes('ENOENT')) {
      return `Folder not found. Please ensure the path exists.`
    }

    return `An error occurred: ${errorMsg}. Please try selecting a different folder.`
  }

  /**
   * Check if user can access a directory
   * Returns { canAccess: boolean, message: string }
   */
  async checkDirectoryAccess(folderPath, fileSystem) {
    try {
      // Try to read the directory
      const exists = await fileSystem.fileExists(folderPath)
      if (!exists) {
        return {
          canAccess: false,
          message: 'Folder does not exist'
        }
      }

      // Try to create a test file to verify write access
      const testFile = await fileSystem.pathJoin(folderPath, '.swiftnote-test')
      await fileSystem.writeFile(testFile, 'test')
      // Clean up test file
      // Note: We can't delete it via the current API, but that's OK
      
      return {
        canAccess: true,
        message: 'Folder is accessible'
      }
    } catch (error) {
      return {
        canAccess: false,
        message: this.getPermissionMessage(error, { path: folderPath })
      }
    }
  }

  /**
   * Get platform-specific recommended folders
   */
  getRecommendedFolders() {
    switch (this.platform) {
      case 'macos':
        return {
          default: '~/Documents/SwiftNote',
          suggestions: [
            '~/Documents',
            '~/Desktop',
            '~/Library/Application Support'
          ],
          restrictions: 'macOS may restrict access to certain system folders. Choose a folder in your Documents or Desktop.'
        }
      case 'windows':
        return {
          default: '%USERPROFILE%\\Documents\\SwiftNote',
          suggestions: [
            '%USERPROFILE%\\Documents',
            '%USERPROFILE%\\Desktop',
            '%USERPROFILE%\\AppData\\Local'
          ],
          restrictions: 'Windows may restrict access to system folders and Program Files. Use Documents or Desktop.'
        }
      case 'linux':
        return {
          default: '~/Documents/SwiftNote',
          suggestions: [
            '~/Documents',
            '~/Desktop',
            '~/.local/share'
          ],
          restrictions: 'Ensure you have read/write permissions. Some system folders may be restricted.'
        }
      default:
        return {
          default: 'user-selected-folder',
          suggestions: [],
          restrictions: 'Choose a folder you have full access to.'
        }
    }
  }

  /**
   * Provide privacy notice to user
   */
  getPrivacyNotice() {
    return {
      title: 'System Privacy & Permissions',
      message: this.getPlatformPrivacyMessage(),
      platform: this.platform
    }
  }

  getPlatformPrivacyMessage() {
    switch (this.platform) {
      case 'macos':
        return `SwiftNote respects macOS Privacy Preferences. Your notes are stored locally in the folder you select. SwiftNote will never access other folders without your explicit permission.`
      case 'windows':
        return `SwiftNote respects Windows UAC permissions. Your notes are stored locally in the folder you select. SwiftNote will never access protected system folders.`
      case 'linux':
        return `SwiftNote respects Linux file permissions. Your notes are stored locally in the folder you select, using your user permissions.`
      default:
        return `SwiftNote stores your notes locally in the folder you select and respects your system's privacy controls.`
    }
  }
}

export const permissionManager = new PermissionManager()
