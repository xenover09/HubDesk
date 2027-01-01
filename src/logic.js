'use strict';

// Pure logic shared by the main process and the tests.
// No Electron imports here, so this file can be unit-tested with plain Node.

const SERVICES = [
  { id: 'whatsapp', name: 'WhatsApp', url: 'https://web.whatsapp.com/', keepAwakeDefault: true, note: 'Linked device. Your phone must open WhatsApp at least once every 14 days.' },
  { id: 'instagram', name: 'Instagram', url: 'https://www.instagram.com/', note: 'A new account here looks like a new device. A verification check is possible.' },
  { id: 'facebook', name: 'Facebook', url: 'https://www.facebook.com/', note: 'A new account here looks like a new device. A verification check is possible.' },
  { id: 'messenger', name: 'Messenger', url: 'https://www.messenger.com/' },
  { id: 'discord', name: 'Discord', url: 'https://discord.com/app', note: 'Discord on the web. Voice channels need microphone permission; HubDesk asks once and remembers your answer for this account.' },
  { id: 'x', name: 'X', url: 'https://x.com/', note: 'A verification check is possible on first sign-in.' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/', note: 'Email sign-in link works best. Use "Paste login link" on the account menu.' },
  { id: 'muse', name: 'Muse', url: 'https://muse.ai/', note: 'Opens muse.ai. Sign-in is handled by Meta, so the first page asks for your Meta, Facebook or Instagram account. That is the normal Muse sign-in.' },
  { id: 'groq', name: 'Groq', url: 'https://console.groq.com/', note: 'Email sign-in link works best. Use "Paste login link" on the account menu.' },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/', note: 'Email sign-in is preferred over Google sign-in here.' },
  { id: 'telegram', name: 'Telegram', url: 'https://web.telegram.org/a/' },
  { id: 'linkedin', name: 'LinkedIn', url: 'https://www.linkedin.com/feed/', note: 'A verification check is possible on first sign-in.' },
  { id: 'github', name: 'GitHub', url: 'https://github.com/', note: 'Sign in on GitHub\u2019s own page. Two-factor codes work here; passkeys may not, so keep your authenticator or recovery codes ready.' },
  { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/' },
  { id: 'gmail', name: 'Gmail', url: 'https://mail.google.com/', note: 'Google often blocks sign-in inside apps like this. It may not work.' },
  { id: 'custom', name: 'Custom website', url: '', note: 'Any https website. Unlimited, free.' },
];

function serviceById(id) {
  return SERVICES.find((s) => s.id === id) || null;
}

// Only https URLs are accepted for accounts and pasted login links.
function validateHttpsUrl(raw) {
  if (typeof raw !== 'string') return { ok: false, error: 'Enter a website address.' };
  let text = raw.trim();
  if (!text) return { ok: false, error: 'Enter a website address.' };
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(text)) text = 'https://' + text;
  let parsed;
  try {
    parsed = new URL(text);
  } catch {
    return { ok: false, error: 'That address does not look valid.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only https websites are allowed.' };
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return { ok: false, error: 'Enter a full website address, for example example.com.' };
  }
  // Never accept a password baked into the address itself
  // (https://user:pass@site) — it would be saved in plain text.
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Remove the username/password from the address. Sign in on the site itself.' };
  }
  if (isPrivateHost(parsed.hostname)) {
    return { ok: false, error: 'Local and private network addresses are not allowed.' };
  }
  return { ok: true, url: parsed.toString() };
}

// Localhost, .local names and private/loopback IP literals. Account pages
// are public https sites; pointing one at the home network is never needed
// and would turn the app into a probe of the user's own LAN.
function isPrivateHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) return true;
  const parts = host.split('.');
  if (parts.length === 4 && parts.every((p) => /^\d{1,3}$/.test(p))) {
    const [a, b] = parts.map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

// May this page use a sensitive permission (camera, microphone,
// notifications) inside this account? Only the account's own site and the
// known sign-in hosts — a page the account merely navigated to may not.
function originAllowedForAccount(requestingUrl, accountUrl) {
  let parsed;
  try {
    parsed = new URL(requestingUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (AUTH_HOSTS.includes(parsed.hostname.toLowerCase())) return true;
  let accountHost = '';
  try {
    accountHost = new URL(accountUrl).hostname;
  } catch {
    return false;
  }
  return Boolean(accountHost)
    && registrableHost(parsed.hostname) === registrableHost(accountHost);
}

// Unread count from a page title such as "(3) WhatsApp" or "[12] Inbox".
// Returns null when the title carries no count.
function parseUnreadFromTitle(title) {
  if (typeof title !== 'string') return null;
  const match = title.match(/^\s*[\(\[](\d{1,4})[\)\]]/);
  if (!match) return null;
  const count = Number.parseInt(match[1], 10);
  return Number.isFinite(count) ? count : null;
}

const AUTH_HOSTS = [
  'accounts.google.com',
  'login.microsoftonline.com',
  'appleid.apple.com',
  'github.com',
  'www.facebook.com',
  'www.instagram.com',
  'auth.openai.com',
  'claude.ai',
  'console.groq.com',
  'muse.ai',
  'www.meta.ai',
  'auth.meta.com',
  'accountscenter.facebook.com',
];

function registrableHost(hostname) {
  const parts = String(hostname || '').toLowerCase().split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  return parts.slice(-2).join('.');
}

// Decide where a link or popup goes.
// 'in-app'  -> same account session (same site or a known sign-in host)
// 'external'-> the system browser
// 'block'   -> not allowed at all
function classifyUrl(rawUrl, accountUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return 'block';
  }
  if (parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') return 'external';
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return 'block';
  let accountHost = '';
  try {
    accountHost = new URL(accountUrl).hostname;
  } catch {
    accountHost = '';
  }
  if (accountHost && registrableHost(parsed.hostname) === registrableHost(accountHost)) {
    return 'in-app';
  }
  if (AUTH_HOSTS.includes(parsed.hostname.toLowerCase())) return 'in-app';
  return 'external';
}

// Which awake accounts should be put to sleep to respect the awake cap.
// awake: [{ id, keepAwake, lastUsedAt }] — activeId is never put to sleep.
// Non-kept accounts go first, then the least recently used kept ones.
function pickAccountsToHibernate(awake, activeId, cap) {
  const limit = Math.max(1, Number(cap) || 1);
  if (awake.length <= limit) return [];
  const candidates = awake
    .filter((a) => a.id !== activeId)
    .sort((a, b) => {
      if (Boolean(a.keepAwake) !== Boolean(b.keepAwake)) return a.keepAwake ? 1 : -1;
      return (a.lastUsedAt || 0) - (b.lastUsedAt || 0);
    });
  const excess = awake.length - limit;
  return candidates.slice(0, excess).map((a) => a.id);
}

// Strip Electron/app tokens so services see a plain Chromium user agent.
function cleanUserAgent(ua, appName) {
  let result = String(ua || '');
  result = result.replace(/\sElectron\/[\d.]+/i, '');
  if (appName) {
    const escaped = appName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp('\\s' + escaped + '/[\\d.]+', 'i'), '');
  }
  return result.trim();
}

// Per-account page zoom, like a browser tab: 50% to 200%, in 10% steps.
const ZOOM_STEPS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];

function clampZoom(value) {
  const zoom = Number(value);
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(2, Math.max(0.5, Math.round(zoom * 100) / 100));
}

function nextZoom(current, direction) {
  const zoom = clampZoom(current);
  if (direction > 0) {
    return ZOOM_STEPS.find((step) => step > zoom + 0.001) || 2;
  }
  if (direction < 0) {
    return [...ZOOM_STEPS].reverse().find((step) => step < zoom - 0.001) || 0.5;
  }
  return 1;
}

// --- Categories --------------------------------------------------------------
// v0.4.0 (owner order): NO automatic categories. Accounts sit in one flat
// list, in the user's saved order, until the user makes a category of their
// own and moves accounts into it. A category is only a name the user typed;
// it never gets a logo/icon. An account's categoryId is null for the flat
// list, or a user-made category id.
//
// Sections returned: the user's categories first (creation order, shown even
// when empty so they can be managed), then one flat section (name: null, no
// header in the UI) holding every uncategorised account.
function groupAccounts(accounts, categories) {
  const list = Array.isArray(accounts) ? accounts : [];
  const custom = Array.isArray(categories) ? categories : [];
  const customIds = new Set(custom.map((c) => c.id));
  const sections = [];
  for (const category of custom) {
    sections.push({
      key: 'cat:' + category.id,
      kind: 'custom',
      categoryId: category.id,
      name: category.name,
      accounts: list.filter((a) => a.categoryId === category.id),
    });
  }
  const flat = list.filter((a) => !a.categoryId || !customIds.has(a.categoryId));
  if (flat.length > 0 || sections.length === 0) {
    sections.push({
      key: 'flat',
      kind: 'flat',
      categoryId: null,
      name: null,
      accounts: flat,
    });
  }
  return sections;
}

// The Main tag (primary) is the user's own mark (Salaar, 1 Jan 2027):
// it is never added by the app. A service may have no main account at
// all, and that is the default. At most one account per service carries
// the tag; if saved/imported data somehow has more, the first one the
// user marked keeps it and the rest are cleared. Nothing is ever
// promoted on its own — not the first account added, and not the next
// one when a marked account is removed.
function ensurePrimaryAccounts(accounts) {
  let changed = false;
  const seenServices = new Set();
  for (const account of accounts) {
    if (!account.primary) continue;
    if (seenServices.has(account.serviceId)) {
      account.primary = false;
      changed = true;
    } else {
      seenServices.add(account.serviceId);
    }
  }
  return changed;
}

// --- Settings (v0.3.1) -------------------------------------------------------
// One defaults object and one sanitiser, shared by the main process and the
// tests, so a bad or old settings file can never break startup.

const DEFAULT_SETTINGS = {
  theme: 'system', // system | light | dark
  colorTheme: 'neutral', // neutral | blue | green | violet | amber
  vpn: { enabled: false, country: 'all', mode: 'socks5', host: '', port: null, exitIp: '' },
  sidebarWidth: 300,
  sidebarCollapsed: false,
  density: 'comfortable', // comfortable | compact
  hibernateIdleMinutes: 30, // 0 = never
  awakeCap: 6, // v0.6.0 fast open: recently used accounts stay loaded, switching is instant
  fastOpenV060: true, // one-time migration marker for the v0.6.0 speed defaults
  mainTagManualV061: false, // set once the old automatic Main tags are cleared
  startWithWindows: false,
  launchMinimized: false,
  openLastAccount: true, // legacy, migrated into startupAccount
  startupAccount: 'last', // 'last' | 'none' | an account id
  closeToTray: false, // closing the window keeps the app in the tray
  notifications: true,
  notificationsByService: {}, // serviceId -> false turns that service off
  defaultZoom: 1, // zoom for newly added accounts
  listZoom: 1, // zoom of the account list only, not the service page
  downloadFolder: '', // '' = the system Downloads folder
  askDownloadLocation: false,
  spellcheck: true,
  hardwareAcceleration: true, // read before startup; change needs a restart
  showUnreadBadge: true,
  collapsedGroups: {},
  lastAccountId: null,
};

function sanitizeSettings(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const settings = { ...DEFAULT_SETTINGS, ...input };
  if (!['system', 'light', 'dark'].includes(settings.theme)) settings.theme = 'system';
  if (!['neutral', 'blue', 'green', 'violet', 'amber'].includes(settings.colorTheme)) {
    settings.colorTheme = 'neutral';
  }
  if (!['comfortable', 'compact'].includes(settings.density)) settings.density = 'comfortable';
  settings.sidebarWidth = Math.min(Math.max(Number(settings.sidebarWidth) || 300, 200), 420);
  settings.sidebarCollapsed = Boolean(settings.sidebarCollapsed);
  settings.hibernateIdleMinutes = [0, 5, 15, 30].includes(Number(settings.hibernateIdleMinutes))
    ? Number(settings.hibernateIdleMinutes) : 30;
  settings.awakeCap = Math.min(Math.max(Number(settings.awakeCap) || 6, 1), 8);
  // v0.6.0 fast-open migration, once: older settings kept only 2 accounts
  // awake and slept the rest after 5 minutes, so switching back reloaded
  // the whole site. Raise those two defaults; a later user choice sticks
  // because the marker is saved with the settings.
  if (!input.fastOpenV060) {
    if (settings.awakeCap < 6) settings.awakeCap = 6;
    if (settings.hibernateIdleMinutes === 5) settings.hibernateIdleMinutes = 30;
  }
  settings.fastOpenV060 = true;
  settings.mainTagManualV061 = Boolean(input.mainTagManualV061);
  settings.startWithWindows = Boolean(settings.startWithWindows);
  settings.launchMinimized = Boolean(settings.launchMinimized);
  // Migration: before v0.3.1 there was only "open last account" on/off.
  if (!('startupAccount' in input)) {
    settings.startupAccount = input.openLastAccount === false ? 'none' : 'last';
  }
  if (typeof settings.startupAccount !== 'string' || !settings.startupAccount) {
    settings.startupAccount = 'last';
  }
  settings.openLastAccount = settings.startupAccount === 'last';
  settings.closeToTray = Boolean(settings.closeToTray);
  settings.notifications = settings.notifications !== false;
  const byService = {};
  if (input.notificationsByService && typeof input.notificationsByService === 'object') {
    for (const service of SERVICES) {
      if (service.id in input.notificationsByService) {
        byService[service.id] = Boolean(input.notificationsByService[service.id]);
      }
    }
  }
  settings.notificationsByService = byService;
  settings.defaultZoom = clampZoom(settings.defaultZoom);
  settings.listZoom = Math.min(1.4, Math.max(0.8,
    Math.round((Number(settings.listZoom) || 1) * 100) / 100));
  settings.downloadFolder = typeof settings.downloadFolder === 'string'
    ? settings.downloadFolder.slice(0, 500) : '';
  settings.askDownloadLocation = Boolean(settings.askDownloadLocation);
  settings.spellcheck = settings.spellcheck !== false;
  settings.hardwareAcceleration = settings.hardwareAcceleration !== false;
  settings.showUnreadBadge = settings.showUnreadBadge !== false;
  const vpn = input.vpn && typeof input.vpn === 'object' ? input.vpn : {};
  settings.vpn = {
    enabled: Boolean(vpn.enabled && vpn.host && vpn.port),
    mode: vpn.mode === 'http' ? 'http' : 'socks5',
    country: typeof vpn.country === 'string' && /^[a-z]{2}$|^all$/.test(vpn.country)
      ? vpn.country : 'all',
    host: typeof vpn.host === 'string' ? vpn.host.slice(0, 120) : '',
    port: Number.isInteger(Number(vpn.port)) && Number(vpn.port) > 0
      ? Number(vpn.port) : null,
    exitIp: typeof vpn.exitIp === 'string' ? vpn.exitIp.slice(0, 60) : '',
  };
  delete settings.groupAccounts; // v0.4.0: no automatic grouping any more
  if (!settings.collapsedGroups || typeof settings.collapsedGroups !== 'object'
    || Array.isArray(settings.collapsedGroups)) {
    settings.collapsedGroups = {};
  }
  for (const key of Object.keys(settings.collapsedGroups)) {
    if (!key.startsWith('cat:')) delete settings.collapsedGroups[key];
  }
  if (typeof settings.lastAccountId !== 'string') settings.lastAccountId = null;
  return settings;
}

// Global switch, per-service switch and the account's own mute all apply.
function notificationsAllowed(settings, account) {
  if (!settings || settings.notifications === false) return false;
  if (!account || account.muted) return false;
  const byService = settings.notificationsByService || {};
  return byService[account.serviceId] !== false;
}

// Which account opens on start: last used, none, or one chosen account.
// A chosen account that was removed falls back to the last used one.
function chooseStartupAccount(settings, accounts) {
  const list = Array.isArray(accounts) ? accounts : [];
  if (list.length === 0) return null;
  const choice = settings && settings.startupAccount;
  if (choice === 'none') return null;
  if (choice && choice !== 'last') {
    const chosen = list.find((a) => a.id === choice);
    if (chosen) return chosen.id;
  }
  const last = list.find((a) => a.id === (settings && settings.lastAccountId));
  return last ? last.id : list[0].id;
}

// A download must never silently overwrite a file that is already there:
// "report.pdf" becomes "report (1).pdf", then "report (2).pdf", and so on.
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

function uniqueDownloadName(filename, existingNames) {
  const existing = new Set(existingNames || []);
  // A site chooses this name, so it is untrusted: strip any path, control
  // characters and Windows-illegal characters, trailing dots/spaces, and
  // reserved device names, before it ever touches the disk.
  let base = String(filename || 'download').split(/[\\/]/).pop()
    .replace(/[<>:"|?*\u0000-\u001f]/g, '_')
    .replace(/[. ]+$/, '')
    .trim()
    .slice(0, 180) || 'download';
  if (WINDOWS_RESERVED.test(base)) base = '_' + base;
  if (!existing.has(base)) return base;
  const dot = base.lastIndexOf('.');
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ext = dot > 0 ? base.slice(dot) : '';
  for (let n = 1; n < 1000; n += 1) {
    const candidate = stem + ' (' + n + ')' + ext;
    if (!existing.has(candidate)) return candidate;
  }
  return stem + ' (' + Date.now() + ')' + ext;
}

function cleanCategoryName(raw) {
  const name = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  return name || null;
}

// --- Per-account proxy (v0.4.0) ----------------------------------------------
// The honest VPN route inside an Electron app: chrome.proxy (what Urban VPN
// and Browsec use) is not supported by Electron, so those extensions cannot
// route traffic here. A proxy set on the account's own session does the same
// job for real, per account. No username/password is stored, so proxies that
// need a login are not supported.
const PROXY_MODES = ['none', 'http', 'https', 'socks5', 'socks4'];

function normalizeProxy(raw) {
  if (!raw || typeof raw !== 'object' || !raw.mode || raw.mode === 'none') {
    return { ok: true, proxy: { mode: 'none', host: '', port: null, enabled: false, label: '' } };
  }
  const mode = String(raw.mode).toLowerCase();
  if (!PROXY_MODES.includes(mode)) return { ok: false, error: 'Choose a proxy type.' };
  const host = String(raw.host || '').trim().toLowerCase();
  if (!host || /\s/.test(host) || host.includes('/') || host.includes('@') || host.includes(':')) {
    return { ok: false, error: 'Enter the proxy host only, for example proxy.example.com or 203.0.113.10. No http:// and no port here.' };
  }
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
    && host.split('.').every((part) => Number(part) <= 255);
  const isHost = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host);
  if (!isIp && !isHost) return { ok: false, error: 'That proxy host does not look valid.' };
  const port = Number(raw.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, error: 'Enter a proxy port between 1 and 65535.' };
  }
  const label = String(raw.label || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  // enabled defaults to true so proxies saved before v0.4.1 stay on. Turning
  // the Proxy off keeps host/port/label saved for a one-click turn back on.
  return { ok: true, proxy: { mode, host, port, enabled: raw.enabled !== false, label } };
}

function proxyRulesFor(proxy) {
  const checked = normalizeProxy(proxy);
  if (!checked.ok || checked.proxy.mode === 'none' || !checked.proxy.enabled) return null;
  const { mode, host, port } = checked.proxy;
  if (mode === 'socks5' || mode === 'socks4') return mode + '://' + host + ':' + port;
  return 'http=' + host + ':' + port + ';https=' + host + ':' + port;
}

function proxyLabel(proxy) {
  const checked = normalizeProxy(proxy);
  if (!checked.ok || checked.proxy.mode === 'none') return 'No proxy';
  const { mode, host, port, enabled, label } = checked.proxy;
  const where = label ? label + ' \u00b7 ' : '';
  return where + mode.toUpperCase() + ' ' + host + ':' + port + (enabled ? '' : ' (off)');
}

// --- Extensions (v0.4.0) -------------------------------------------------------
// Electron loads unpacked extensions per session and supports only a subset
// of the Chrome APIs. Permissions outside that subset are flagged so the UI
// can warn honestly instead of promising a VPN extension will work.
const UNSUPPORTED_EXTENSION_PERMISSIONS = {
  proxy: 'Needs chrome.proxy, which Electron does not support. VPN/proxy extensions such as Urban VPN and Browsec cannot route traffic in this app.',
  privacy: 'Needs chrome.privacy, which Electron does not support.',
  browsingData: 'Needs chrome.browsingData, which Electron does not support.',
  declarativeNetRequest: 'Needs chrome.declarativeNetRequest, which Electron support is limited for; rules may not apply.',
  offscreen: 'Needs chrome.offscreen, which Electron does not support.',
  webNavigation: 'Needs chrome.webNavigation, which Electron support is limited for.',
  identity: 'Needs chrome.identity, which Electron does not support.',
  debugger: 'Needs chrome.debugger, which Electron does not support.',
  nativeMessaging: 'Needs native messaging, which Electron does not support.',
};

function parseExtensionManifest(manifest, folderName) {
  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, error: 'No manifest.json found in that folder. Choose the unpacked extension folder itself.' };
  }
  if (![2, 3].includes(manifest.manifest_version)) {
    return { ok: false, error: 'That manifest.json is not a Chrome extension manifest.' };
  }
  const rawName = typeof manifest.name === 'string' ? manifest.name.trim() : '';
  const name = (!rawName || rawName.startsWith('__MSG_'))
    ? (String(folderName || '').trim() || 'Extension')
    : rawName.slice(0, 80);
  const permissions = [
    ...(Array.isArray(manifest.permissions) ? manifest.permissions : []),
    ...(Array.isArray(manifest.optional_permissions) ? manifest.optional_permissions : []),
  ].filter((perm) => typeof perm === 'string');
  const warnings = [];
  for (const perm of permissions) {
    if (UNSUPPORTED_EXTENSION_PERMISSIONS[perm]) {
      warnings.push({ permission: perm, message: UNSUPPORTED_EXTENSION_PERMISSIONS[perm] });
    }
  }
  return {
    ok: true,
    name,
    version: typeof manifest.version === 'string' ? manifest.version.slice(0, 30) : '',
    manifestVersion: manifest.manifest_version,
    permissions,
    warnings,
  };
}


// Linux graphics guard (v0.5.1). Electron 43+ defaults to a Vulkan
// graphics backend that is incompatible with Chromium's Wayland (Ozone)
// backend: the window frame appears but the content stays blank white.
// The shell never paints, so no error inside the page can be shown.
// Let Ozone pick the platform for the session and keep Vulkan off on
// Linux so the GL pipeline is used instead. The sandbox stays enabled.
function linuxGraphicsSwitches(platform, argv) {
  if (platform !== 'linux') return [];
  const args = Array.isArray(argv) ? argv : [];
  const safeMode = args.includes('--hubdesk-safe-mode');
  const userPickedPlatform = args.some((a) => String(a).startsWith('--ozone-platform'));
  const switches = [];
  if (!safeMode && !userPickedPlatform) switches.push(['ozone-platform-hint', 'auto']);
  if (safeMode && !userPickedPlatform) switches.push(['ozone-platform', 'x11']);
  switches.push(['disable-features', 'Vulkan']);
  switches.push(['disable-dev-shm-usage', null]);
  if (safeMode) switches.push(['disable-gpu', null]);
  return switches;
}

// What to do when the shell page has not reported ready in time.
// On Linux, one automatic retry in safe graphics mode (XWayland, no GPU)
// fixes the blank-window class of failure without the user doing
// anything. If that also fails, a native error box is shown instead of
// a silent white screen. Never relaunch twice.
function shellLoadAction({ platform, safeMode, shellReady }) {
  if (shellReady) return 'wait';
  if (platform === 'linux' && !safeMode) return 'relaunch-safe';
  return 'error-box';
}

// Startup timing (v0.5.2). A slow disk or a FUSE-mounted AppImage can take
// far longer than 10 seconds just to read the Electron binary; that is not
// a graphics failure and must not trigger the safe-mode relaunch. So the
// blank-shell watchdog only starts once the shell page has actually loaded
// (did-finish-load): from then on, 20 seconds without the shell reporting
// ready really does mean it is not painting. A generous hard cap covers the
// page never finishing loading at all, so the user still never waits on a
// silent blank window forever.
const SHELL_READY_TIMEOUT_MS = 20000;
const SHELL_LOAD_HARD_CAP_MS = 180000;

// Where a safe-mode relaunch must point. Inside an AppImage, process.execPath
// is inside the temporary /tmp/.mount_* FUSE mount, which is unmounted as
// soon as this process exits, so relaunching from there silently launches
// nothing. The AppImage runtime sets APPIMAGE to the real .AppImage file.
function relaunchExecPath(env, execPath) {
  const appImage = env && typeof env.APPIMAGE === 'string' ? env.APPIMAGE.trim() : '';
  return appImage || execPath;
}

// --- Site permissions per account (v0.6.0) -----------------------------------
// Microphone, camera and notifications are decided per account, like a
// browser profile: 'ask' prompts once and remembers the answer, 'allow'
// and 'block' are the saved answers (also changeable in Settings). Before
// v0.6.0 only WhatsApp/Messenger/Telegram could ever use mic/camera, which
// silently broke voice input on Muse and every other service.
const PERMISSION_KEYS = ['microphone', 'camera', 'notifications'];
const PERMISSION_VALUES = ['ask', 'allow', 'block'];

function normalizePermissions(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const key of PERMISSION_KEYS) {
    out[key] = PERMISSION_VALUES.includes(input[key]) ? input[key] : 'ask';
  }
  return out;
}

// Which of our permission keys an Electron permission request is about.
// A 'media' request can ask for microphone, camera, or both.
function permissionKeysFor(permission, mediaTypes) {
  if (permission === 'notifications') return ['notifications'];
  if (permission === 'microphone') return ['microphone'];
  if (permission === 'camera') return ['camera'];
  if (permission === 'media') {
    const types = Array.isArray(mediaTypes) ? mediaTypes : [];
    const keys = [];
    if (types.includes('audio')) keys.push('microphone');
    if (types.includes('video')) keys.push('camera');
    return keys.length ? keys : ['microphone', 'camera'];
  }
  return [];
}

// Saved answer for a request: 'allow' only if every asked key is allowed,
// 'block' if any is blocked, otherwise 'ask'.
function permissionDecision(permissions, keys) {
  const saved = normalizePermissions(permissions);
  if (!keys.length) return 'block';
  if (keys.some((k) => saved[k] === 'block')) return 'block';
  if (keys.every((k) => saved[k] === 'allow')) return 'allow';
  return 'ask';
}

// --- MTProto proxy (v0.6.0) ----------------------------------------------------
// MTProto is Telegram's own protocol. It is not a web proxy: an Electron
// session cannot route web pages through it, and pretending otherwise would
// be a lie. What HubDesk can do honestly: save the server/port/secret per
// account (secret masked in the UI, never exported), test that the server
// answers on that port, and hand the user the t.me/proxy link that Telegram
// itself understands. The web proxy above is the one that routes pages.
function normalizeMtproto(raw) {
  const empty = { server: '', port: null, secret: '', enabled: false };
  if (!raw || typeof raw !== 'object') return { ok: true, mtproto: empty };
  const server = String(raw.server || '').trim().toLowerCase();
  const secret = String(raw.secret || '').trim();
  if (!server && !secret && !raw.port) return { ok: true, mtproto: empty };
  if (!server || /\s/.test(server) || server.includes('/') || server.includes('@') || server.includes(':')) {
    return { ok: false, error: 'Enter the MTProto server only, for example proxy.example.com or 203.0.113.10. No port here.' };
  }
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(server)
    && server.split('.').every((part) => Number(part) <= 255);
  const isHost = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(server);
  if (!isIp && !isHost) return { ok: false, error: 'That MTProto server does not look valid.' };
  const port = Number(raw.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, error: 'Enter an MTProto port between 1 and 65535.' };
  }
  if (!/^[A-Za-z0-9_-]{16,256}$/.test(secret)) {
    return { ok: false, error: 'Enter the MTProto secret exactly as given (letters, numbers, - and _ only).' };
  }
  return { ok: true, mtproto: { server, port, secret, enabled: raw.enabled !== false } };
}

function mtprotoLink(mtproto) {
  const checked = normalizeMtproto(mtproto);
  if (!checked.ok || !checked.mtproto.server) return null;
  const { server, port, secret } = checked.mtproto;
  return 'https://t.me/proxy?server=' + encodeURIComponent(server)
    + '&port=' + port + '&secret=' + encodeURIComponent(secret);
}

// Full-size layout (v0.6.0): the account page takes the whole window and
// the shell chrome hides; normal layout keeps sidebar + top/status bars.
function viewBounds({ width, height, sidebarWidth, sidebarCollapsed, fullSize }) {
  if (fullSize) return { x: 0, y: 0, width: Math.max(0, width), height: Math.max(0, height) };
  const sidebar = (sidebarCollapsed ? 68 : Math.min(Math.max(sidebarWidth || 300, 200), 420)) + 5;
  const topBar = 56;
  const statusBar = 40;
  return {
    x: sidebar,
    y: topBar,
    width: Math.max(0, width - sidebar),
    height: Math.max(0, height - topBar - statusBar),
  };
}

// Permission card (v0.6.0): a styled card floating at the bottom-right of
// the open account page, never over the sidebar and never off-screen. The
// bounds include 12px of transparent room on every side for the card's
// shadow, so the visible card sits 20px from the page edges. On a small
// window the card shrinks to fit inside the page area.
function permissionCardBounds(options) {
  const page = viewBounds(options);
  const margin = 8;
  const width = Math.max(0, Math.min(384, page.width - margin * 2));
  const height = Math.max(0, Math.min(212, page.height - margin * 2));
  return {
    x: Math.max(page.x, page.x + page.width - width - margin),
    y: Math.max(page.y, page.y + page.height - height - margin),
    width,
    height,
  };
}


// --- Updates (v0.6.1) ----------------------------------------------------------
// Notify + link only: compare this version with the latest GitHub release
// and hand the user the download. No auto-download, no auto-install.
function parseVersion(raw) {
  const match = String(raw || '').trim().match(/^v?(\d+)\.(\d+)\.(\d+)$/);
  return match ? match.slice(1).map(Number) : null;
}

function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left || !right) return null;
  for (let i = 0; i < 3; i += 1) {
    if (left[i] !== right[i]) return left[i] < right[i] ? -1 : 1;
  }
  return 0;
}

// Turn a GitHub "latest release" answer into what the UI needs. The
// download button goes straight to the Windows installer when the release
// has one, otherwise to the release page.
function updateFromRelease(currentVersion, release) {
  const current = parseVersion(currentVersion) ? String(currentVersion).replace(/^v/, '') : null;
  if (!current || !release || typeof release !== 'object') return null;
  const latestParts = parseVersion(release.tag_name);
  if (!latestParts) return null;
  const latest = latestParts.join('.');
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const installer = assets.find((a) => a && typeof a.name === 'string'
    && /^HubDesk-Setup-.*\.exe$/i.test(a.name)
    && typeof a.browser_download_url === 'string');
  const releaseUrl = typeof release.html_url === 'string' ? release.html_url : '';
  return {
    current,
    latest,
    updateAvailable: compareVersions(current, latest) < 0,
    downloadUrl: installer ? installer.browser_download_url : releaseUrl,
    releaseUrl,
  };
}

module.exports = {
  linuxGraphicsSwitches,
  shellLoadAction,
  SHELL_READY_TIMEOUT_MS,
  SHELL_LOAD_HARD_CAP_MS,
  relaunchExecPath,
  clampZoom,
  nextZoom,
  SERVICES,
  serviceById,
  validateHttpsUrl,
  parseUnreadFromTitle,
  classifyUrl,
  isPrivateHost,
  originAllowedForAccount,
  pickAccountsToHibernate,
  cleanUserAgent,
  groupAccounts,
  ensurePrimaryAccounts,
  cleanCategoryName,
  DEFAULT_SETTINGS,
  sanitizeSettings,
  notificationsAllowed,
  chooseStartupAccount,
  uniqueDownloadName,
  PROXY_MODES,
  normalizeProxy,
  proxyRulesFor,
  proxyLabel,
  parseExtensionManifest,
  PERMISSION_KEYS,
  PERMISSION_VALUES,
  normalizePermissions,
  permissionKeysFor,
  permissionDecision,
  normalizeMtproto,
  mtprotoLink,
  viewBounds,
  permissionCardBounds,
  parseVersion,
  compareVersions,
  updateFromRelease,
};
