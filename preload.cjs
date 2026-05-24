console.log('[Preload] ===== PRELOAD SCRIPT STARTING =====');

const { contextBridge, ipcRenderer } = require('electron');
console.log('[Preload] Successfully imported electron');

// Expose IPC invoke to renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  isDev: process.env.NODE_ENV === 'development',
  
  // File system operations via IPC
  fileSystem: {
    getHomePath: () => ipcRenderer.invoke('fs:getHomePath'),
    fileExists: (filePath) => ipcRenderer.invoke('fs:fileExists', filePath),
    createDir: (dirPath) => ipcRenderer.invoke('fs:createDir', dirPath),
    readFile: (filePath) => ipcRenderer.invoke('fs:readFile', filePath),
    readFileAsBase64: (filePath) => ipcRenderer.invoke('fs:readFileAsBase64', filePath),
    writeFile: (filePath, content) => ipcRenderer.invoke('fs:writeFile', filePath, content),
    writeFileBase64: (filePath, base64Data) => ipcRenderer.invoke('fs:writeFileBase64', filePath, base64Data),
    deleteFile: (filePath) => ipcRenderer.invoke('fs:deleteFile', filePath),
    pathJoin: (...parts) => ipcRenderer.invoke('fs:pathJoin', ...parts),
    selectFolder: () => ipcRenderer.invoke('fs:selectFolder'),
    selectFiles: () => ipcRenderer.invoke('fs:selectFiles'),
    copyFile: (sourcePath, destPath) => ipcRenderer.invoke('fs:copyFile', sourcePath, destPath),
    downloadFile: (filePath) => ipcRenderer.invoke('fs:downloadFile', filePath),
    basename: (filePath) => {
      const parts = filePath.split(/[\\\/]/);
      return parts[parts.length - 1];
    }
  },
  
  // Window controls
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized')
  }
});

console.log('[Preload] electronAPI exposed to renderer process!');
