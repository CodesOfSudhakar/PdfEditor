const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  openPdf: () => ipcRenderer.invoke('pdf:open'),
  openPdfMultiple: () => ipcRenderer.invoke('pdf:openMultiple'),
  savePdf: (defaultName, data) => ipcRenderer.invoke('pdf:save', defaultName, data),
  overwritePdf: (filePath, data) => ipcRenderer.invoke('pdf:overwrite', filePath, data),
});
