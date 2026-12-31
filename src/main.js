'use strict';

const { app, BrowserWindow, WebContentsView, session, ipcMain, shell, dialog, nativeTheme, Tray, Menu, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  SERVICES,
  serviceById,
  validateHttpsUrl,
  parseUnreadFromTitle,
  classifyUrl,
  pickAccountsToHibernate,
  cleanUserAgent,
  clampZoom,
  nextZoom,
  ensurePrimaryAccounts,
  cleanCategoryName,
  DEFAULT_SETTINGS,
  sanitizeSettings,
  notificationsAllowed,
  chooseStartupAccount,
  uniqueDownloadName,
  normalizeProxy,
  proxyRulesFor,
  parseExtensionManifest,
  originAllowedForAccount,
  linuxGraphicsSwitches,
  shellLoadAction,
  SHELL_READY_TIMEOUT_MS,
  SHELL_LOAD_HARD_CAP_MS,
  relaunchExecPath,
} = require('./logic');

const APP_NAME = 'HubDesk'; // working name, not final
app.setName(APP_NAME);

// Linux blank-window guard (v0.5.1): Electron's default Vulkan graphics
// backend does not compose on Wayland, leaving a white window with no
// shell inside. Must run before the app is ready. See logic.js.
const SAFE_MODE = process.argv.includes('--hubdesk-safe-mode');
for (const [name, value] of linuxGraphicsSwitches(process.platform, process.argv)) {
  if (value === null) app.commandLine.appendSwitch(name);
  else app.commandLine.appendSwitch(name, value);
}
if (SAFE_MODE && process.platform === 'linux') app.disableHardwareAcceleration();

// One copy only: a second launch focuses the running app instead of
// loading every account session again (RAM) in a duplicate process.
if (!app.requestSingleInstanceLock()) {
  // Exit now, before any startup code runs: a second copy must not start
  // Chromium against the locked user-data folder. The running copy gets
  // the 'second-instance' event and brings its window to the front.
  app.exit(0);
}
app.on('second-instance', () => showMainWindow());

// A bad certificate is never waved through, for any account or popup.
app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  event.preventDefault();
  callback(false);
});

// Hardware acceleration must be decided before the app is ready, so the
// saved setting is read straight from disk here. Changing it in Settings
// therefore needs a restart, which the Settings hint says plainly.
try {
  const early = JSON.parse(fs.readFileSync(
    path.join(app.getPath('userData'), 'settings.json'), 'utf8'));
  if (early && early.hardwareAcceleration === false) app.disableHardwareAcceleration();
} catch { /* first run: defaults apply */ }

let mainWindow = null;
let accounts = []; // { id, serviceId, label, url, keepAwake, muted, zoom, categoryId, primary, proxy }
let extensions = []; // user-added unpacked extensions: { id, name, version, path, enabled, permissions, warnings, loadError }
let categories = []; // user-made categories: { id, name }
let settings = { ...DEFAULT_SETTINGS };
const views = new Map(); // accountId -> { view, lastUsedAt, unread, title }
let activeAccountId = null;
let shellReady = false;
let modalOpen = false;
let tray = null;
let isQuitting = false;
let shellWatchdog = null;
let shellHardCap = null;
let shellErrorShown = false;

// Best-effort local error log. Shell/startup problems only; never account
// URLs, query strings, or anything from a service page.
function logError(message) {
  try {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(
      path.join(dir, 'hubdesk-errors.log'),
      new Date().toISOString() + ' ' + String(message).slice(0, 500) + '\n');
  } catch { /* log is best-effort */ }
}

function errorLogPath() {
  return path.join(app.getPath('userData'), 'hubdesk-errors.log');
}

// One automatic retry with safe Linux graphics (XWayland, GPU off).
// Accounts, settings and sign-ins are untouched; only rendering changes.
let relaunchingSafeMode = false;
function relaunchSafeMode(reason) {
  if (relaunchingSafeMode) return; // one automatic retry, never a loop
  relaunchingSafeMode = true;
  const execPath = relaunchExecPath(process.env, process.execPath);
  logError('shell not ready (' + reason + '); relaunching in safe graphics mode'
    + ' [version=' + app.getVersion() + ' platform=' + process.platform
    + ' appImage=' + Boolean(process.env.APPIMAGE) + ' execPath=' + execPath + ']');
  isQuitting = true;
  try { flushSaves(); } catch { /* nothing saved yet on first run */ }
  const args = process.argv.slice(1)
    .filter((a) => !String(a).startsWith('--ozone-platform') && a !== '--hubdesk-safe-mode');
  // Inside an AppImage the executable lives in a temporary FUSE mount that
  // disappears on exit; relaunch the .AppImage file itself (APPIMAGE env).
  app.relaunch({
    execPath,
    args: [...args, '--hubdesk-safe-mode', '--ozone-platform=x11', '--disable-gpu'],
  });
  app.exit(0);
}

// Native error box: paints even when the renderer cannot, so the user
// never stares at a silent white window.
function showShellError(detail) {
  if (shellErrorShown) return;
  shellErrorShown = true;
  logError('shell load failed: ' + detail);
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.show();
  dialog.showErrorBox(
    'HubDesk could not load',
    'The HubDesk window opened but its interface did not load.\n\n'
    + 'Detail: ' + detail + '\n\n'
    + 'Your accounts and sign-ins are safe on this computer; nothing was deleted.\n\n'
    + 'Please try closing HubDesk and opening it again. If it still shows a blank '
    + 'window, send the log file below to the person who gave you HubDesk:\n'
    + errorLogPath());
}

function dataFile(name) {
  return path.join(app.getPath('userData'), name);
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

// Atomic write: a crash mid-write must not corrupt the account list.
function writeJson(file, value) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

let accountsSaveTimer = null;
let settingsSaveTimer = null;

function saveAccounts() {
  writeJson(dataFile('accounts.json'), accounts);
}

// Zoom clicks and account switches fire many times a second; writing the
// whole JSON file synchronously each time is wasted disk work. Coalesce,
// and flush on quit so nothing is lost.
function scheduleSaveAccounts() {
  if (accountsSaveTimer) return;
  accountsSaveTimer = setTimeout(() => { accountsSaveTimer = null; saveAccounts(); }, 300);
}

function scheduleSaveSettings() {
  if (settingsSaveTimer) return;
  settingsSaveTimer = setTimeout(() => { settingsSaveTimer = null; saveSettings(); }, 300);
}

function flushSaves() {
  if (accountsSaveTimer) { clearTimeout(accountsSaveTimer); accountsSaveTimer = null; saveAccounts(); }
  if (settingsSaveTimer) { clearTimeout(settingsSaveTimer); settingsSaveTimer = null; saveSettings(); }
}

function saveCategories() {
  writeJson(dataFile('categories.json'), categories);
}

function saveExtensions() {
  writeJson(dataFile('extensions.json'), extensions);
}

function saveSettings() {
  writeJson(dataFile('settings.json'), settings);
}

function loadState() {
  const savedAccounts = readJson(dataFile('accounts.json'), []);
  accounts = Array.isArray(savedAccounts)
    ? savedAccounts.filter((a) => a && a.id && a.url && a.label)
    : [];
  settings = sanitizeSettings(readJson(dataFile('settings.json'), {}));
  const savedCategories = readJson(dataFile('categories.json'), []);
  categories = Array.isArray(savedCategories)
    ? savedCategories.filter((c) => c && c.id && cleanCategoryName(c.name))
      .map((c) => ({ id: c.id, name: cleanCategoryName(c.name) }))
    : [];
  const savedExtensions = readJson(dataFile('extensions.json'), []);
  extensions = Array.isArray(savedExtensions)
    ? savedExtensions.filter((e) => e && e.id && e.path && e.name)
      .map((e) => ({
        id: String(e.id),
        name: String(e.name).slice(0, 80),
        version: typeof e.version === 'string' ? e.version : '',
        path: String(e.path),
        enabled: e.enabled !== false,
        permissions: Array.isArray(e.permissions) ? e.permissions.filter((x) => typeof x === 'string') : [],
        warnings: Array.isArray(e.warnings) ? e.warnings : [],
        loadError: typeof e.loadError === 'string' ? e.loadError : '',
      }))
    : [];
  // v0.2.0 migration: the Muse service pointed at meta.ai (Meta AI chat)
  // instead of muse.ai (the Muse agent). Fix saved Muse accounts in place
  // so an existing account opens the right site without being re-added.
  let migrated = false;
  for (const account of accounts) {
    if (account.serviceId === 'muse' && /meta\.ai/.test(account.url)) {
      account.url = 'https://muse.ai/';
      migrated = true;
    }
    if (typeof account.zoom !== 'number') account.zoom = 1;
    // v0.3.0 migration: accounts saved before categories existed belong to
    // their default service group; the first account of each service is
    // its main account. Nothing is lost and nothing needs re-adding.
    if (!('categoryId' in account)) account.categoryId = null;
    // v0.4.0: per-account proxy. Old accounts simply have none. Automatic
    // service categories are gone; categoryId now means only a category
    // the user made themselves, so nothing else needs migrating.
    const proxy = normalizeProxy(account.proxy);
    const cleanProxy = proxy.ok ? proxy.proxy : { mode: 'none', host: '', port: null, enabled: false, label: '' };
    if (JSON.stringify(account.proxy || null) !== JSON.stringify(cleanProxy)) {
      account.proxy = cleanProxy;
      migrated = true;
    }
  }
  if (ensurePrimaryAccounts(accounts)) migrated = true;
  if (migrated) saveAccounts();
}

function accountById(id) {
  return accounts.find((a) => a.id === id) || null;
}

function stateForRenderer() {
  return {
    appName: APP_NAME,
    version: app.getVersion(),
    services: SERVICES,
    categories,
    accounts: accounts.map((a) => {
      const live = views.get(a.id);
      return {
        ...a,
        serviceName: (serviceById(a.serviceId) || {}).name || 'Custom website',
        awake: Boolean(live),
        unread: live ? live.unread : null,
        active: a.id === activeAccountId,
      };
    }),
    settings,
    extensions,
    activeAccountId,
    awakeCount: views.size,
  };
}

let pushTimer = null;

// Page titles change constantly (unread counts, timers). Sending full
// state and re-rendering the whole list for every title change is the
// main source of shell jank, so pushes are coalesced to at most ~7/sec.
function pushState(immediate = false) {
  if (!mainWindow || mainWindow.isDestroyed() || !shellReady) return;
  if (immediate) {
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    mainWindow.webContents.send('state', stateForRenderer());
    return;
  }
  if (pushTimer) return;
  pushTimer = setTimeout(() => {
    pushTimer = null;
    if (mainWindow && !mainWindow.isDestroyed() && shellReady) {
      mainWindow.webContents.send('state', stateForRenderer());
    }
  }, 150);
}

// --- Session setup: one isolated partition per account ---------------------

const CALL_SERVICES = new Set(['whatsapp', 'messenger', 'telegram']);

// Extensions are loaded per account session (Electron has no global
// extension registry). Track what is loaded where so toggling works.
const loadedExtensions = new Map(); // partition -> Map(recordId -> loadedId)

async function loadExtensionsIntoSession(account, ses) {
  const partition = 'persist:account-' + account.id;
  if (!loadedExtensions.has(partition)) loadedExtensions.set(partition, new Map());
  const loaded = loadedExtensions.get(partition);
  for (const record of extensions) {
    if (!record.enabled || loaded.has(record.id)) continue;
    try {
      const ext = await ses.extensions.loadExtension(record.path);
      loaded.set(record.id, ext.id);
      if (record.loadError) { record.loadError = ''; saveExtensions(); pushState(); }
    } catch (error) {
      const message = 'Could not load: ' + String(error && error.message || error).slice(0, 220);
      if (record.loadError !== message) {
        record.loadError = message;
        saveExtensions();
        pushState();
      }
    }
  }
}

async function unloadExtensionEverywhere(recordId) {
  for (const [partition, loaded] of loadedExtensions.entries()) {
    const loadedId = loaded.get(recordId);
    if (!loadedId) continue;
    try {
      await session.fromPartition(partition).extensions.removeExtension(loadedId);
    } catch { /* already removed */ }
    loaded.delete(recordId);
  }
}

async function applyProxy(account, ses) {
  const rules = proxyRulesFor(account.proxy);
  try {
    if (rules) {
      await ses.setProxy({ mode: 'fixed_servers', proxyRules: rules, proxyBypassRules: '<local>' });
    } else {
      await ses.setProxy({ mode: 'direct' });
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: String(error && error.message || error).slice(0, 220) };
  }
}

const configuredPartitions = new Set();

function setupSession(account) {
  const ses = session.fromPartition('persist:account-' + account.id);
  applyProxy(account, ses);
  loadExtensionsIntoSession(account, ses);
  // Handlers are registered once per partition. Registering again on every
  // wake stacked duplicate permission/download handlers on the session.
  if (configuredPartitions.has(account.id)) return ses;
  configuredPartitions.add(account.id);
  const ua = cleanUserAgent(ses.getUserAgent(), APP_NAME);
  ses.setUserAgent(ua);
  try { ses.setSpellCheckerEnabled(Boolean(settings.spellcheck)); } catch { /* older platform */ }

  // Deny by default on every partition. Notifications follow the setting;
  // camera/microphone only for services where calls are the point.
  ses.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const requestingUrl = (details && details.requestingUrl) || webContents.getURL();
    const ownSite = originAllowedForAccount(requestingUrl, account.url);
    if (permission === 'notifications') {
      callback(ownSite && notificationsAllowed(settings, account));
      return;
    }
    if ((permission === 'media' || permission === 'camera' || permission === 'microphone')
      && ownSite && CALL_SERVICES.has(account.serviceId)) {
      callback(true);
      return;
    }
    if (permission === 'clipboard-sanitized-write') {
      callback(true);
      return;
    }
    callback(false);
  });
  ses.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
    const ownSite = originAllowedForAccount(requestingOrigin || webContents.getURL(), account.url);
    if (permission === 'notifications') return ownSite && notificationsAllowed(settings, account);
    if ((permission === 'media' || permission === 'camera' || permission === 'microphone')
      && ownSite && CALL_SERVICES.has(account.serviceId)) return true;
    return false;
  });

  ses.on('will-download', (event, item) => {
    let folder = settings.downloadFolder;
    if (!folder || !fs.existsSync(folder)) folder = app.getPath('downloads');
    let existing = [];
    try { existing = fs.readdirSync(folder); } catch { existing = []; }
    const name = uniqueDownloadName(item.getFilename(), existing);
    let target = path.join(folder, name);
    if (settings.askDownloadLocation) {
      const chosen = dialog.showSaveDialogSync(mainWindow, {
        title: 'Save download',
        defaultPath: target,
      });
      if (!chosen) { item.cancel(); return; }
      target = chosen;
    }
    item.setSavePath(target);
    item.once('done', (doneEvent, state) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('notice', state === 'completed'
          ? 'Downloaded: ' + target
          : 'Download did not finish: ' + item.getFilename());
      }
    });
  });

  return ses;
}

function createView(account) {
  setupSession(account);
  const view = new WebContentsView({
    webPreferences: {
      partition: 'persist:account-' + account.id,
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      backgroundThrottling: true,
      // No preload: remote pages get no bridge into the app at all.
    },
  });
  const record = { view, lastUsedAt: Date.now(), unread: null, title: '' };
  views.set(account.id, record);

  const wc = view.webContents;
  wc.setAudioMuted(Boolean(account.muted));
  wc.setZoomFactor(clampZoom(account.zoom));
  wc.on('did-finish-load', () => wc.setZoomFactor(clampZoom(account.zoom)));

  // Per-account zoom from inside the page too: Ctrl + / Ctrl - / Ctrl 0
  // zoom only this account's page, never the whole app.
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !(input.control || input.meta)) return;
    if (input.key === '=' || input.key === '+') { event.preventDefault(); setAccountZoom(account.id, nextZoom(account.zoom, 1)); }
    else if (input.key === '-') { event.preventDefault(); setAccountZoom(account.id, nextZoom(account.zoom, -1)); }
    else if (input.key === '0') { event.preventDefault(); setAccountZoom(account.id, 1); }
  });

  wc.on('page-title-updated', (event, title) => {
    record.title = title;
    record.unread = parseUnreadFromTitle(title);
    updateTaskbarBadge();
    pushState();
  });

  wc.on('will-navigate', (event, url) => {
    const kind = classifyUrl(url, account.url);
    if (kind === 'block') event.preventDefault();
    // Top-level navigation inside the account is left alone otherwise:
    // sign-in flows redirect across domains and must not be broken.
  });

  wc.setWindowOpenHandler(({ url }) => {
    const kind = classifyUrl(url, account.url);
    if (kind === 'external') {
      // Only web/mail/phone links ever reach the system browser.
      if (/^(https:|mailto:|tel:)/i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    }
    if (kind === 'block') return { action: 'deny' };
    // Sign-in popups open in a small window on the same account session,
    // so the flow keeps its cookies and its opener.
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        width: 520,
        height: 680,
        autoHideMenuBar: true,
        // Native frame on Linux so the window manager keeps its controls;
        // the hidden title bar + overlay is for Windows/macOS.
        ...(process.platform === 'linux'
          ? {}
          : {
            titleBarStyle: 'hidden',
            titleBarOverlay: { color: '#ffffff', symbolColor: '#17171a', height: 40 },
          }),
        webPreferences: {
          partition: 'persist:account-' + account.id,
          contextIsolation: true,
          nodeIntegration: false,
          nodeIntegrationInWorker: false,
          nodeIntegrationInSubFrames: false,
          sandbox: true,
          webSecurity: true,
          allowRunningInsecureContent: false,
        },
      },
    };
  });

  wc.loadURL(account.url);
  return record;
}

function setAccountZoom(accountId, zoom) {
  const account = accountById(accountId);
  if (!account) return;
  account.zoom = clampZoom(zoom);
  scheduleSaveAccounts();
  const record = views.get(accountId);
  if (record) record.view.webContents.setZoomFactor(account.zoom);
  pushState();
}

function destroyView(accountId) {
  const record = views.get(accountId);
  if (!record) return;
  views.delete(accountId);
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.contentView.removeChildView(record.view);
    }
  } catch { /* already removed */ }
  try {
    record.view.webContents.close();
  } catch { /* already closed */ }
  updateTaskbarBadge();
}

function layoutActiveView() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const record = activeAccountId ? views.get(activeAccountId) : null;
  if (!record) return;
  const [width, height] = mainWindow.getContentSize();
  // Must match styles.css / renderer.js: collapsed icon rail + drag divider.
  const sidebar = (settings.sidebarCollapsed ? 68 : Math.min(Math.max(settings.sidebarWidth, 200), 420)) + 5;
  const topBar = 56;
  const statusBar = 40;
  record.view.setBounds({
    x: sidebar,
    y: topBar,
    width: Math.max(0, width - sidebar),
    height: Math.max(0, height - topBar - statusBar),
  });
  record.view.setVisible(!modalOpen);
}

function enforceAwakeCap() {
  const awake = [...views.entries()].map(([id, record]) => ({
    id,
    keepAwake: Boolean((accountById(id) || {}).keepAwake),
    lastUsedAt: record.lastUsedAt,
  }));
  for (const id of pickAccountsToHibernate(awake, activeAccountId, settings.awakeCap)) {
    destroyView(id);
  }
}

function activateAccount(accountId) {
  const account = accountById(accountId);
  if (!account) return;
  // Detach the previously shown view (it may stay awake in the background).
  const previous = activeAccountId ? views.get(activeAccountId) : null;
  if (previous && activeAccountId !== accountId) {
    try { mainWindow.contentView.removeChildView(previous.view); } catch { /* noop */ }
  }
  activeAccountId = accountId;
  settings.lastAccountId = accountId;
  scheduleSaveSettings();

  let record = views.get(accountId);
  if (!record) record = createView(account);
  record.lastUsedAt = Date.now();
  record.unread = null;
  mainWindow.contentView.addChildView(record.view);
  layoutActiveView();
  enforceAwakeCap();
  // The cap may have slept others; make sure the active view is attached.
  layoutActiveView();
  updateTaskbarBadge();
  pushState();
}

function updateTaskbarBadge() {
  if (settings.showUnreadBadge === false) {
    try { app.setBadgeCount(0); } catch { /* not supported everywhere */ }
    return;
  }
  let total = 0;
  for (const [id, record] of views.entries()) {
    if (id !== activeAccountId && typeof record.unread === 'number') total += record.unread;
  }
  try {
    app.setBadgeCount(total);
  } catch { /* not supported on every platform */ }
}

// Idle hibernation: sleep background accounts that have not been used.
setInterval(() => {
  const idleMinutes = Number(settings.hibernateIdleMinutes) || 0;
  if (idleMinutes <= 0) return;
  const cutoff = Date.now() - idleMinutes * 60 * 1000;
  let changed = false;
  for (const [id, record] of [...views.entries()]) {
    if (id === activeAccountId) continue;
    const account = accountById(id);
    if (account && account.keepAwake) continue;
    if (record.lastUsedAt < cutoff) {
      destroyView(id);
      changed = true;
    }
  }
  if (changed) pushState();
}, 30000);

// --- Window -----------------------------------------------------------------

// No old strip on top (v0.4.1): the default menu bar is removed entirely and
// the native minimise/maximise/close buttons sit inside our own top bar via
// titleBarOverlay, coloured to match the theme. Dragging works from the top
// bar itself (-webkit-app-region in styles.css).
function titleBarOverlay() {
  const dark = settings.theme === 'dark'
    || (settings.theme === 'system' && nativeTheme.shouldUseDarkColors);
  return {
    color: dark ? '#222224' : '#ffffff',
    symbolColor: dark ? '#f4f4f2' : '#17171a',
    height: 56,
  };
}

function applyTitleBarOverlay() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try { mainWindow.setTitleBarOverlay(titleBarOverlay()); } catch { /* platform without overlay */ }
}

function createWindow() {
  const savedBounds = readJson(dataFile('window.json'), null);
  mainWindow = new BrowserWindow({
    width: savedBounds && savedBounds.width ? savedBounds.width : 1280,
    height: savedBounds && savedBounds.height ? savedBounds.height : 820,
    minWidth: 860,
    minHeight: 560,
    show: false,
    autoHideMenuBar: true,
    // Native frame on Linux so the window manager keeps its controls;
    // the hidden title bar + overlay is for Windows/macOS.
    ...(process.platform === 'linux'
      ? {}
      : { titleBarStyle: 'hidden', titleBarOverlay: titleBarOverlay() }),
    icon: path.join(__dirname, 'logo.png'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1c1c1e' : '#f5f5f4',
    title: APP_NAME,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      backgroundThrottling: true,
    },
  });

  shellReady = false;
  // Loading page first (v0.5.2): on a slow disk or a FUSE-mounted AppImage
  // the shell can take a while to read. The user sees "Opening HubDesk"
  // instead of an empty white window while that happens.
  let shellLoadStarted = false;
  const loadShell = () => {
    if (shellLoadStarted || !mainWindow || mainWindow.isDestroyed()) return;
    shellLoadStarted = true;
    mainWindow.loadFile(path.join(__dirname, 'index.html'));
  };
  mainWindow.loadFile(path.join(__dirname, 'loading.html'));
  // The shell is a local file and must never navigate away or open windows.
  // The allowed navigations are the loading page, the shell itself, and
  // back to the shell from the error page retry link.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const target = String(url);
    if (!target.endsWith('/index.html') && !target.endsWith('/loading.html')) {
      event.preventDefault();
    }
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // Safety net: never leave an invisible running app. If even the loading
  // page is slow to paint, still show the window (its background colour is
  // the app colour, not white) so the user sees something instead of
  // "it does not run".
  const showFallback = setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      mainWindow.show();
    }
  }, 4000);
  // Blank-window watchdog (v0.5.2): the timer starts only after the shell
  // page has finished loading. Slow disk/FUSE reads before that point are
  // not a graphics failure and must not trigger a safe-mode relaunch (the
  // old fixed 10-second timer did exactly that on AppImages). Once the page
  // has loaded, 20 seconds without the shell reporting ready really does
  // mean it is not painting: retry once in safe graphics mode on Linux,
  // otherwise show a native error box. Never a silent white screen.
  const armShellWatchdog = () => {
    if (shellWatchdog) clearTimeout(shellWatchdog);
    shellWatchdog = setTimeout(() => {
      const action = shellLoadAction({
        platform: process.platform, safeMode: SAFE_MODE, shellReady,
      });
      if (action === 'relaunch-safe') relaunchSafeMode('watchdog timeout after page load');
      else if (action === 'error-box') {
        showShellError('the interface loaded but did not start within 20 seconds');
      }
    }, SHELL_READY_TIMEOUT_MS);
  };
  // Hard cap: if the shell page never finishes loading at all (180s), act
  // the same way instead of leaving the loading page up forever.
  if (shellHardCap) clearTimeout(shellHardCap);
  shellHardCap = setTimeout(() => {
    if (shellReady) return;
    logError('shell page did not finish loading within '
      + Math.round(SHELL_LOAD_HARD_CAP_MS / 1000) + ' seconds'
      + ' [version=' + app.getVersion() + ' platform=' + process.platform
      + ' safeMode=' + SAFE_MODE + ' appImage=' + Boolean(process.env.APPIMAGE) + ']');
    const action = shellLoadAction({
      platform: process.platform, safeMode: SAFE_MODE, shellReady,
    });
    if (action === 'relaunch-safe') relaunchSafeMode('shell load hard cap');
    else if (action === 'error-box') {
      showShellError('the interface did not finish loading within '
        + Math.round(SHELL_LOAD_HARD_CAP_MS / 1000) + ' seconds');
    }
  }, SHELL_LOAD_HARD_CAP_MS);
  mainWindow.webContents.on('did-finish-load', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const url = mainWindow.webContents.getURL();
    if (url.endsWith('/loading.html')) {
      loadShell();
    } else if (url.endsWith('/index.html') && !shellReady) {
      armShellWatchdog();
    }
  });
  mainWindow.webContents.on('did-fail-load', (_e, code, desc, failedUrl, isMainFrame) => {
    if (!isMainFrame) return;
    if (String(failedUrl).endsWith('/loading.html') && !shellLoadStarted) {
      logError('loading page failed ' + code + ' ' + desc + '; loading shell directly');
      loadShell();
      return;
    }
    logError('shell load failed ' + code + ' ' + desc
      + ' [version=' + app.getVersion() + ' platform=' + process.platform
      + ' safeMode=' + SAFE_MODE + ' appImage=' + Boolean(process.env.APPIMAGE) + ']');
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.show();
    // Plain local error page with a way back, instead of a white window.
    const detail = ('Error ' + code + ': ' + desc)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
      + '<title>HubDesk</title></head>'
      + '<body style="font-family:system-ui,sans-serif;background:#f4f4f2;color:#17171a;'
      + 'margin:0;padding:48px 32px">'
      + '<h1 style="font-size:20px">HubDesk could not load</h1>'
      + '<p>The HubDesk interface did not load. Your accounts and sign-ins are '
      + 'safe on this computer; nothing was deleted.</p>'
      + '<p>' + detail + '</p>'
      + '<p><a href="index.html">Try again</a></p>'
      + '<p style="color:#63635f">Log file: ' + errorLogPath()
        .replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</p>'
      + '</body></html>';
    mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  });
  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    logError('shell renderer gone: ' + (details && details.reason));
    if (shellReady) return; // a later crash is handled by reopening the app
    const action = shellLoadAction({
      platform: process.platform, safeMode: SAFE_MODE, shellReady,
    });
    if (action === 'relaunch-safe') relaunchSafeMode('renderer gone');
    else showShellError('the interface process stopped (' + (details && details.reason) + ')');
  });
  mainWindow.webContents.on('console-message', (event) => {
    // Shell page errors only (local file); helps diagnose a blank shell.
    if (event && (event.level === 'error' || event.level === 3)) {
      logError('shell console: ' + String(event.message || '').slice(0, 300));
    }
  });
  mainWindow.once('ready-to-show', () => {
    clearTimeout(showFallback);
    mainWindow.maximize();
    if (settings.launchMinimized && settings.closeToTray && ensureTray()) {
      // Stay in the tray until the user opens the app.
    } else if (settings.launchMinimized) {
      mainWindow.show();
      mainWindow.minimize();
    } else {
      mainWindow.show();
    }
  });

  mainWindow.on('resize', layoutActiveView);
  mainWindow.on('close', (event) => {
    const bounds = mainWindow.getNormalBounds();
    writeJson(dataFile('window.json'), { width: bounds.width, height: bounds.height });
    // Only hide when a tray icon really exists, or the app would vanish
    // with no way back on a platform without a tray.
    if (settings.closeToTray && !isQuitting && ensureTray()) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  mainWindow.on('closed', () => {
    for (const id of [...views.keys()]) destroyView(id);
    mainWindow = null;
  });
}

// --- Tray (only when "keep running in the tray" is on) ------------------------

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function ensureTray() {
  if (tray) return tray;
  try {
    const iconPath = path.join(__dirname, 'tray-icon.png');
    const icon = nativeImage.createFromPath(iconPath);
    tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
    tray.setToolTip(APP_NAME);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open ' + APP_NAME, click: showMainWindow },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => { isQuitting = true; app.quit(); },
      },
    ]));
    tray.on('click', showMainWindow);
    tray.on('double-click', showMainWindow);
  } catch {
    tray = null; // no tray on this platform: closing still quits normally
  }
  return tray;
}

function destroyTray() {
  if (tray) {
    try { tray.destroy(); } catch { /* already gone */ }
    tray = null;
  }
}

// --- IPC from the shell UI ----------------------------------------------------

function registerIpc() {
  // Only the local shell window may talk to the main process. Service pages
  // have no preload, but defence in depth: even a compromised shell frame
  // or a stray popup cannot invoke account/proxy/extension actions.
  const fromShell = (event) => Boolean(mainWindow && !mainWindow.isDestroyed()
    && event.sender === mainWindow.webContents
    && event.senderFrame
    && event.senderFrame.url.startsWith('file:')
    && event.senderFrame.url.endsWith('/index.html'));
  const handle = (channel, fn) => ipcMain.handle(channel, (event, ...args) => {
    if (!fromShell(event)) throw new Error('Blocked: not the HubDesk shell.');
    return fn(event, ...args);
  });
  const on = (channel, fn) => ipcMain.on(channel, (event, ...args) => {
    if (!fromShell(event)) return;
    fn(event, ...args);
  });

  handle('get-state', () => stateForRenderer());

  on('shell-ready', () => {
    shellReady = true;
    if (shellWatchdog) { clearTimeout(shellWatchdog); shellWatchdog = null; }
    if (shellHardCap) { clearTimeout(shellHardCap); shellHardCap = null; }
    pushState();
    const startupId = chooseStartupAccount(settings, accounts);
    if (startupId) activateAccount(startupId);
  });

  on('modal-open', (event, open) => {
    modalOpen = Boolean(open);
    layoutActiveView();
  });

  handle('add-account', (event, input) => {
    const service = serviceById(input && input.serviceId);
    if (!service) return { ok: false, error: 'Choose a service first.' };
    let url = service.url;
    if (service.id === 'custom') {
      const checked = validateHttpsUrl(input.customUrl || '');
      if (!checked.ok) return checked;
      url = checked.url;
    }
    const label = String(input.label || '').trim() || service.name;
    const categoryId = categories.some((c) => c.id === input.categoryId)
      ? input.categoryId : null;
    const account = {
      id: crypto.randomUUID(),
      serviceId: service.id,
      label: label.slice(0, 60),
      url,
      keepAwake: Boolean(service.keepAwakeDefault),
      muted: false,
      zoom: settings.defaultZoom,
      categoryId,
      proxy: { mode: 'none', host: '', port: null, enabled: false, label: '' },
      // The first account of a service is its main account.
      primary: !accounts.some((a) => a.serviceId === service.id),
    };
    accounts.push(account);
    saveAccounts();
    activateAccount(account.id);
    return { ok: true, accountId: account.id };
  });

  on('activate-account', (event, accountId) => activateAccount(accountId));

  handle('rename-account', (event, { accountId, label }) => {
    const account = accountById(accountId);
    if (!account) return { ok: false };
    account.label = String(label || '').trim().slice(0, 60) || account.label;
    saveAccounts();
    pushState();
    return { ok: true };
  });

  on('toggle-keep-awake', (event, accountId) => {
    const account = accountById(accountId);
    if (!account) return;
    account.keepAwake = !account.keepAwake;
    saveAccounts();
    enforceAwakeCap();
    pushState();
  });

  on('toggle-muted', (event, accountId) => {
    const account = accountById(accountId);
    if (!account) return;
    account.muted = !account.muted;
    saveAccounts();
    const record = views.get(accountId);
    if (record) record.view.webContents.setAudioMuted(account.muted);
    pushState();
  });

  on('reload-account', (event, accountId) => {
    const record = views.get(accountId);
    if (record) record.view.webContents.reload();
  });

  on('reorder-accounts', (event, orderedIds) => {
    if (!Array.isArray(orderedIds)) return;
    const byId = new Map(accounts.map((a) => [a.id, a]));
    const next = orderedIds.map((id) => byId.get(id)).filter(Boolean);
    if (next.length === accounts.length) {
      accounts = next;
      saveAccounts();
      pushState();
    }
  });

  // Magic-link sign-in (Claude, Groq): the link must open inside the same
  // account session, or it lands in the system browser and signs in there.
  handle('paste-login-link', (event, { accountId, link }) => {
    const account = accountById(accountId);
    if (!account) return { ok: false, error: 'Account not found.' };
    const checked = validateHttpsUrl(link || '');
    if (!checked.ok) return checked;
    if (classifyUrl(checked.url, account.url) !== 'in-app') {
      return { ok: false, error: 'That link is not for this account\'s site. Paste the sign-in link the service emailed you.' };
    }
    activateAccount(accountId);
    const record = views.get(accountId);
    if (record) record.view.webContents.loadURL(checked.url);
    return { ok: true };
  });

  async function clearAccountSession(account) {
    const wasActive = activeAccountId === account.id;
    destroyView(account.id);
    const ses = session.fromPartition('persist:account-' + account.id);
    await ses.clearStorageData();
    await ses.clearCache();
    if (wasActive && accountById(account.id)) {
      // Show a fresh sign-in page straight away.
      activateAccount(account.id);
    }
  }

  handle('sign-out-account', async (event, accountId) => {
    const account = accountById(accountId);
    if (!account) return { ok: false };
    await clearAccountSession(account);
    pushState();
    return { ok: true };
  });

  handle('remove-account', async (event, accountId) => {
    const account = accountById(accountId);
    if (!account) return { ok: false };
    destroyView(accountId);
    const ses = session.fromPartition('persist:account-' + accountId);
    await ses.clearStorageData();
    await ses.clearCache();
    accounts = accounts.filter((a) => a.id !== accountId);
    // If the main account was removed, the next one of that service
    // becomes main so the Main pill stays truthful.
    ensurePrimaryAccounts(accounts);
    saveAccounts();
    if (activeAccountId === accountId) {
      activeAccountId = null;
      if (accounts.length > 0) activateAccount(accounts[0].id);
    }
    pushState();
    return { ok: true };
  });

  handle('sign-out-all', async () => {
    for (const account of [...accounts]) {
      destroyView(account.id);
      const ses = session.fromPartition('persist:account-' + account.id);
      await ses.clearStorageData();
      await ses.clearCache();
    }
    if (activeAccountId && accountById(activeAccountId)) activateAccount(activeAccountId);
    pushState();
    return { ok: true };
  });

  handle('update-settings', (event, patch) => {
    if (!patch || typeof patch !== 'object') return { ok: false };
    const allowed = ['theme', 'sidebarWidth', 'sidebarCollapsed', 'density', 'hibernateIdleMinutes',
      'awakeCap', 'startWithWindows', 'launchMinimized', 'startupAccount', 'closeToTray',
      'notifications', 'notificationsByService', 'defaultZoom', 'listZoom', 'downloadFolder',
      'askDownloadLocation', 'spellcheck', 'hardwareAcceleration', 'showUnreadBadge',
      'collapsedGroups'];
    const next = { ...settings };
    for (const key of allowed) {
      if (key in patch) next[key] = patch[key];
    }
    settings = sanitizeSettings(next);
    saveSettings();
    try {
      app.setLoginItemSettings({ openAtLogin: Boolean(settings.startWithWindows) });
    } catch { /* platform without login items */ }
    // Spellcheck applies to awake account sessions straight away; sleeping
    // accounts pick it up when they wake (setupSession), so toggling a
    // setting never loads every partition into memory.
    for (const id of views.keys()) {
      try {
        session.fromPartition('persist:account-' + id)
          .setSpellCheckerEnabled(Boolean(settings.spellcheck));
      } catch { /* older platform */ }
    }
    if (settings.closeToTray) ensureTray(); else destroyTray();
    applyTitleBarOverlay();
    updateTaskbarBadge();
    enforceAwakeCap();
    layoutActiveView();
    pushState();
    return { ok: true };
  });

  handle('choose-download-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose download folder',
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: settings.downloadFolder || app.getPath('downloads'),
    });
    if (result.canceled || result.filePaths.length === 0) return { ok: false };
    settings = sanitizeSettings({ ...settings, downloadFolder: result.filePaths[0] });
    saveSettings();
    pushState();
    return { ok: true, folder: settings.downloadFolder };
  });

  handle('open-download-folder', async () => {
    const folder = settings.downloadFolder && fs.existsSync(settings.downloadFolder)
      ? settings.downloadFolder : app.getPath('downloads');
    const error = await shell.openPath(folder);
    return { ok: !error, folder };
  });

  handle('open-data-folder', async () => {
    const error = await shell.openPath(app.getPath('userData'));
    return { ok: !error };
  });

  // Clears cached page files only. Sign-ins (cookies/storage) are untouched.
  handle('clear-cache', async () => {
    for (const account of accounts) {
      try {
        await session.fromPartition('persist:account-' + account.id).clearCache();
      } catch { /* session may not exist yet */ }
    }
    return { ok: true, accounts: accounts.length };
  });

  handle('apply-default-zoom', () => {
    for (const account of accounts) account.zoom = settings.defaultZoom;
    saveAccounts();
    for (const [id, record] of views.entries()) {
      const account = accountById(id);
      if (account) record.view.webContents.setZoomFactor(account.zoom);
    }
    pushState();
    return { ok: true, accounts: accounts.length };
  });

  handle('reset-settings', () => {
    const lastAccountId = settings.lastAccountId;
    settings = sanitizeSettings({ ...DEFAULT_SETTINGS, lastAccountId });
    saveSettings();
    try {
      app.setLoginItemSettings({ openAtLogin: false });
    } catch { /* platform without login items */ }
    destroyTray();
    applyTitleBarOverlay();
    updateTaskbarBadge();
    layoutActiveView();
    pushState();
    return { ok: true };
  });

  // Live sidebar drag: renderer reports width/collapsed while dragging so
  // the native service view tracks the divider; final value is saved via
  // update-settings on drag end.
  on('sidebar-resize', (event, { width, collapsed }) => {
    if (typeof width === 'number') {
      settings.sidebarWidth = Math.min(Math.max(width, 200), 420);
    }
    settings.sidebarCollapsed = Boolean(collapsed);
    layoutActiveView();
  });

  on('zoom-account', (event, { accountId, direction }) => {
    const account = accountById(accountId);
    if (!account) return;
    setAccountZoom(accountId, direction === 0 ? 1 : nextZoom(account.zoom, direction));
  });

  // --- Categories ---------------------------------------------------------
  // No automatic categories (v0.4.0). A category exists only if the user
  // made it and named it; deleting it sends its accounts back to the flat
  // list. Categories never have a logo, only the user's name.

  handle('add-category', (event, input) => {
    const name = cleanCategoryName(input && input.name);
    if (!name) return { ok: false, error: 'Give the category a name.' };
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: 'A category with that name already exists.' };
    }
    const category = { id: crypto.randomUUID(), name };
    categories.push(category);
    saveCategories();
    pushState();
    return { ok: true, category };
  });

  handle('rename-category', (event, { categoryId, name }) => {
    const category = categories.find((c) => c.id === categoryId);
    const cleaned = cleanCategoryName(name);
    if (!category || !cleaned) return { ok: false, error: 'Give the category a name.' };
    if (categories.some((c) => c.id !== categoryId
      && c.name.toLowerCase() === cleaned.toLowerCase())) {
      return { ok: false, error: 'A category with that name already exists.' };
    }
    category.name = cleaned;
    saveCategories();
    pushState();
    return { ok: true };
  });

  handle('delete-category', (event, categoryId) => {
    categories = categories.filter((c) => c.id !== categoryId);
    for (const account of accounts) {
      if (account.categoryId === categoryId) account.categoryId = null;
    }
    delete settings.collapsedGroups['cat:' + categoryId];
    saveCategories();
    saveAccounts();
    saveSettings();
    pushState();
    return { ok: true };
  });

  handle('move-account', (event, { accountId, categoryId }) => {
    const account = accountById(accountId);
    if (!account) return { ok: false };
    account.categoryId = categories.some((c) => c.id === categoryId) ? categoryId : null;
    saveAccounts();
    pushState();
    return { ok: true };
  });

  handle('set-primary-account', (event, accountId) => {
    const account = accountById(accountId);
    if (!account) return { ok: false };
    for (const other of accounts) {
      if (other.serviceId === account.serviceId) other.primary = other.id === accountId;
    }
    saveAccounts();
    pushState();
    return { ok: true };
  });

  // --- Extensions -----------------------------------------------------------
  // User adds an unpacked extension folder, like Chrome's developer mode.
  // Electron supports only a subset of Chrome APIs: chrome.proxy is NOT
  // supported, so Urban VPN / Browsec cannot route traffic here. That is
  // stated in the panel, and per-account proxy below is the working route.

  handle('add-extension', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose the unpacked extension folder (the one containing manifest.json)',
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) return { ok: false };
    const folder = result.filePaths[0];
    let manifest = null;
    try {
      const manifestPath = path.join(folder, 'manifest.json');
      if (fs.statSync(manifestPath).size > 256 * 1024) {
        return { ok: false, error: 'That manifest.json is too large to be a real extension manifest.' };
      }
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch { manifest = null; }
    const parsed = parseExtensionManifest(manifest, path.basename(folder));
    if (!parsed.ok) return parsed;
    if (extensions.some((e) => e.path === folder)) {
      return { ok: false, error: 'That extension folder is already added.' };
    }
    const record = {
      id: crypto.randomUUID(),
      name: parsed.name,
      version: parsed.version,
      path: folder,
      enabled: true,
      permissions: parsed.permissions,
      warnings: parsed.warnings,
      loadError: '',
    };
    extensions.push(record);
    saveExtensions();
    for (const account of accounts) {
      loadExtensionsIntoSession(account, session.fromPartition('persist:account-' + account.id));
    }
    pushState();
    return { ok: true, extension: record };
  });

  handle('toggle-extension', async (event, { extensionId, enabled }) => {
    const record = extensions.find((e) => e.id === extensionId);
    if (!record) return { ok: false };
    record.enabled = Boolean(enabled);
    record.loadError = '';
    saveExtensions();
    if (record.enabled) {
      for (const account of accounts) {
        loadExtensionsIntoSession(account, session.fromPartition('persist:account-' + account.id));
      }
    } else {
      await unloadExtensionEverywhere(record.id);
    }
    pushState();
    return { ok: true };
  });

  handle('remove-extension', async (event, extensionId) => {
    await unloadExtensionEverywhere(extensionId);
    extensions = extensions.filter((e) => e.id !== extensionId);
    saveExtensions();
    pushState();
    return { ok: true };
  });

  // --- Per-account proxy ------------------------------------------------------

  handle('set-account-proxy', async (event, { accountId, proxy }) => {
    const account = accountById(accountId);
    if (!account) return { ok: false, error: 'Account not found.' };
    const checked = normalizeProxy(proxy);
    if (!checked.ok) return checked;
    account.proxy = checked.proxy;
    saveAccounts();
    const ses = session.fromPartition('persist:account-' + account.id);
    const applied = await applyProxy(account, ses);
    const record = views.get(accountId);
    if (record) record.view.webContents.reload();
    pushState();
    return applied.ok ? { ok: true, proxy: account.proxy } : applied;
  });

  // Test uses the account session itself (with its proxy applied) and asks
  // api.ipify.org for the exit IP, so the user sees where traffic comes out.
  handle('test-account-proxy', async (event, { accountId, proxy }) => {
    const account = accountById(accountId);
    if (!account) return { ok: false, error: 'Account not found.' };
    const checked = normalizeProxy(proxy);
    if (!checked.ok) return checked;
    const ses = session.fromPartition('persist:account-' + account.id);
    const previous = account.proxy;
    await applyProxy({ ...account, proxy: checked.proxy }, ses);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await ses.fetch('https://api.ipify.org?format=json', {
        signal: controller.signal,
        cache: 'no-store',
      });
      const data = await response.json();
      return { ok: true, ip: typeof data.ip === 'string' ? data.ip : '', proxy: checked.proxy };
    } catch (error) {
      return {
        ok: false,
        error: 'Proxy test failed. The proxy may be offline, blocked, or need a login (logins are not stored here). '
          + String(error && error.message || error).slice(0, 160),
      };
    } finally {
      clearTimeout(timer);
      // Restore the saved proxy; testing must not silently change settings.
      await applyProxy({ ...account, proxy: previous }, ses);
    }
  });

  // Export/import carries names, services and order only — never sessions.
  handle('export-accounts', async () => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export account list',
      defaultPath: 'hubdesk-accounts.json',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false };
    const data = {
      categories: categories.map((c) => c.name),
      accounts: accounts.map((a) => ({
        serviceId: a.serviceId,
        label: a.label,
        url: a.url,
        keepAwake: a.keepAwake,
        category: (categories.find((c) => c.id === a.categoryId) || {}).name || null,
        primary: Boolean(a.primary),
        proxy: a.proxy && a.proxy.mode !== 'none' ? a.proxy : undefined,
      })),
    };
    fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2), 'utf8');
    return { ok: true };
  });

  handle('import-accounts', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Import account list',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (result.canceled || result.filePaths.length === 0) return { ok: false };
    let data;
    try {
      if (fs.statSync(result.filePaths[0]).size > 1024 * 1024) {
        return { ok: false, error: 'That file is too large to be an account list.' };
      }
      data = JSON.parse(fs.readFileSync(result.filePaths[0], 'utf8'));
    } catch {
      return { ok: false, error: 'That file could not be read.' };
    }
    // Old exports were a bare account array; new ones also carry categories.
    const entries = Array.isArray(data) ? data : data.accounts;
    if (!Array.isArray(entries)) return { ok: false, error: 'That file is not an account list.' };
    if (!Array.isArray(data) && Array.isArray(data.categories)) {
      for (const rawName of data.categories) {
        const name = cleanCategoryName(rawName);
        if (name && !categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
          categories.push({ id: crypto.randomUUID(), name });
        }
      }
      saveCategories();
    }
    let added = 0;
    for (const entry of entries.slice(0, 200)) {
      if (!entry || typeof entry.label !== 'string') continue;
      const checked = validateHttpsUrl(entry.url || '');
      if (!checked.ok) continue;
      accounts.push({
        id: crypto.randomUUID(),
        serviceId: serviceById(entry.serviceId) ? entry.serviceId : 'custom',
        label: entry.label.slice(0, 60),
        url: checked.url,
        keepAwake: Boolean(entry.keepAwake),
        muted: false,
        zoom: settings.defaultZoom,
        proxy: normalizeProxy(entry.proxy).ok ? normalizeProxy(entry.proxy).proxy : { mode: 'none', host: '', port: null, enabled: false, label: '' },
        categoryId: (categories.find((c) => entry.category
          && c.name.toLowerCase() === String(entry.category).toLowerCase()) || {}).id || null,
        primary: Boolean(entry.primary),
      });
      added += 1;
    }
    ensurePrimaryAccounts(accounts);
    saveAccounts();
    pushState();
    return { ok: true, added };
  });
}

app.on('child-process-gone', (_event, details) => {
  // GPU process death before the shell paints is the blank-window failure.
  if (details && details.type === 'GPU') {
    logError('GPU process gone: ' + details.reason);
    if (!shellReady && process.platform === 'linux' && !SAFE_MODE) {
      relaunchSafeMode('GPU process gone');
    }
  }
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // No <webview> anywhere, ever; popups may not spawn further windows to
  // non-web addresses.
  app.on('web-contents-created', (event, contents) => {
    contents.on('will-attach-webview', (attachEvent) => attachEvent.preventDefault());
    if (contents.getType() === 'window') {
      contents.on('will-navigate', (navEvent, url) => {
        if (!/^https:/i.test(url) && !url.startsWith('file:')) navEvent.preventDefault();
      });
    }
  });
  nativeTheme.on('updated', applyTitleBarOverlay);
  loadState();
  registerIpc();
  if (settings.closeToTray) ensureTray();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else showMainWindow();
  });
});

app.on('before-quit', () => { isQuitting = true; flushSaves(); });

app.on('window-all-closed', () => {
  if (settings.closeToTray && tray && !isQuitting) return; // living in the tray
  if (process.platform !== 'darwin') app.quit();
});
