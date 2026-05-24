const { app, BrowserWindow, Menu, ipcMain, dialog, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const fsPromises = require('fs').promises;

// Force logs to stderr (more reliable)
const log = (msg) => {
  console.error('[Electron] ' + msg);
};

log('=== ELECTRON MAIN PROCESS STARTED ===');

let mainWindow;

// Register IPC handlers
function registerIPCHandlers() {
  // File system operations
  ipcMain.handle('fs:getHomePath', () => {
    return app.getPath('home');
  });

  ipcMain.handle('fs:fileExists', async (event, filePath) => {
    return fs.existsSync(filePath);
  });

  ipcMain.handle('fs:createDir', async (event, dirPath) => {
    return fsPromises.mkdir(dirPath, { recursive: true });
  });

  ipcMain.handle('fs:readFile', async (event, filePath) => {
    return fsPromises.readFile(filePath, 'utf-8');
  });

  ipcMain.handle('fs:readFileAsBase64', async (event, filePath) => {
    log('fs:readFileAsBase64 handler called for:', filePath);
    
    try {
      const buffer = await fsPromises.readFile(filePath);
      const base64 = buffer.toString('base64');
      log('File read as base64 successfully');
      return base64;
    } catch (err) {
      log('Error reading file as base64:', err.message);
      throw err;
    }
  });

  ipcMain.handle('fs:writeFile', async (event, filePath, content) => {
    return fsPromises.writeFile(filePath, content, 'utf-8');
  });

  ipcMain.handle('fs:writeFileBase64', async (event, filePath, base64Data) => {
    log('fs:writeFileBase64 handler called for:', filePath);
    try {
      // Convert base64 to buffer
      const buffer = Buffer.from(base64Data, 'base64');
      await fsPromises.writeFile(filePath, buffer);
      log('File written as binary successfully:', filePath);
      return true;
    } catch (err) {
      log('Error writing file:', err.message);
      throw err;
    }
  });

  ipcMain.handle('fs:deleteFile', async (event, filePath) => {
    log('fs:deleteFile handler called for:', filePath);
    try {
      await fsPromises.unlink(filePath);
      log('File deleted successfully:', filePath);
      return true;
    } catch (err) {
      log('Error deleting file:', err.message);
      throw err;
    }
  });

  ipcMain.handle('fs:pathJoin', (event, ...parts) => {
    return path.join(...parts);
  });

  ipcMain.handle('fs:selectFolder', async (event) => {
    log('fs:selectFolder handler called');
    
    if (!mainWindow) {
      log('ERROR: Main window not initialized');
      throw new Error('Main window not initialized');
    }
    
    log('Showing folder picker dialog...');
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      title: 'Select folder for SwiftNote data',
      message: 'Choose a folder to store your notes'
    });
    
    if (result.canceled) {
      log('User cancelled folder selection');
      throw new Error('User cancelled folder selection');
    }
    
    log('Selected folder:', result.filePaths[0]);
    return result.filePaths[0];
  });

  ipcMain.handle('fs:selectFiles', async (event) => {
    log('fs:selectFiles handler called');
    
    if (!mainWindow) {
      log('ERROR: Main window not initialized');
      throw new Error('Main window not initialized');
    }
    
    log('Showing file picker dialog...');
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'All Files', extensions: ['*'] },
        { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'] },
        { name: 'Audio', extensions: ['mp3', 'wav', 'flac', 'm4a', 'ogg'] },
        { name: 'Video', extensions: ['mp4', 'avi', 'mov', 'mkv', 'webm'] },
        { name: 'PDFs', extensions: ['pdf'] },
        { name: 'Documents', extensions: ['doc', 'docx', 'txt', 'xls', 'xlsx'] }
      ]
    });
    
    if (result.canceled) {
      log('User cancelled file selection');
      throw new Error('User cancelled file selection');
    }
    
    log('Selected files:', result.filePaths);
    return result.filePaths;
  });

  ipcMain.handle('fs:copyFile', async (event, sourcePath, destPath) => {
    log('fs:copyFile handler called');
    log('Source:', sourcePath, 'Dest:', destPath);
    
    try {
      await fsPromises.copyFile(sourcePath, destPath);
      log('File copied successfully');
      return destPath;
    } catch (err) {
      log('Error copying file:', err.message);
      throw err;
    }
  });

  ipcMain.handle('fs:downloadFile', async (event, filePath) => {
    log('fs:downloadFile handler called');
    log('Received file path:', filePath);
    log('File path type:', typeof filePath);
    
    if (!mainWindow) {
      log('ERROR: Main window not initialized');
      throw new Error('Main window not initialized');
    }
    
    try {
      const fileExists = fs.existsSync(filePath);
      log('File exists:', fileExists);
      
      if (!fileExists) {
        log('ERROR: File does not exist at path:', filePath);
        throw new Error('File not found: ' + filePath);
      }
      
      log('Showing save dialog...');
      const result = await dialog.showSaveDialog(mainWindow, {
        defaultPath: path.basename(filePath),
        title: 'Save file'
      });
      
      log('Save dialog result:', result);
      
      if (result.canceled) {
        log('Download cancelled by user');
        throw new Error('Download cancelled');
      }
      
      log('Copying file from:', filePath, 'to:', result.filePath);
      await fsPromises.copyFile(filePath, result.filePath);
      log('File downloaded successfully to:', result.filePath);
      return result.filePath;
    } catch (err) {
      log('Error downloading file:', err.message);
      throw err;
    }
  });

  // Window control
  ipcMain.handle('window:minimize', () => {
    if (mainWindow) {
      mainWindow.minimize();
    }
  });

  ipcMain.handle('window:maximize', () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.handle('window:close', () => {
    if (mainWindow) {
      mainWindow.close();
    }
  });

  ipcMain.handle('window:isMaximized', () => {
    if (mainWindow) {
      return mainWindow.isMaximized();
    }
    return false;
  });
}

async function createWindow() {
  const isDev = process.env.NODE_ENV === 'development';
  const appPath = isDev ? __dirname : app.getAppPath();
  const preloadPath = path.join(appPath, 'preload.cjs');
  const iconPath = path.join(appPath, 'public/icons/favicon.ico');
  
  log('isDev: ' + isDev);
  log('appPath: ' + appPath);
  log('preloadPath: ' + preloadPath);
  log('preloadPath exists: ' + fs.existsSync(preloadPath));
  log('iconPath: ' + iconPath);
  log('iconPath exists: ' + fs.existsSync(iconPath));

  const icon = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : undefined;

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: icon,
    frame: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: preloadPath,
    },
  });

  const startUrl = isDev
    ? 'http://localhost:5173'
    : `file://${path.join(appPath, 'dist/index.html')}`;

  log('Loading URL: ' + startUrl);

  // Clear cache for development to ensure fresh code
  if (isDev) {
    log('Development mode: Clearing cache');
    mainWindow.webContents.session.clearCache();
    mainWindow.webContents.session.clearStorageData({
      storages: ['appcache', 'cookies', 'filesystem', 'indexdb', 'shadercache', 'websql', 'serviceworkers']
    });
  }

  await mainWindow.loadURL(startUrl);
  
  log('URL loaded, webContents ready');

  mainWindow.webContents.on('did-finish-load', () => {
    log('did-finish-load: Page fully loaded');
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Setup app lifecycle
app.whenReady().then(() => {
  registerIPCHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Create application menu
const template = [
  {
    label: 'File',
    submenu: [
      {
        label: 'Exit',
        accelerator: 'CmdOrCtrl+Q',
        click: () => {
          app.quit();
        },
      },
    ],
  },
  {
    label: 'Edit',
    submenu: [
      { label: 'Undo', accelerator: 'CmdOrCtrl+Z', selector: 'undo:' },
      { label: 'Redo', accelerator: 'Shift+CmdOrCtrl+Z', selector: 'redo:' },
      { type: 'separator' },
      { label: 'Cut', accelerator: 'CmdOrCtrl+X', selector: 'cut:' },
      { label: 'Copy', accelerator: 'CmdOrCtrl+C', selector: 'copy:' },
      { label: 'Paste', accelerator: 'CmdOrCtrl+V', selector: 'paste:' },
    ],
  },
  {
    label: 'View',
    submenu: [
      {
        label: 'Reload',
        accelerator: 'CmdOrCtrl+R',
        click: () => {
          if (mainWindow) mainWindow.reload();
        },
      },
    ],
  },
];

const menu = Menu.buildFromTemplate(template);
Menu.setApplicationMenu(menu);
