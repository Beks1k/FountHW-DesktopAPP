const { app, BrowserWindow, Menu, shell, session } = require('electron')
const path = require('node:path')
const http = require('node:http')
const fs = require('node:fs')
const { URL } = require('node:url')

const DEV_URL = process.env.ELECTRON_START_URL
const DIST_DIR = path.join(__dirname, '..', 'dist')
const isDev = Boolean(DEV_URL)

let mainWindow = null
let staticServer = null

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

// A tiny loopback-only server. Loading the built app over http:// instead of
// file:// keeps Firebase Auth, IndexedDB persistence and storage working the
// same way they do in a normal browser.
function startStaticServer(root) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(path.join(root, 'index.html'))) {
      reject(new Error('dist/index.html is missing. Run npm run build:desktop first.'))
      return
    }

    const server = http.createServer((req, res) => {
      let pathname
      try {
        pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname)
      } catch {
        res.writeHead(400)
        res.end('Bad request')
        return
      }

      const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '')
      let filePath = path.join(root, relative)
      if (!filePath.startsWith(root + path.sep) && filePath !== root) {
        res.writeHead(403)
        res.end('Forbidden')
        return
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        // SPA fallback for navigation requests, 404 for missing assets.
        if (path.extname(relative)) {
          res.writeHead(404)
          res.end('Not found')
          return
        }
        filePath = path.join(root, 'index.html')
      }

      const ext = path.extname(filePath).toLowerCase()
      const headers = {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://*.googleapis.com https://*.google.com https://*.firebaseio.com wss://*.firebaseio.com https://*.firebaseapp.com; frame-src 'self' https://*.firebaseapp.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      }
      if (relative.startsWith('assets/')) {
        headers['Cache-Control'] = 'public, max-age=31536000, immutable'
      } else {
        headers['Cache-Control'] = 'no-cache'
      }

      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(500)
          res.end('Could not read file')
          return
        }
        res.writeHead(200, headers)
        res.end(data)
      })
    })

    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({ server, origin: `http://127.0.0.1:${port}` })
    })
  })
}

function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#faf6ec',
    title: 'FountHW',
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  })

  mainWindow.once('ready-to-show', () => mainWindow.show())
  mainWindow.on('closed', () => {
    mainWindow = null
  })

  const serverOrigin = new URL(url).origin
  mainWindow.webContents.on('will-navigate', (event, target) => {
    if (new URL(target).origin !== serverOrigin) {
      event.preventDefault()
      if (/^https?:/i.test(target)) shell.openExternal(target)
    }
  })

  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:/i.test(target)) shell.openExternal(target)
    return { action: 'deny' }
  })

  mainWindow.loadURL(url)
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null)

    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
      // The app needs clipboard write for the "copy PIN" buttons and nothing else.
      callback(permission === 'clipboard-sanitized-write')
    })

    let url = DEV_URL
    if (!isDev) {
      const { server, origin } = await startStaticServer(DIST_DIR)
      staticServer = server
      url = `${origin}/`
    }
    createWindow(url)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow(url)
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('before-quit', () => {
    if (staticServer) staticServer.close()
  })
}
