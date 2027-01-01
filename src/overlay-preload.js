'use strict';

// Floating overlays above the account page: the full-size exit button and
// the permission card. Each can do exactly one thing.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hubdeskOverlay', {
  exitFullSize: () => ipcRenderer.send('overlay-exit-full-size'),
  answerPermission: (allowed) => ipcRenderer.send('overlay-permission-answer', allowed === true),
  updateAction: (action) => ipcRenderer.send('overlay-update-action', action === 'download' ? 'download' : 'later'),
});
