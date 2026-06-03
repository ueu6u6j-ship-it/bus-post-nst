import { app, BrowserWindow, ipcMain, shell } from 'electron'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

process.env.DIST = path.join(__dirname, '../dist')
process.env.VITE_PUBLIC = app.isPackaged ? process.env.DIST : path.join(process.env.DIST, '../public')

let win
const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']

// Single Instance Lock
const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })

  function createWindow() {
    win = new BrowserWindow({
      width: 1280,
      height: 800,
      icon: path.join(process.env.VITE_PUBLIC, 'logo.png'),
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        nodeIntegration: false,
        contextIsolation: true,
        spellcheck: true
      },
      autoHideMenuBar: true,
    })

    win.webContents.on('did-finish-load', () => {
      win?.webContents.send('main-process-message', (new Date).toLocaleString())
    })

    if (VITE_DEV_SERVER_URL) {
      win.loadURL(VITE_DEV_SERVER_URL)
    } else {
      win.loadFile(path.join(process.env.DIST, 'index.html'))
    }
  }

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
      win = null
    }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })

  app.whenReady().then(createWindow)
}

ipcMain.handle('save-pdf', async (event, fileName) => {
  if (!win) return false;
  
  try {
    const data = await win.webContents.printToPDF({
      printBackground: true,
      margins: { marginType: 'none' },
      pageSize: 'A6'
    });

    const docPath = path.join(app.getPath('documents'), 'NST_Estimates');
    if (!fs.existsSync(docPath)) {
      fs.mkdirSync(docPath, { recursive: true });
    }

    const fullPath = path.join(docPath, fileName || `Estimate_${Date.now()}.pdf`);
    fs.writeFileSync(fullPath, data);
    
    shell.showItemInFolder(fullPath);
    return fullPath;
  } catch (error) {
    console.error('PDF generation failed:', error);
    return false;
  }
});

ipcMain.handle('print-estimate', async (event) => {
  if (!win) return false;
  
  return new Promise((resolve) => {
    win.webContents.print({
      silent: false,
      printBackground: true,
      deviceName: '',
      margins: { marginType: 'none' },
      landscape: false,
      pageSize: 'A6'
    }, (success, failureReason) => {
      if (!success) console.log('Print failed: ', failureReason);
      resolve(success);
    });
  });
})
