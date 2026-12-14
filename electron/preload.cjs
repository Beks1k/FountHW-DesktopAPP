const { contextBridge } = require('electron')

// Read-only information for the web app. No Node or Electron APIs are
// exposed, so a bug in the renderer cannot reach the operating system.
contextBridge.exposeInMainWorld('fountDesktop', {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  },
})
