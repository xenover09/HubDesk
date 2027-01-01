'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SERVICES,
  validateHttpsUrl,
  parseUnreadFromTitle,
  classifyUrl,
  pickAccountsToHibernate,
  cleanUserAgent,
  clampZoom,
  nextZoom,
  groupAccounts,
  ensurePrimaryAccounts,
  cleanCategoryName,
} = require('../src/logic');

test('phase 1 service list is complete', () => {
  const ids = SERVICES.map((s) => s.id);
  for (const expected of ['whatsapp', 'instagram', 'facebook', 'x', 'claude', 'muse',
    'groq', 'chatgpt', 'telegram', 'linkedin', 'messenger', 'discord', 'github', 'youtube', 'gmail', 'custom']) {
    assert.ok(ids.includes(expected), 'missing service: ' + expected);
  }
  for (const service of SERVICES) {
    if (service.id !== 'custom') assert.match(service.url, /^https:\/\//);
  }
});

test('validateHttpsUrl accepts https and bare domains', () => {
  assert.equal(validateHttpsUrl('https://example.com/path').ok, true);
  assert.equal(validateHttpsUrl('example.com').url, 'https://example.com/');
});

test('validateHttpsUrl rejects unsafe schemes', () => {
  for (const bad of ['http://example.com', 'file:///etc/passwd', 'javascript:alert(1)', '', '   ', 'not a url']) {
    assert.equal(validateHttpsUrl(bad).ok, false, 'should reject: ' + bad);
  }
});

test('parseUnreadFromTitle reads counts', () => {
  assert.equal(parseUnreadFromTitle('(3) WhatsApp'), 3);
  assert.equal(parseUnreadFromTitle('[12] Inbox'), 12);
  assert.equal(parseUnreadFromTitle('WhatsApp'), null);
  assert.equal(parseUnreadFromTitle('(0) WhatsApp'), 0);
  assert.equal(parseUnreadFromTitle(null), null);
});

test('classifyUrl keeps same-site and sign-in hosts in-app', () => {
  assert.equal(classifyUrl('https://www.instagram.com/direct/', 'https://www.instagram.com/'), 'in-app');
  assert.equal(classifyUrl('https://accounts.google.com/signin', 'https://claude.ai/'), 'in-app');
  assert.equal(classifyUrl('https://example.com/article', 'https://www.instagram.com/'), 'external');
  assert.equal(classifyUrl('mailto:someone@example.com', 'https://www.instagram.com/'), 'external');
  assert.equal(classifyUrl('file:///etc/passwd', 'https://www.instagram.com/'), 'block');
  assert.equal(classifyUrl('javascript:alert(1)', 'https://www.instagram.com/'), 'block');
});

test('pickAccountsToHibernate respects the cap and protects the active account', () => {
  const awake = [
    { id: 'active', keepAwake: false, lastUsedAt: 100 },
    { id: 'whatsapp', keepAwake: true, lastUsedAt: 50 },
    { id: 'old', keepAwake: false, lastUsedAt: 10 },
  ];
  assert.deepEqual(pickAccountsToHibernate(awake, 'active', 2), ['old']);
  assert.deepEqual(pickAccountsToHibernate(awake, 'active', 3), []);
  assert.deepEqual(pickAccountsToHibernate(awake, 'active', 1), ['old', 'whatsapp']);
});

test('cleanUserAgent removes Electron and app tokens', () => {
  const ua = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0 Safari/537.36 HubDesk/0.1.0 Electron/45.0.0';
  const cleaned = cleanUserAgent(ua, 'HubDesk');
  assert.ok(!cleaned.includes('Electron'));
  assert.ok(!cleaned.includes('HubDesk'));
  assert.ok(cleaned.includes('Chrome/140.0'));
});

test('Muse service opens muse.ai, not meta.ai', () => {
  const muse = SERVICES.find((s) => s.id === 'muse');
  assert.equal(muse.url, 'https://muse.ai/');
  assert.equal(classifyUrl('https://auth.meta.com/login', muse.url), 'in-app');
});

test('per-account zoom steps clamp between 50% and 200%', () => {
  assert.equal(nextZoom(1, 1), 1.1);
  assert.equal(nextZoom(1, -1), 0.9);
  assert.equal(nextZoom(2, 1), 2);
  assert.equal(nextZoom(0.5, -1), 0.5);
  assert.equal(nextZoom(1.3, 0), 1);
  assert.equal(clampZoom('nonsense'), 1);
  assert.equal(clampZoom(9), 2);
});

test('groupAccounts: no automatic categories, flat list in saved order', () => {
  const accounts = [
    { id: 'wa2', serviceId: 'whatsapp', label: 'Shop', categoryId: null, primary: false },
    { id: 'mu1', serviceId: 'muse', label: 'main', categoryId: null, primary: true },
    { id: 'wa1', serviceId: 'whatsapp', label: 'Personal', categoryId: null, primary: true },
  ];
  const sections = groupAccounts(accounts, []);
  assert.equal(sections.length, 1);
  assert.equal(sections[0].kind, 'flat');
  assert.equal(sections[0].name, null);
  assert.deepEqual(sections[0].accounts.map((a) => a.id), ['wa2', 'mu1', 'wa1']);
});

test('groupAccounts: only user categories, name only, deleted falls back to flat', () => {
  const categories = [{ id: 'work', name: 'Work' }, { id: 'empty', name: 'Later' }];
  const accounts = [
    { id: 'wa1', serviceId: 'whatsapp', label: 'Personal', categoryId: null, primary: true },
    { id: 'wa2', serviceId: 'whatsapp', label: 'Shop', categoryId: 'work', primary: false },
    { id: 'x1', serviceId: 'x', label: 'Brand', categoryId: 'work', primary: true },
    { id: 'mu1', serviceId: 'muse', label: 'main', categoryId: 'deleted-cat', primary: true },
  ];
  const sections = groupAccounts(accounts, categories);
  assert.deepEqual(sections.map((g) => g.name), ['Work', 'Later', null]);
  assert.deepEqual(sections[0].accounts.map((a) => a.id), ['wa2', 'x1']);
  assert.equal(sections[1].accounts.length, 0);
  assert.deepEqual(sections[2].accounts.map((a) => a.id), ['wa1', 'mu1']);
  for (const section of sections) assert.equal(section.serviceId, undefined);
});

test('ensurePrimaryAccounts never invents a Main tag, at most one per service', () => {
  // No tag anywhere stays no tag: the app never marks an account itself.
  const untagged = [
    { id: 'a', serviceId: 'whatsapp' },
    { id: 'b', serviceId: 'whatsapp' },
    { id: 'c', serviceId: 'muse' },
  ];
  assert.equal(ensurePrimaryAccounts(untagged), false);
  assert.deepEqual(untagged.map((a) => Boolean(a.primary)), [false, false, false]);
  // A tag the user set stays; a second one on the same service is cleared.
  const accounts = [
    { id: 'a', serviceId: 'whatsapp' },
    { id: 'b', serviceId: 'whatsapp', primary: true },
    { id: 'c', serviceId: 'muse', primary: true },
    { id: 'd', serviceId: 'muse', primary: true },
  ];
  assert.equal(ensurePrimaryAccounts(accounts), true);
  assert.deepEqual(accounts.map((a) => Boolean(a.primary)), [false, true, true, false]);
  assert.equal(ensurePrimaryAccounts(accounts), false);
  assert.equal(cleanCategoryName('  Work   stuff '), 'Work stuff');
  assert.equal(cleanCategoryName('   '), null);
});

const {
  DEFAULT_SETTINGS,
  sanitizeSettings,
  notificationsAllowed,
  chooseStartupAccount,
  uniqueDownloadName,
  normalizeProxy,
  proxyRulesFor,
  proxyLabel,
  parseExtensionManifest,
} = require('../src/logic');

test('sanitizeSettings fills defaults and rejects bad values', () => {
  const s = sanitizeSettings({ theme: 'neon', awakeCap: 99, defaultZoom: 9, sidebarWidth: 10 });
  assert.equal(s.theme, 'system');
  assert.equal(s.awakeCap, 8);
  assert.equal(s.defaultZoom, 2);
  assert.equal(s.sidebarWidth, 200);
  assert.equal(s.closeToTray, false);
  assert.equal(s.spellcheck, true);
  assert.deepEqual(s.notificationsByService, {});
  assert.equal(sanitizeSettings(null).startupAccount, DEFAULT_SETTINGS.startupAccount);
});

test('sanitizeSettings migrates the old open-last-account switch', () => {
  assert.equal(sanitizeSettings({ openLastAccount: false }).startupAccount, 'none');
  assert.equal(sanitizeSettings({ openLastAccount: true }).startupAccount, 'last');
  assert.equal(sanitizeSettings({ startupAccount: 'abc' }).startupAccount, 'abc');
});

test('notificationsAllowed honours global, per-service and mute', () => {
  const account = { serviceId: 'whatsapp', muted: false };
  assert.equal(notificationsAllowed({ notifications: true, notificationsByService: {} }, account), true);
  assert.equal(notificationsAllowed({ notifications: false, notificationsByService: {} }, account), false);
  assert.equal(notificationsAllowed(
    { notifications: true, notificationsByService: { whatsapp: false } }, account), false);
  assert.equal(notificationsAllowed(
    { notifications: true, notificationsByService: { instagram: false } }, account), true);
  assert.equal(notificationsAllowed(
    { notifications: true, notificationsByService: {} }, { ...account, muted: true }), false);
  // Unknown services in the saved map are dropped, known ones kept.
  assert.deepEqual(
    sanitizeSettings({ notificationsByService: { whatsapp: false, bogus: false } }).notificationsByService,
    { whatsapp: false });
});

test('chooseStartupAccount: last, none, chosen, and removed fallback', () => {
  const accounts = [{ id: 'a' }, { id: 'b' }];
  assert.equal(chooseStartupAccount({ startupAccount: 'last', lastAccountId: 'b' }, accounts), 'b');
  assert.equal(chooseStartupAccount({ startupAccount: 'none', lastAccountId: 'b' }, accounts), null);
  assert.equal(chooseStartupAccount({ startupAccount: 'a', lastAccountId: 'b' }, accounts), 'a');
  assert.equal(chooseStartupAccount({ startupAccount: 'gone', lastAccountId: 'b' }, accounts), 'b');
  assert.equal(chooseStartupAccount({ startupAccount: 'last', lastAccountId: null }, accounts), 'a');
  assert.equal(chooseStartupAccount({ startupAccount: 'last' }, []), null);
});

test('uniqueDownloadName never overwrites an existing file', () => {
  assert.equal(uniqueDownloadName('report.pdf', []), 'report.pdf');
  assert.equal(uniqueDownloadName('report.pdf', ['report.pdf']), 'report (1).pdf');
  assert.equal(uniqueDownloadName('report.pdf', ['report.pdf', 'report (1).pdf']), 'report (2).pdf');
  assert.equal(uniqueDownloadName('archive.tar.gz', ['archive.tar.gz']), 'archive.tar (1).gz');
  assert.equal(uniqueDownloadName('notes', ['notes']), 'notes (1)');
  assert.equal(uniqueDownloadName('../../etc/passwd', []), 'passwd');
  assert.equal(uniqueDownloadName('', []), 'download');
});

test('normalizeProxy validates host and port, stores no credentials', () => {
  assert.deepEqual(normalizeProxy(null).proxy, { mode: 'none', host: '', port: null, enabled: false, label: '' });
  assert.deepEqual(normalizeProxy({ mode: 'socks5', host: 'Proxy.Example.com', port: '1080' }).proxy,
    { mode: 'socks5', host: 'proxy.example.com', port: 1080, enabled: true, label: '' });
  assert.equal(normalizeProxy({ mode: 'http', host: '203.0.113.10', port: 8080 }).ok, true);
  for (const bad of [
    { mode: 'http', host: 'http://proxy.example.com', port: 8080 },
    { mode: 'http', host: 'user:pass@proxy.example.com', port: 8080 },
    { mode: 'http', host: 'proxy.example.com:8080', port: 8080 },
    { mode: 'http', host: 'proxy.example.com', port: 0 },
    { mode: 'http', host: 'proxy.example.com', port: 70000 },
    { mode: 'vpn', host: 'proxy.example.com', port: 8080 },
  ]) assert.equal(normalizeProxy(bad).ok, false, JSON.stringify(bad));
  assert.equal(proxyRulesFor({ mode: 'http', host: 'proxy.example.com', port: 8080 }),
    'http=proxy.example.com:8080;https=proxy.example.com:8080');
  assert.equal(proxyRulesFor({ mode: 'socks5', host: 'proxy.example.com', port: 1080 }),
    'socks5://proxy.example.com:1080');
  assert.equal(proxyRulesFor(null), null);
  assert.equal(proxyLabel({ mode: 'socks5', host: 'proxy.example.com', port: 1080 }),
    'SOCKS5 proxy.example.com:1080');
});

test('Proxy on/off keeps the saved proxy, label is the user place name', () => {
  const off = normalizeProxy({
    mode: 'socks5', host: 'proxy.example.com', port: 1080,
    enabled: false, label: '  Netherlands  ',
  }).proxy;
  assert.deepEqual(off, {
    mode: 'socks5', host: 'proxy.example.com', port: 1080,
    enabled: false, label: 'Netherlands',
  });
  // Off means direct traffic, but host/port stay saved for one-click on.
  assert.equal(proxyRulesFor(off), null);
  assert.equal(proxyRulesFor({ ...off, enabled: true }), 'socks5://proxy.example.com:1080');
  assert.equal(proxyLabel(off), 'Netherlands \u00b7 SOCKS5 proxy.example.com:1080 (off)');
  // Proxies saved before v0.4.1 have no enabled flag and stay on.
  assert.equal(normalizeProxy({ mode: 'http', host: 'proxy.example.com', port: 8080 }).proxy.enabled, true);
});

test('parseExtensionManifest flags chrome.proxy VPN extensions honestly', () => {
  const browsecLike = parseExtensionManifest({
    manifest_version: 3,
    name: 'Browsec VPN - Free VPN for Chrome',
    version: '4.3.0',
    permissions: ['proxy', 'storage', 'webRequest', 'webRequestAuthProvider'],
  }, 'browsec');
  assert.equal(browsecLike.ok, true);
  assert.equal(browsecLike.warnings.length, 1);
  assert.equal(browsecLike.warnings[0].permission, 'proxy');
  assert.match(browsecLike.warnings[0].message, /Urban VPN and Browsec/);
  const simple = parseExtensionManifest({
    manifest_version: 3, name: '__MSG_appName__', version: '1.0', permissions: ['storage'],
  }, 'my-extension');
  assert.equal(simple.name, 'my-extension');
  assert.deepEqual(simple.warnings, []);
  assert.equal(parseExtensionManifest(null, 'x').ok, false);
  assert.equal(parseExtensionManifest({ manifest_version: 1 }, 'x').ok, false);
});

test('sanitizeSettings clamps account list zoom', () => {
  assert.equal(sanitizeSettings({}).listZoom, 1);
  assert.equal(sanitizeSettings({ listZoom: 1.25 }).listZoom, 1.25);
  assert.equal(sanitizeSettings({ listZoom: 9 }).listZoom, 1.4);
  assert.equal(sanitizeSettings({ listZoom: 0.1 }).listZoom, 0.8);
  assert.equal(sanitizeSettings({ listZoom: 'big' }).listZoom, 1);
});

test('sanitizeSettings drops automatic grouping and old service folds', () => {
  const s = sanitizeSettings({
    groupAccounts: true,
    collapsedGroups: { 'svc:whatsapp': true, 'cat:work': true },
  });
  assert.equal('groupAccounts' in s, false);
  assert.deepEqual(s.collapsedGroups, { 'cat:work': true });
});

const { isPrivateHost, originAllowedForAccount, uniqueDownloadName: udn2 } = require('../src/logic');

test('validateHttpsUrl rejects embedded passwords and private hosts (v0.5.0)', () => {
  assert.equal(validateHttpsUrl('https://user:pass@example.com/').ok, false);
  assert.equal(validateHttpsUrl('https://localhost/admin').ok, false);
  assert.equal(validateHttpsUrl('https://192.168.1.1/').ok, false);
  assert.equal(validateHttpsUrl('https://10.0.0.5/').ok, false);
  assert.equal(validateHttpsUrl('https://example.com/').ok, true);
  assert.equal(isPrivateHost('router.local'), true);
  assert.equal(isPrivateHost('web.whatsapp.com'), false);
});

test('originAllowedForAccount only allows own site and sign-in hosts (v0.5.0)', () => {
  assert.equal(originAllowedForAccount('https://web.whatsapp.com/', 'https://web.whatsapp.com/'), true);
  assert.equal(originAllowedForAccount('https://evil.example.com/', 'https://web.whatsapp.com/'), false);
  assert.equal(originAllowedForAccount('http://web.whatsapp.com/', 'https://web.whatsapp.com/'), false);
  assert.equal(originAllowedForAccount('https://accounts.google.com/', 'https://claude.ai/'), true);
});

test('uniqueDownloadName sanitises untrusted names (v0.5.0)', () => {
  assert.equal(udn2('../../etc/passwd', []), 'passwd');
  assert.equal(udn2('CON.txt', []), '_CON.txt');
  assert.equal(udn2('report?.pdf', []), 'report_.pdf');
  assert.equal(udn2('name...', []), 'name');
});

const { linuxGraphicsSwitches, shellLoadAction } = require('../src/logic');

test('linux graphics guard disables Vulkan and lets Ozone pick (v0.5.1)', () => {
  const switches = linuxGraphicsSwitches('linux', []);
  assert.ok(switches.some(([n, v]) => n === 'ozone-platform-hint' && v === 'auto'));
  assert.ok(switches.some(([n, v]) => n === 'disable-features' && v === 'Vulkan'));
  assert.ok(switches.some(([n]) => n === 'disable-dev-shm-usage'));
  // Sandbox is never switched off by the guard.
  assert.equal(switches.some(([n]) => n === 'no-sandbox'), false);
  // Windows/macOS rendering is untouched.
  assert.deepEqual(linuxGraphicsSwitches('win32', []), []);
  assert.deepEqual(linuxGraphicsSwitches('darwin', []), []);
});

test('linux safe mode forces XWayland and GPU off (v0.5.1)', () => {
  const switches = linuxGraphicsSwitches('linux', ['--hubdesk-safe-mode']);
  assert.ok(switches.some(([n, v]) => n === 'ozone-platform' && v === 'x11'));
  assert.ok(switches.some(([n]) => n === 'disable-gpu'));
  assert.equal(switches.some(([n]) => n === 'ozone-platform-hint'), false);
  // A platform the user picked themselves is respected.
  const userPicked = linuxGraphicsSwitches('linux', ['--ozone-platform=wayland']);
  assert.equal(userPicked.some(([n]) => n.startsWith('ozone-platform')), false);
});

test('blank shell relaunches once in safe mode, then errors visibly (v0.5.1)', () => {
  assert.equal(shellLoadAction({ platform: 'linux', safeMode: false, shellReady: false }), 'relaunch-safe');
  assert.equal(shellLoadAction({ platform: 'linux', safeMode: true, shellReady: false }), 'error-box');
  assert.equal(shellLoadAction({ platform: 'win32', safeMode: false, shellReady: false }), 'error-box');
  assert.equal(shellLoadAction({ platform: 'linux', safeMode: false, shellReady: true }), 'wait');
});

const { relaunchExecPath, SHELL_READY_TIMEOUT_MS, SHELL_LOAD_HARD_CAP_MS } = require('../src/logic');

test('safe-mode relaunch points at the AppImage file, not the FUSE mount (v0.5.2)', () => {
  // Inside an AppImage execPath is in /tmp/.mount_* which vanishes on exit.
  assert.equal(
    relaunchExecPath({ APPIMAGE: '/home/user/Downloads/HubDesk.AppImage' }, '/tmp/.mount_HubDesXXXX/hubdesk'),
    '/home/user/Downloads/HubDesk.AppImage');
  // Installed/deb/Windows builds relaunch the real executable.
  assert.equal(relaunchExecPath({}, '/usr/lib/hubdesk/hubdesk'), '/usr/lib/hubdesk/hubdesk');
  assert.equal(relaunchExecPath({ APPIMAGE: '  ' }, '/usr/lib/hubdesk/hubdesk'), '/usr/lib/hubdesk/hubdesk');
  assert.equal(relaunchExecPath(null, 'C:\\HubDesk\\HubDesk.exe'), 'C:\\HubDesk\\HubDesk.exe');
});

test('watchdog waits for page load, with a generous hard cap (v0.5.2)', () => {
  // Slow FUSE/disk reads (90s+ seen in the field) must not trip the watchdog:
  // it only starts after did-finish-load, then allows 20s to report ready.
  assert.equal(SHELL_READY_TIMEOUT_MS, 20000);
  assert.ok(SHELL_LOAD_HARD_CAP_MS >= 120000);
});

const {
  normalizePermissions,
  permissionKeysFor,
  permissionDecision,
  normalizeMtproto,
  mtprotoLink,
  viewBounds,
  permissionCardBounds,
} = require('../src/logic');

test('site permissions default to ask and keep saved answers', () => {
  assert.deepEqual(normalizePermissions(null),
    { microphone: 'ask', camera: 'ask', notifications: 'ask' });
  assert.deepEqual(normalizePermissions({ microphone: 'allow', camera: 'bogus' }),
    { microphone: 'allow', camera: 'ask', notifications: 'ask' });
});

test('permission requests map to microphone/camera/notifications keys', () => {
  assert.deepEqual(permissionKeysFor('media', ['audio']), ['microphone']);
  assert.deepEqual(permissionKeysFor('media', ['video']), ['camera']);
  assert.deepEqual(permissionKeysFor('media', ['audio', 'video']), ['microphone', 'camera']);
  assert.deepEqual(permissionKeysFor('notifications'), ['notifications']);
  assert.deepEqual(permissionKeysFor('geolocation'), []);
});

test('permission decision: block wins, allow needs every key, else ask', () => {
  const saved = { microphone: 'allow', camera: 'ask', notifications: 'block' };
  assert.equal(permissionDecision(saved, ['microphone']), 'allow');
  assert.equal(permissionDecision(saved, ['microphone', 'camera']), 'ask');
  assert.equal(permissionDecision(saved, ['microphone', 'notifications']), 'block');
  assert.equal(permissionDecision(null, ['microphone']), 'ask');
  assert.equal(permissionDecision(saved, []), 'block');
});

test('MTProto proxy validates server, port and secret', () => {
  assert.deepEqual(normalizeMtproto(null).mtproto,
    { server: '', port: null, secret: '', enabled: false });
  const good = normalizeMtproto({
    server: 'Proxy.Example.com', port: '443', secret: 'dd0123456789abcdef0123456789abcdef',
  });
  assert.equal(good.ok, true);
  assert.equal(good.mtproto.server, 'proxy.example.com');
  assert.equal(good.mtproto.enabled, true);
  for (const bad of [
    { server: 'proxy.example.com:443', port: 443, secret: 'dd0123456789abcdef0123456789abcdef' },
    { server: 'proxy.example.com', port: 0, secret: 'dd0123456789abcdef0123456789abcdef' },
    { server: 'proxy.example.com', port: 443, secret: 'short' },
    { server: 'proxy.example.com', port: 443, secret: 'has spaces in it........' },
  ]) {
    assert.equal(normalizeMtproto(bad).ok, false, JSON.stringify(bad));
  }
  assert.equal(mtprotoLink(good.mtproto),
    'https://t.me/proxy?server=proxy.example.com&port=443&secret=dd0123456789abcdef0123456789abcdef');
  assert.equal(mtprotoLink(null), null);
});

test('full-size bounds fill the window, normal bounds keep the shell', () => {
  assert.deepEqual(
    viewBounds({ width: 1440, height: 900, sidebarWidth: 300, sidebarCollapsed: false, fullSize: true }),
    { x: 0, y: 0, width: 1440, height: 900 });
  assert.deepEqual(
    viewBounds({ width: 1440, height: 900, sidebarWidth: 300, sidebarCollapsed: false, fullSize: false }),
    { x: 305, y: 56, width: 1135, height: 804 });
  assert.equal(
    viewBounds({ width: 1440, height: 900, sidebarWidth: 300, sidebarCollapsed: true, fullSize: false }).x,
    73);
});

test('permission card sits bottom-right inside the account page', () => {
  const normal = { width: 1440, height: 900, sidebarWidth: 300, sidebarCollapsed: false, fullSize: false };
  const page = viewBounds(normal);
  const card = permissionCardBounds(normal);
  // Bottom-right of the page area, clear of the sidebar, fully on-screen.
  assert.equal(card.x + card.width, page.x + page.width - 8);
  assert.equal(card.y + card.height, page.y + page.height - 8);
  assert.ok(card.x >= page.x);
  assert.ok(card.y >= page.y);
  // Full size: the page is the whole window, card still bottom-right.
  const full = permissionCardBounds({ ...normal, fullSize: true });
  assert.equal(full.x + full.width, 1440 - 8);
  assert.equal(full.y + full.height, 900 - 8);
  // Small window: the card shrinks and stays inside the page area.
  const small = { width: 760, height: 520, sidebarWidth: 300, sidebarCollapsed: false, fullSize: false };
  const smallPage = viewBounds(small);
  const smallCard = permissionCardBounds(small);
  assert.ok(smallCard.x >= smallPage.x && smallCard.y >= smallPage.y);
  assert.ok(smallCard.x + smallCard.width <= smallPage.x + smallPage.width);
  assert.ok(smallCard.y + smallCard.height <= smallPage.y + smallPage.height);
});

test('colour theme defaults to neutral and saved layout values survive', () => {
  assert.equal(sanitizeSettings({}).colorTheme, 'neutral');
  assert.equal(sanitizeSettings({ colorTheme: 'blue' }).colorTheme, 'blue');
  assert.equal(sanitizeSettings({ colorTheme: 'neon' }).colorTheme, 'neutral');
  // Appearance no longer shows these, but saved values keep working:
  // bottom zoom controls, divider drag and Ctrl+B read the same settings.
  const saved = sanitizeSettings({
    sidebarWidth: 350, sidebarCollapsed: true, density: 'compact',
    listZoom: 1.25, defaultZoom: 1.1, awakeCap: 2, hibernateIdleMinutes: 5,
  });
  assert.equal(saved.sidebarWidth, 350);
  assert.equal(saved.sidebarCollapsed, true);
  assert.equal(saved.density, 'compact');
  assert.equal(saved.listZoom, 1.25);
  assert.equal(saved.defaultZoom, 1.1);
});

test('v0.6.0 fast-open migration raises old speed defaults once', () => {
  const migrated = sanitizeSettings({ awakeCap: 2, hibernateIdleMinutes: 5 });
  assert.equal(migrated.awakeCap, 6);
  assert.equal(migrated.hibernateIdleMinutes, 30);
  // After migration the user's own lower choice sticks.
  const chosen = sanitizeSettings({ awakeCap: 2, hibernateIdleMinutes: 5, fastOpenV060: true });
  assert.equal(chosen.awakeCap, 2);
  assert.equal(chosen.hibernateIdleMinutes, 5);
});

test('v0.6.1 Main-tag migration marker survives sanitize, defaults off', () => {
  // Old settings have no marker, so the one-time clear still runs.
  assert.equal(sanitizeSettings({}).mainTagManualV061, false);
  // Once set, it sticks, so tags the user marks are never cleared again.
  assert.equal(sanitizeSettings({ mainTagManualV061: true }).mainTagManualV061, true);
});

const { compareVersions, updateFromRelease } = require('../src/logic');

test('update version compare and release parsing', () => {
  assert.equal(compareVersions('0.6.1', '0.6.1'), 0);
  assert.equal(compareVersions('0.6.1', '0.7.0'), -1);
  assert.equal(compareVersions('0.6.1', 'v0.6.2'), -1);
  assert.equal(compareVersions('1.0.0', '0.9.9'), 1);
  assert.equal(compareVersions('0.6.1', 'nonsense'), null);
  const newer = updateFromRelease('0.6.1', {
    tag_name: 'v0.7.0',
    html_url: 'https://github.com/xenover09/HubDesk/releases/tag/v0.7.0',
    assets: [
      { name: 'HubDesk-0.7.0-linux-x86_64.AppImage', browser_download_url: 'https://example.invalid/appimage' },
      { name: 'HubDesk-Setup-0.7.0.exe', browser_download_url: 'https://github.com/xenover09/HubDesk/releases/download/v0.7.0/HubDesk-Setup-0.7.0.exe' },
    ],
  });
  assert.equal(newer.updateAvailable, true);
  assert.equal(newer.latest, '0.7.0');
  assert.match(newer.downloadUrl, /HubDesk-Setup-0\.7\.0\.exe$/);
  const same = updateFromRelease('0.6.1', { tag_name: 'v0.6.1', html_url: 'x', assets: [] });
  assert.equal(same.updateAvailable, false);
  const older = updateFromRelease('0.6.1', { tag_name: 'v0.5.2', html_url: 'x', assets: [] });
  assert.equal(older.updateAvailable, false);
  assert.equal(updateFromRelease('0.6.1', null), null);
  assert.equal(updateFromRelease('0.6.1', { tag_name: 'latest' }), null);
});
