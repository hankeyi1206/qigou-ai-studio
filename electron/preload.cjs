const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopBridge', Object.freeze({
  secureKey: Object.freeze({
    get: () => ipcRenderer.invoke('secure-key:get'),
    set: (value) => ipcRenderer.invoke('secure-key:set', value),
    delete: () => ipcRenderer.invoke('secure-key:delete')
  }),
  requestApi: (payload) => ipcRenderer.invoke('api:request', payload),
  cancelApiRequest: (requestId) => ipcRenderer.send('api:cancel', requestId),
  platform: process.platform,
  appVersion: process.env.npm_package_version || '1.0.0'
}));
