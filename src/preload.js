'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// The shell UI is local and trusted; service pages get no preload at all.
// The shell only needs the platform name so labels can say Windows/Linux
// correctly. No other Node/process access is exposed.
contextBridge.exposeInMainWorld('hubdesk', {
  platform: process.platform,
  getState: () => ipcRenderer.invoke('get-state'),
  onState: (callback) => ipcRenderer.on('state', (event, state) => callback(state)),
  onNotice: (callback) => ipcRenderer.on('notice', (event, text) => callback(text)),
  shellReady: () => ipcRenderer.send('shell-ready'),
  setModalOpen: (open) => ipcRenderer.send('modal-open', open),
  addAccount: (input) => ipcRenderer.invoke('add-account', input),
  activateAccount: (accountId) => ipcRenderer.send('activate-account', accountId),
  renameAccount: (accountId, label) => ipcRenderer.invoke('rename-account', { accountId, label }),
  toggleKeepAwake: (accountId) => ipcRenderer.send('toggle-keep-awake', accountId),
  toggleMuted: (accountId) => ipcRenderer.send('toggle-muted', accountId),
  reloadAccount: (accountId) => ipcRenderer.send('reload-account', accountId),
  reorderAccounts: (orderedIds) => ipcRenderer.send('reorder-accounts', orderedIds),
  pasteLoginLink: (accountId, link) => ipcRenderer.invoke('paste-login-link', { accountId, link }),
  signOutAccount: (accountId) => ipcRenderer.invoke('sign-out-account', accountId),
  removeAccount: (accountId) => ipcRenderer.invoke('remove-account', accountId),
  signOutAll: () => ipcRenderer.invoke('sign-out-all'),
  updateSettings: (patch) => ipcRenderer.invoke('update-settings', patch),
  sidebarResize: (width, collapsed) => ipcRenderer.send('sidebar-resize', { width, collapsed }),
  zoomAccount: (accountId, direction) => ipcRenderer.send('zoom-account', { accountId, direction }),
  addCategory: (name) => ipcRenderer.invoke('add-category', { name }),
  renameCategory: (categoryId, name) => ipcRenderer.invoke('rename-category', { categoryId, name }),
  deleteCategory: (categoryId) => ipcRenderer.invoke('delete-category', categoryId),
  moveAccount: (accountId, categoryId) => ipcRenderer.invoke('move-account', { accountId, categoryId }),
  setPrimaryAccount: (accountId) => ipcRenderer.invoke('set-primary-account', accountId),
  chooseDownloadFolder: () => ipcRenderer.invoke('choose-download-folder'),
  openDownloadFolder: () => ipcRenderer.invoke('open-download-folder'),
  openDataFolder: () => ipcRenderer.invoke('open-data-folder'),
  clearCache: () => ipcRenderer.invoke('clear-cache'),
  applyDefaultZoom: () => ipcRenderer.invoke('apply-default-zoom'),
  resetSettings: () => ipcRenderer.invoke('reset-settings'),
  addExtension: () => ipcRenderer.invoke('add-extension'),
  toggleExtension: (extensionId, enabled) => ipcRenderer.invoke('toggle-extension', { extensionId, enabled }),
  removeExtension: (extensionId) => ipcRenderer.invoke('remove-extension', extensionId),
  setAccountProxy: (accountId, proxy) => ipcRenderer.invoke('set-account-proxy', { accountId, proxy }),
  testAccountProxy: (accountId, proxy) => ipcRenderer.invoke('test-account-proxy', { accountId, proxy }),
  exportAccounts: () => ipcRenderer.invoke('export-accounts'),
  importAccounts: () => ipcRenderer.invoke('import-accounts'),
});
