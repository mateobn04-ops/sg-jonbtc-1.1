const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('stumbleDesktop', {
  isElectron: true,
  platform: process.platform,
});
