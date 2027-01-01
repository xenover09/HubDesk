'use strict';

/* HubDesk shell UI. Local files only; service pages run in separate views. */

const api = window.hubdesk;
let state = null;
let searchText = '';

const $ = (id) => document.getElementById(id);
const listEl = $('account-list');
const emptyEl = $('empty-state');
const sidebarEl = $('sidebar');
const statusEl = $('status-text');
const versionEl = $('version-text');
const backdropEl = $('modal-backdrop');
const modalEl = $('modal');
const menuEl = $('context-menu');
const noticeEl = $('notice');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Local brand icons (inline SVG, drawn here, never loaded from a server so
// the local-only privacy rule holds). Shown only to identify each service.
const SERVICE_ICONS = {
  whatsapp: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#25d366"/><path fill="#fff" d="M12 4.6A7.4 7.4 0 0 0 5.7 15.5L4.7 19.3l3.9-1A7.4 7.4 0 1 0 12 4.6zm3.6 10.2c-.15.42-.87.82-1.18.85-.3.03-.68.14-2.27-.47-1.92-.74-3.14-2.72-3.24-2.85-.1-.12-.77-1.03-.77-1.97 0-.94.5-1.4.67-1.6.18-.19.39-.24.52-.24h.37c.12 0 .28-.05.44.33.16.39.54 1.32.59 1.42.05.1.08.21 0 .34-.07.13-.11.21-.22.32-.11.11-.23.25-.33.33-.11.11-.23.23-.1.45.13.22.58.96 1.25 1.55.86.77 1.58 1 1.8 1.11.23.11.36.09.49-.06.13-.14.56-.66.71-.88.15-.23.3-.19.51-.11.21.08 1.36.64 1.59.76.23.11.39.17.44.27.06.1.06.57-.1.99z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#1877f2"/><path fill="#fff" d="M13.6 21v-6.9h2.3l.35-2.7h-2.65V9.7c0-.78.22-1.31 1.34-1.31h1.43V5.98c-.25-.03-1.1-.11-2.08-.11-2.06 0-3.47 1.26-3.47 3.56v1.97H8.5v2.7h2.32V21h2.78z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#d62976"/><rect x="6.5" y="6.5" width="11" height="11" rx="3.2" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="12" cy="12" r="2.7" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="15.6" cy="8.4" r="1.15" fill="#fff"/></svg>',
  messenger: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#0084ff"/><path fill="#fff" d="M12 4.5c-4.2 0-7.5 3-7.5 6.8 0 2.1 1 4 2.7 5.2V20l3-1.7c.6.2 1.2.3 1.8.3 4.2 0 7.5-3 7.5-6.8S16.2 4.5 12 4.5zm3.9 5-2.7 4.3c-.2.3-.6.4-.9.2l-2.2-1.6-2.9 1.6c-.3.2-.7-.2-.5-.5l2.7-4.3c.2-.3.6-.4.9-.2l2.2 1.6 2.9-1.6c.3-.2.7.2.5.5z"/></svg>',
  discord: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#5865f2"/><path fill="#fff" d="M17.6 6.1A15.6 15.6 0 0 0 13.7 4.9l-.2.4c1.7.4 2.5 1 2.5 1a12.6 12.6 0 0 0-9.9 0s.8-.6 2.5-1l-.2-.4a15.6 15.6 0 0 0-3.9 1.2C2 9.9 1.7 13.6 2 17.2a15.8 15.8 0 0 0 4.8 2.4l.8-1.3c-.9-.3-1.7-.7-2.4-1.2l.6-.5a11.4 11.4 0 0 0 12.4 0l.6.5c-.7.5-1.5.9-2.4 1.2l.8 1.3a15.8 15.8 0 0 0 4.8-2.4c.4-4.2-.6-7.8-2.4-11.1zM8.7 15.3c-.9 0-1.7-.9-1.7-1.9s.7-1.9 1.7-1.9 1.7.9 1.7 1.9-.8 1.9-1.7 1.9zm6.6 0c-.9 0-1.7-.9-1.7-1.9s.7-1.9 1.7-1.9 1.7.9 1.7 1.9-.8 1.9-1.7 1.9z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#000"/><path fill="#fff" d="M4.2 4h3.4l4 5.5L16.4 4h2.4l-6 6.9L19.5 20h-3.4l-4.4-6L6.4 20H4l6.4-7.4L4.2 4z"/></svg>',
  claude: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#f4efe7"/><g stroke="#d97757" stroke-width="2.1" stroke-linecap="round"><line x1="15.2" y1="12.0" x2="19.2" y2="12.0"/><line x1="14.8" y1="13.6" x2="18.2" y2="15.6"/><line x1="13.6" y1="14.8" x2="15.6" y2="18.2"/><line x1="12.0" y1="15.2" x2="12.0" y2="19.2"/><line x1="10.4" y1="14.8" x2="8.4" y2="18.2"/><line x1="9.2" y1="13.6" x2="5.8" y2="15.6"/><line x1="8.8" y1="12.0" x2="4.8" y2="12.0"/><line x1="9.2" y1="10.4" x2="5.8" y2="8.4"/><line x1="10.4" y1="9.2" x2="8.4" y2="5.8"/><line x1="12.0" y1="8.8" x2="12.0" y2="4.8"/><line x1="13.6" y1="9.2" x2="15.6" y2="5.8"/><line x1="14.8" y1="10.4" x2="18.2" y2="8.4"/></g></svg>',
  muse: '<img src="muse-icon.png" alt="" draggable="false">',
  groq: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#141414"/><path fill="none" stroke="#f55036" stroke-width="2.8" stroke-linecap="round" d="M18.6 8.2A7 7 0 1 0 19 13h-5.2"/></svg>',
  chatgpt: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#101010"/><g fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"><path d="M12 4.9 18.1 8.45v7.1L12 19.1 5.9 15.55v-7.1L12 4.9z"/><path d="M12 8.2 15.3 10.1v3.8L12 15.8 8.7 13.9v-3.8L12 8.2z"/></g></svg>',
  telegram: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#229ed9"/><path fill="#fff" d="M17.9 6.4 5.8 11c-.8.3-.8 1.4.1 1.7l3 1 1.2 3.7c.2.6 1 .8 1.5.3l1.7-1.6 3.1 2.3c.6.4 1.4.1 1.6-.6l1.9-10c.2-.9-.7-1.6-1.5-1.3l-.5-.1zM9.8 13.2l6.8-4.3c.2-.1.4.2.2.3l-5.7 5.2-.3 2.4-1-3.6z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#0a66c2"/><circle cx="7.6" cy="7.4" r="1.7" fill="#fff"/><rect x="6.1" y="10" width="3" height="8" fill="#fff"/><path fill="#fff" d="M11 18v-8h2.9v1.2c.5-.8 1.4-1.4 2.6-1.4 2 0 3.4 1.3 3.4 4V18h-3v-3.8c0-1.1-.4-1.8-1.4-1.8-1 0-1.5.7-1.5 1.8V18h-3z"/></svg>',
  github: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#111"/><g transform="translate(2.4 2.4) scale(0.8)"><path fill="#fff" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12z"/></g></svg>',
  youtube: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#ff0000"/><path fill="#fff" d="M10 8.6v6.8c0 .6.7 1 1.2.7l5.4-3.4c.5-.3.5-1 0-1.3L11.2 8c-.5-.3-1.2.1-1.2.6z"/></svg>',
  gmail: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#fff"/><path fill="#ea4335" d="M4 7.2 12 13l8-5.8V7a1.5 1.5 0 0 0-1.5-1.5h-13A1.5 1.5 0 0 0 4 7v.2z"/><path fill="#4285f4" d="M4 8.6V17a1.5 1.5 0 0 0 1.5 1.5H7V11L4 8.6z"/><path fill="#34a853" d="M20 8.6 17 11v7.5h1.5A1.5 1.5 0 0 0 20 17V8.6z"/><path fill="#fbbc04" d="M7 11l5 3.7L17 11v7.5H7V11z"/></svg>',
  custom: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#ececea"/><g fill="none" stroke="#55554f" stroke-width="1.6"><circle cx="12" cy="12" r="6.5"/><ellipse cx="12" cy="12" rx="3" ry="6.5"/><line x1="5.5" y1="12" x2="18.5" y2="12"/></g></svg>',
};


function serviceIcon(serviceId, className) {
  const wrap = el('span', className || 'service-icon');
  wrap.innerHTML = SERVICE_ICONS[serviceId] || SERVICE_ICONS.custom;
  return wrap;
}

function applyTheme() {
  if (!state) return;
  const theme = state.settings.theme;
  const dark = theme === 'dark'
    || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.color = state.settings.colorTheme || 'neutral';
  document.documentElement.dataset.density = state.settings.density || 'comfortable';
  const collapsed = Boolean(state.settings.sidebarCollapsed);
  document.documentElement.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
  sidebarEl.style.width = (collapsed ? 68 : state.settings.sidebarWidth) + 'px';
  const active = state.accounts.find((a) => a.id === state.activeAccountId);
  $('zoom-level').textContent = active ? Math.round((active.zoom || 1) * 100) + '%' : '100%';
  $('zoom-controls').classList.toggle('disabled', !active);
  const proxyOn = proxyIsOn(active);
  $('proxy-dot').hidden = !proxyOn;
  $('proxy-btn').classList.toggle('proxy-on', proxyOn);
  $('proxy-btn').title = proxyOn
    ? 'Proxy is on for ' + active.label + (active.proxy.label ? ' (' + active.proxy.label + ')' : '')
    : 'Proxy for the open account';
  // Extensions live in Settings. The top-bar button appears only once at
  // least one extension has been added, on the left of the Proxy button.
  $('extensions-btn').hidden = !(state.extensions && state.extensions.length > 0);
  $('settings-update-dot').hidden = !state.updateAvailable;
  document.documentElement.dataset.fullsize = state.fullSize ? 'on' : 'off';
  $('fullsize-btn').classList.toggle('proxy-on', Boolean(state.fullSize));
  $('fullsize-btn').querySelector('span').textContent = state.fullSize ? 'Exit full size' : 'Full size';
  const listZoom = state.settings.listZoom || 1;
  document.documentElement.style.setProperty('--list-zoom', String(listZoom));
  $('list-zoom-level').textContent = Math.round(listZoom * 100) + '%';
}

function showNotice(text) {
  noticeEl.textContent = text;
  noticeEl.hidden = false;
  window.setTimeout(() => { noticeEl.hidden = true; }, 4200);
}

function statusText(account) {
  // Every account stays awake, so there is no awake/asleep line any more.
  const parts = [];
  if (account.muted) parts.push('muted');
  if (proxyIsOn(account)) parts.push('Proxy on');
  return parts.join(' · ');
}

// v0.4.0: no automatic categories. Accounts are one flat list until the
// user makes a category of their own. A category is only the name the user
// typed - never a logo. Mirrors groupAccounts in logic.js (unit-tested).
function buildGroups(accounts) {
  const categories = state.categories || [];
  const customIds = new Set(categories.map((c) => c.id));
  const sections = [];
  for (const category of categories) {
    sections.push({
      key: 'cat:' + category.id, kind: 'custom', categoryId: category.id,
      name: category.name,
      accounts: accounts.filter((a) => a.categoryId === category.id),
    });
  }
  const flat = accounts.filter((a) => !a.categoryId || !customIds.has(a.categoryId));
  if (flat.length > 0 || sections.length === 0) {
    sections.push({ key: 'flat', kind: 'flat', categoryId: null, name: null, accounts: flat });
  }
  return sections;
}

function groupUnread(group) {
  let total = 0;
  for (const account of group.accounts) {
    if (!account.active && typeof account.unread === 'number') total += account.unread;
  }
  return total;
}

function accountRow(account) {
  const row = el('li', 'account-row' + (account.active ? ' active' : ''));
  row.setAttribute('role', 'option');
  row.setAttribute('aria-selected', account.active ? 'true' : 'false');
  row.tabIndex = 0;
  row.draggable = true;
  row.dataset.accountId = account.id;
  row.title = account.label + ' \u00b7 ' + account.serviceName
    + (account.primary ? ' \u00b7 Main account' : '');

  const avatar = el('div', 'account-avatar');
  avatar.appendChild(serviceIcon(account.serviceId));
  if (account.primary) avatar.appendChild(el('span', 'primary-dot'));
  const main = el('div', 'account-main');
  const labelLine = el('div', 'account-label-line');
  labelLine.appendChild(el('span', 'account-label', account.label));
  if (account.primary) labelLine.appendChild(el('span', 'main-pill', 'Main'));
  const subText = statusText(account);
  main.append(labelLine, el('div', 'account-sub',
    subText ? account.serviceName + ' \u00b7 ' + subText : account.serviceName));

  const side = el('div', 'account-side');
  if (!account.active && typeof account.unread === 'number' && account.unread > 0) {
    side.appendChild(el('span', 'unread-badge', account.unread > 99 ? '99+' : String(account.unread)));
  }

  const menuBtn = el('button', 'row-menu-btn', '•••');
  menuBtn.title = 'Account options';
  menuBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    openAccountMenu(account, event.clientX, event.clientY);
  });

  row.append(avatar, main, side, menuBtn);
  row.addEventListener('click', () => api.activateAccount(account.id));
  row.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    openAccountMenu(account, event.clientX, event.clientY);
  });
  row.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      api.activateAccount(account.id);
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const rows = [...listEl.querySelectorAll('.account-row')];
      const index = rows.indexOf(row);
      const next = rows[event.key === 'ArrowDown' ? index + 1 : index - 1];
      if (next) next.focus();
    }
  });
  row.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData('text/plain', account.id);
  });
  row.addEventListener('dragover', (event) => event.preventDefault());
  row.addEventListener('drop', async (event) => {
    event.preventDefault();
    const draggedId = event.dataTransfer.getData('text/plain');
    if (!draggedId || draggedId === account.id) return;
    const dragged = state.accounts.find((a) => a.id === draggedId);
    // Dropping on an account in another group moves it into that group.
    if (dragged && (dragged.categoryId || null) !== (account.categoryId || null)) {
      await api.moveAccount(draggedId, account.categoryId || null);
    }
    const ids = state.accounts.map((a) => a.id);
    ids.splice(ids.indexOf(draggedId), 1);
    ids.splice(ids.indexOf(account.id), 0, draggedId);
    api.reorderAccounts(ids);
  });
  return row;
}

function groupHeader(group, collapsed) {
  const header = el('div', 'group-header');
  header.title = group.name + ' \u00b7 ' + group.accounts.length
    + (group.accounts.length === 1 ? ' account' : ' accounts');
  const chevron = el('span', 'group-chevron' + (collapsed ? ' collapsed' : ''));
  chevron.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const initial = el('span', 'group-initial', (group.name || '?').trim().charAt(0).toUpperCase());
  header.append(chevron, initial);
  header.appendChild(el('span', 'group-name', group.name));
  header.appendChild(el('span', 'group-count', String(group.accounts.length)));
  const unread = groupUnread(group);
  if (unread > 0) {
    header.appendChild(el('span', 'unread-badge group-badge', unread > 99 ? '99+' : String(unread)));
  }
  if (group.kind === 'custom') {
    const menuBtn = el('button', 'row-menu-btn group-menu-btn', '•••');
    menuBtn.title = 'Category options';
    menuBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      openCategoryMenu(group, event.clientX, event.clientY);
    });
    header.appendChild(menuBtn);
  }
  header.addEventListener('click', () => toggleGroup(group.key, collapsed));
  header.addEventListener('dragover', (event) => event.preventDefault());
  header.addEventListener('drop', (event) => {
    event.preventDefault();
    const draggedId = event.dataTransfer.getData('text/plain');
    if (draggedId) api.moveAccount(draggedId, group.categoryId);
  });
  return header;
}

function toggleGroup(key, collapsed) {
  const next = { ...(state.settings.collapsedGroups || {}) };
  if (collapsed) delete next[key];
  else next[key] = true;
  api.updateSettings({ collapsedGroups: next });
}

function renderList() {
  listEl.innerHTML = '';
  const query = searchText.trim().toLowerCase();
  const matches = (a, groupName) => !query
    || a.label.toLowerCase().includes(query)
    || a.serviceName.toLowerCase().includes(query)
    || (groupName && groupName.toLowerCase().includes(query));

  emptyEl.hidden = state.accounts.length !== 0;
  listEl.hidden = state.accounts.length === 0 && (state.categories || []).length === 0;

  for (const group of buildGroups(state.accounts)) {
    const visible = group.accounts.filter((a) => matches(a, group.name));
    if (query && visible.length === 0) continue;
    if (group.kind === 'flat') {
      for (const account of visible) listEl.appendChild(accountRow(account));
      continue;
    }
    // User-made category: name only, no logo. Empty ones stay visible so
    // they can be renamed, filled or deleted.
    const collapsed = !query
      && Boolean((state.settings.collapsedGroups || {})[group.key]);
    const section = el('li', 'account-group');
    section.appendChild(groupHeader(group, collapsed));
    if (!collapsed) {
      const sub = el('ul', 'group-accounts');
      for (const account of visible) sub.appendChild(accountRow(account));
      if (visible.length === 0 && !query) {
        sub.appendChild(el('li', 'group-empty',
          'No accounts here yet. Use "Move to category" on an account menu, or drag an account onto this name.'));
      }
      section.appendChild(sub);
    }
    listEl.appendChild(section);
  }
  if (query && listEl.children.length === 0) {
    listEl.appendChild(el('li', 'group-empty search-empty', 'No accounts match your search.'));
  }

  statusEl.textContent = state.accounts.length === 0
    ? 'No accounts yet'
    : state.accounts.length + (state.accounts.length === 1 ? ' account' : ' accounts');
  versionEl.textContent = 'Version ' + state.version;
  $('pane-placeholder').style.display = state.activeAccountId ? 'none' : 'flex';
}

function render() {
  if (!state) return;
  applyTheme();
  renderList();
}

// --- Modal helpers -----------------------------------------------------------

function openModal(build) {
  modalEl.className = '';
  modalEl.innerHTML = '';
  build(modalEl);
  backdropEl.hidden = false;
  api.setModalOpen(true);
  const first = modalEl.querySelector('input, button');
  if (first) first.focus();
}

function closeModal() {
  backdropEl.hidden = true;
  modalEl.className = '';
  modalEl.innerHTML = '';
  api.setModalOpen(false);
}

backdropEl.addEventListener('click', (event) => {
  if (event.target === backdropEl) closeModal();
});

function modalActions(buttons) {
  const wrap = el('div', 'modal-actions');
  for (const button of buttons) wrap.appendChild(button);
  return wrap;
}

function cancelButton() {
  const button = el('button', '', 'Cancel');
  button.addEventListener('click', closeModal);
  return button;
}

// --- Add account -------------------------------------------------------------

function openAddAccount() {
  let selectedService = null;
  openModal((modal) => {
    modal.appendChild(el('h2', '', 'Add account'));
    modal.appendChild(el('p', 'modal-sub',
      'Pick a service, name the account, then sign in on the service\u2019s own page. '
      + 'HubDesk never sees your password.'));

    const grid = el('div', 'service-grid');
    const note = el('p', 'service-note', '');
    const customWrap = el('div');
    customWrap.hidden = true;
    const customLabel = el('label', '', 'Website address');
    const customInput = document.createElement('input');
    customInput.type = 'url';
    customInput.placeholder = 'example.com';
    customWrap.append(customLabel, customInput);

    const labelLabel = el('label', '', 'Account name');
    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.placeholder = 'Personal, Work, Page\u2026';

    const categoryLabel = el('label', '', 'Category');
    let selectedCategoryId = null;
    const categoryPicker = dropdown([
      { value: '', label: 'No category' },
      ...(state.categories || []).map((c) => ({ value: c.id, label: c.name })),
    ], '', (value) => { selectedCategoryId = value || null; });

    const error = el('div', 'form-error', '');

    for (const service of state.services) {
      const option = el('button', 'service-option');
      option.append(serviceIcon(service.id, 'service-icon small'), el('span', '', service.name));
      option.addEventListener('click', () => {
        selectedService = service;
        for (const node of grid.children) node.classList.remove('selected');
        option.classList.add('selected');
        note.textContent = service.note || '';
        customWrap.hidden = service.id !== 'custom';
        if (!labelInput.value) labelInput.placeholder = service.name + ' account name';
      });
      grid.appendChild(option);
    }

    const addButton = el('button', 'primary', 'Add account');
    addButton.addEventListener('click', async () => {
      if (!selectedService) {
        error.textContent = 'Choose a service first.';
        return;
      }
      const result = await api.addAccount({
        serviceId: selectedService.id,
        label: labelInput.value,
        customUrl: customInput.value,
        categoryId: selectedCategoryId,
      });
      if (result && result.ok) closeModal();
      else error.textContent = (result && result.error) || 'The account could not be added.';
    });

    modal.append(grid, note, customWrap, labelLabel, labelInput,
      categoryLabel, categoryPicker, error,
      modalActions([cancelButton(), addButton]));
  });
}

// --- Account menu --------------------------------------------------------------

let menuHidesView = false;

function closeMenu() {
  menuEl.hidden = true;
  menuEl.innerHTML = '';
  if (menuHidesView) {
    menuHidesView = false;
    if (backdropEl.hidden) api.setModalOpen(false);
  }
}

document.addEventListener('click', (event) => {
  if (!menuEl.hidden && !menuEl.contains(event.target)) closeMenu();
});

function menuItem(label, action, danger) {
  const button = el('button', danger ? 'danger' : '', label);
  button.addEventListener('click', () => {
    closeMenu();
    action();
  });
  return button;
}

function openAccountMenu(account, x, y) {
  menuEl.innerHTML = '';
  menuEl.append(
    menuItem('Open account', () => api.activateAccount(account.id)),
    menuItem('Reload', () => api.reloadAccount(account.id)),
    menuItem(account.muted ? 'Unmute' : 'Mute', () => api.toggleMuted(account.id)),
    menuItem('Rename account', () => openRename(account)),
    menuItem(account.primary ? 'Remove Main tag' : 'Add Main tag',
      async () => { await api.setPrimaryAccount(account.id); }),
    menuItem('Move to category', () => openMoveToCategory(account)),
    menuItem('Site permissions', () => openSettings('permissions', account.id)),
    menuItem('Proxy' + (proxyIsOn(account)
      ? ' (on' + (account.proxy.label ? ' \u00b7 ' + account.proxy.label : '') + ')'
      : ''), () => openProxyPanel(account.id)),
    el('div', 'menu-separator'),
    menuItem('Zoom in page (Ctrl +)', () => api.zoomAccount(account.id, 1)),
    menuItem('Zoom out page (Ctrl -)', () => api.zoomAccount(account.id, -1)),
    menuItem('Reset zoom (' + Math.round((account.zoom || 1) * 100) + '% now)', () => api.zoomAccount(account.id, 0)),
    el('div', 'menu-separator'),
    menuItem('Paste login link', () => openPasteLink(account)),
    menuItem('Sign out this account', () => openConfirm(
      'Sign out ' + account.label + '?',
      'This clears the saved sign-in for this account on this PC. '
      + 'You will need to sign in again. Other accounts are not touched.',
      'Sign out this account',
      async () => { await api.signOutAccount(account.id); },
    )),
    menuItem('Remove account', () => openConfirm(
      'Remove ' + account.label + '?',
      'The account and its saved sign-in are removed from this PC. '
      + 'Your account on the service itself is not deleted.',
      'Remove account',
      async () => { await api.removeAccount(account.id); },
      true,
    ), true),
  );
  menuEl.hidden = false;
  // The service pane is a native view that always paints above this page,
  // so a menu extending over it would be cut off (the v0.1.0 bug). Keep the
  // menu inside the sidebar when it fits; otherwise hide the pane while the
  // menu is open, exactly like a modal.
  const width = menuEl.offsetWidth || 238;
  const sidebarRight = sidebarEl.getBoundingClientRect().right;
  let left = Math.min(x, window.innerWidth - width - 8);
  if (left + width <= sidebarRight - 4) {
    menuHidesView = false;
  } else if (sidebarRight - width - 8 >= 4) {
    left = sidebarRight - width - 8;
    menuHidesView = false;
  } else {
    menuHidesView = true;
    api.setModalOpen(true);
  }
  menuEl.style.left = Math.max(4, left) + 'px';
  menuEl.style.top = Math.max(60, Math.min(y, window.innerHeight - menuEl.offsetHeight - 40)) + 'px';
}

function openCategoryMenu(group, x, y) {
  menuEl.innerHTML = '';
  menuEl.append(
    menuItem('Rename category', () => openRenameCategory(group)),
    menuItem('Delete category', () => openConfirm(
      'Delete category ' + group.name + '?',
      'The accounts in it are not deleted. They go back to the main list.',
      'Delete category',
      async () => { await api.deleteCategory(group.categoryId); },
      true,
    ), true),
  );
  menuEl.hidden = false;
  const width = menuEl.offsetWidth || 238;
  const sidebarRight = sidebarEl.getBoundingClientRect().right;
  let left = Math.min(x, window.innerWidth - width - 8);
  if (left + width <= sidebarRight - 4) {
    menuHidesView = false;
  } else if (sidebarRight - width - 8 >= 4) {
    left = sidebarRight - width - 8;
    menuHidesView = false;
  } else {
    menuHidesView = true;
    api.setModalOpen(true);
  }
  menuEl.style.left = Math.max(4, left) + 'px';
  menuEl.style.top = Math.max(60, Math.min(y, window.innerHeight - menuEl.offsetHeight - 40)) + 'px';
}

function openNewCategory(afterCreate) {
  openModal((modal) => {
    modal.appendChild(el('h2', '', 'New category'));
    modal.appendChild(el('p', 'modal-sub',
      'Nothing is categorised automatically. Accounts stay in the main list '
      + 'until you make a category with your own name and move accounts into it.'));
    const label = el('label', '', 'Category name');
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Work, Personal, Pages\u2026';
    const error = el('div', 'form-error', '');
    const create = el('button', 'primary', 'Create category');
    create.addEventListener('click', async () => {
      const result = await api.addCategory(input.value);
      if (result && result.ok) {
        closeModal();
        if (afterCreate) afterCreate(result.category);
      } else {
        error.textContent = (result && result.error) || 'The category could not be created.';
      }
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') create.click();
    });
    modal.append(label, input, error, modalActions([cancelButton(), create]));
  });
}

function openRenameCategory(group) {
  openModal((modal) => {
    modal.appendChild(el('h2', '', 'Rename category'));
    const label = el('label', '', 'Category name');
    const input = document.createElement('input');
    input.type = 'text';
    input.value = group.name;
    const error = el('div', 'form-error', '');
    const save = el('button', 'primary', 'Save name');
    save.addEventListener('click', async () => {
      const result = await api.renameCategory(group.categoryId, input.value);
      if (result && result.ok) closeModal();
      else error.textContent = (result && result.error) || 'The name could not be saved.';
    });
    modal.append(label, input, error, modalActions([cancelButton(), save]));
  });
}

function openMoveToCategory(account) {
  openModal((modal) => {
    modal.appendChild(el('h2', '', 'Move ' + account.label));
    modal.appendChild(el('p', 'modal-sub',
      'Choose where this account sits in the list. Its sign-in does not change. '
      + 'Categories are only names you made yourself.'));
    const list = el('div', 'move-list');
    const option = (name, hint, categoryId) => {
      const button = el('button', 'service-option move-option'
        + ((account.categoryId || null) === categoryId ? ' selected' : ''));
      const text = el('span', 'move-option-text');
      text.append(el('span', '', name), el('span', 'move-option-hint', hint));
      button.appendChild(text);
      button.addEventListener('click', async () => {
        await api.moveAccount(account.id, categoryId);
        closeModal();
      });
      return button;
    };
    list.appendChild(option('No category', 'Main list, with the other accounts', null));
    for (const category of state.categories || []) {
      list.appendChild(option(category.name, 'Your category', category.id));
    }
    const newButton = el('button', 'service-option move-option');
    newButton.appendChild(el('span', '', 'New category\u2026'));
    newButton.addEventListener('click', () => openNewCategory(async (category) => {
      await api.moveAccount(account.id, category.id);
    }));
    list.appendChild(newButton);
    modal.append(list, modalActions([cancelButton()]));
  });
}

function openRename(account) {
  openModal((modal) => {
    modal.appendChild(el('h2', '', 'Rename account'));
    const label = el('label', '', 'Account name');
    const input = document.createElement('input');
    input.type = 'text';
    input.value = account.label;
    const save = el('button', 'primary', 'Save name');
    save.addEventListener('click', async () => {
      await api.renameAccount(account.id, input.value);
      closeModal();
    });
    modal.append(label, input, modalActions([cancelButton(), save]));
  });
}

function openPasteLink(account) {
  openModal((modal) => {
    modal.appendChild(el('h2', '', 'Paste login link'));
    modal.appendChild(el('p', 'modal-sub',
      'For services that email you a sign-in link, such as Claude or Groq. '
      + 'Copy the link from your email and paste it here so it opens inside '
      + account.label + ', not in your system browser.'));
    const label = el('label', '', 'Login link');
    const input = document.createElement('input');
    input.type = 'url';
    input.placeholder = 'https://\u2026';
    const error = el('div', 'form-error', '');
    const open = el('button', 'primary', 'Open link in this account');
    open.addEventListener('click', async () => {
      const result = await api.pasteLoginLink(account.id, input.value);
      if (result && result.ok) closeModal();
      else error.textContent = (result && result.error) || 'That link could not be opened.';
    });
    modal.append(label, input, error, modalActions([cancelButton(), open]));
  });
}

function openConfirm(title, body, confirmLabel, action, danger) {
  openModal((modal) => {
    modal.appendChild(el('h2', '', title));
    modal.appendChild(el('p', 'modal-sub', body));
    const confirm = el('button', danger ? 'danger' : 'primary', confirmLabel);
    confirm.addEventListener('click', async () => {
      await action();
      closeModal();
    });
    modal.appendChild(modalActions([cancelButton(), confirm]));
  });
}

// --- Extensions, VPN and proxy ----------------------------------------------
// Extensions are managed in Settings. The top-bar Extensions button appears
// only after one is added, left of the Proxy button. The built-in VPN sits
// at the top of the Extensions panel: one click routes every account
// through a tested free server, with the exit IP shown.

function appendVpnCard(parent, refresh) {
  const vpn = (state.settings && state.settings.vpn) || {};
  const card = el('div', 'vpn-card');
  const head = el('div', 'vpn-head');
  const titles = el('div', 'vpn-titles');
  titles.appendChild(el('div', 'vpn-title', 'VPN'));
  const status = el('div', 'setting-hint',
    vpn.enabled
      ? 'Connected. Every account goes through the VPN server'
        + (vpn.exitIp ? ' \u00b7 exit IP ' + vpn.exitIp : '') + '.'
      : 'Off. Every account connects directly.');
  titles.appendChild(status);
  head.appendChild(titles);
  let country = vpn.country || 'all';
  const countryPicker = dropdown([
    { value: 'all', label: 'Anywhere (fastest)' },
    { value: 'us', label: 'United States' },
    { value: 'gb', label: 'United Kingdom' },
    { value: 'de', label: 'Germany' },
    { value: 'nl', label: 'Netherlands' },
    { value: 'fr', label: 'France' },
    { value: 'ca', label: 'Canada' },
    { value: 'sg', label: 'Singapore' },
    { value: 'jp', label: 'Japan' },
    { value: 'au', label: 'Australia' },
  ], country, (value) => { country = value; });
  countryPicker.classList.add('vpn-country');
  const button = el('button', vpn.enabled ? '' : 'primary',
    vpn.enabled ? 'Disconnect' : 'Connect');
  const result = el('div', 'proxy-result', '');
  button.addEventListener('click', async () => {
    button.disabled = true;
    if (vpn.enabled) {
      result.textContent = 'Disconnecting\u2026';
      await api.vpnDisconnect();
      window.setTimeout(refresh, 60);
      return;
    }
    result.textContent = 'Finding a free server that answers\u2026';
    const outcome = await api.vpnConnect(country);
    if (outcome && outcome.ok) {
      window.setTimeout(refresh, 60);
    } else {
      button.disabled = false;
      result.textContent = (outcome && outcome.error)
        || 'Could not connect. Try again.';
    }
  });
  head.append(countryPicker, button);
  card.append(head, result, el('p', 'setting-hint',
    'Free public servers, tested live before connecting. The server '
    + 'operator can see which sites you visit, so do not use it for '
    + 'banking. While the VPN is on it covers every account; per-account '
    + 'proxy settings come back when you disconnect.'));
  parent.appendChild(card);
}

function appendExtensionsContent(parent, refresh) {
    appendVpnCard(parent, refresh);
    parent.appendChild(el('p', 'modal-sub',
      'Add an unpacked extension folder, like Chrome developer mode. '
      + 'Extensions load into every account.'));

    const list = el('div', 'extension-list');
    const extensions = state.extensions || [];
    if (extensions.length === 0) {
      list.appendChild(el('p', 'group-empty',
        'No extensions added yet. Download or unpack an extension, then add its folder here.'));
    }
    for (const record of extensions) {
      const row = el('div', 'extension-row');
      const text = el('div', 'extension-text');
      text.appendChild(el('div', 'extension-name',
        record.name + (record.version ? '  ·  ' + record.version : '')));
      text.appendChild(el('div', 'setting-hint', record.path));
      for (const warning of record.warnings || []) {
        text.appendChild(el('div', 'extension-warning-text', warning.message));
      }
      if (record.loadError) {
        text.appendChild(el('div', 'form-error', record.loadError));
      }
      const controls = el('div', 'extension-controls');
      controls.appendChild(toggle(record.enabled, async (value) => {
        await api.toggleExtension(record.id, value);
        window.setTimeout(refresh, 60);
      }));
      const remove = el('button', 'danger', 'Remove');
      remove.addEventListener('click', async () => {
        await api.removeExtension(record.id);
        window.setTimeout(refresh, 60);
      });
      controls.appendChild(remove);
      row.append(text, controls);
      list.appendChild(row);
    }
    parent.appendChild(list);

    const error = el('div', 'form-error', '');
    const add = el('button', 'primary', 'Add extension folder');
    add.addEventListener('click', async () => {
      const result = await api.addExtension();
      if (result && result.ok) window.setTimeout(refresh, 60);
      else if (result && result.error) error.textContent = result.error;
    });
    parent.append(error, modalActions([add]));
}

function openExtensions() {
  openModal((modal) => {
    modal.classList.add('extensions-modal');
    modal.appendChild(el('h2', '', 'Extensions'));
    appendExtensionsContent(modal, openExtensions);
    modal.appendChild(modalActions([cancelButton()]));
  });
}

function proxyIsOn(account) {
  return Boolean(account && account.proxy && account.proxy.mode
    && account.proxy.mode !== 'none' && account.proxy.enabled !== false);
}

function openProxyPanel(accountId) {
  const accounts = (state && state.accounts) || [];
  openModal((modal) => {
    modal.classList.add('proxy-modal');
    modal.appendChild(el('h2', '', 'Proxy'));
    modal.appendChild(el('p', 'modal-sub',
      'Route one account through a proxy in another place, with one click '
      + 'to turn it on or off. Other accounts are not touched.'));
    modal.appendChild(el('p', 'modal-sub',
      'Use a proxy you trust: its operator can see which sites this '
      + 'account visits. No username or password is stored, so proxies '
      + 'that need a login cannot be used. For one-click cover on every '
      + 'account, use the VPN in Settings, under Extensions.'));

    if (accounts.length === 0) {
      modal.appendChild(el('p', 'group-empty', 'Add an account first, then set its proxy here.'));
      modal.appendChild(modalActions([cancelButton()]));
      return;
    }

    let account = accounts.find((a) => a.id === accountId)
      || accounts.find((a) => a.id === state.activeAccountId)
      || accounts[0];

    const accountLabel = el('label', '', 'Account');
    const accountPicker = dropdown(
      accounts.map((a) => ({ value: a.id, label: a.label + ' \u00b7 ' + a.serviceName })),
      account.id,
      (value) => {
        account = accounts.find((a) => a.id === value) || account;
        syncFromAccount();
      },
    );

    const statusRow = el('div', 'proxy-status-row');
    const statusText = el('div', 'proxy-status-text');
    const statusTitle = el('div', 'proxy-status-title', '');
    const statusHint = el('div', 'setting-hint', '');
    statusText.append(statusTitle, statusHint);
    let enabled = false;
    const powerToggle = toggle(false, (value) => { enabled = value; syncStatus(); });
    statusRow.append(statusText, powerToggle);

    const whereLabel = el('label', '', 'Country or place name (your own label)');
    const whereInput = document.createElement('input');
    whereInput.type = 'text';
    whereInput.placeholder = 'Netherlands, Germany, United States\u2026';

    let mode = 'socks5';
    const modeLabel = el('label', '', 'Proxy type');
    const modePickerWrap = el('div');
    function buildModePicker() {
      modePickerWrap.innerHTML = '';
      modePickerWrap.appendChild(dropdown([
        { value: 'socks5', label: 'SOCKS5 proxy' },
        { value: 'http', label: 'HTTP proxy' },
        { value: 'https', label: 'HTTPS proxy' },
        { value: 'socks4', label: 'SOCKS4 proxy' },
      ], mode, (value) => { mode = value; }));
    }

    const hostLabel = el('label', '', 'Proxy host');
    const hostInput = document.createElement('input');
    hostInput.type = 'text';
    hostInput.placeholder = 'proxy.example.com';
    const portLabel = el('label', '', 'Proxy port');
    const portInput = document.createElement('input');
    portInput.type = 'text';
    portInput.placeholder = '1080';

    const result = el('div', 'proxy-result', '');
    const error = el('div', 'form-error', '');

    function syncStatus() {
      const where = whereInput.value.trim();
      statusTitle.textContent = enabled ? 'Proxy on' : 'Proxy off';
      statusHint.textContent = enabled
        ? (where ? where + ' \u00b7 ' : '') + 'only ' + account.label + ' goes through the proxy'
        : account.label + ' connects directly';
      powerToggle.setAttribute('aria-checked', enabled ? 'true' : 'false');
    }
    whereInput.addEventListener('input', syncStatus);

    let syncFromAccount = function () {
      const current = account.proxy || {};
      enabled = proxyIsOn(account);
      if (current.mode && current.mode !== 'none') mode = current.mode;
      whereInput.value = current.label || '';
      hostInput.value = current.host || '';
      portInput.value = current.port ? String(current.port) : '';
      buildModePicker();
      result.textContent = '';
      error.textContent = '';
      syncStatus();
    };

    const readProxy = () => ({
      mode: hostInput.value.trim() ? mode : 'none',
      host: hostInput.value,
      port: portInput.value,
      enabled,
      label: whereInput.value,
    });

    const test = el('button', '', 'Test proxy');
    test.addEventListener('click', async () => {
      error.textContent = '';
      if (!hostInput.value.trim()) {
        error.textContent = 'Enter a proxy host first.';
        return;
      }
      result.textContent = 'Testing. This asks api.ipify.org for the exit IP through this account session.';
      const outcome = await api.testAccountProxy(account.id, { ...readProxy(), enabled: true });
      if (outcome && outcome.ok) {
        result.textContent = 'Proxy works. Exit IP: ' + (outcome.ip || 'unknown') + '.';
      } else {
        result.textContent = '';
        error.textContent = (outcome && outcome.error) || 'Proxy test failed.';
      }
    });

    const save = el('button', 'primary', 'Save');
    save.addEventListener('click', async () => {
      error.textContent = '';
      if (enabled && !hostInput.value.trim()) {
        error.textContent = 'Enter a proxy host, or turn the Proxy off.';
        return;
      }
      const outcome = await api.setAccountProxy(account.id, readProxy());
      if (outcome && outcome.ok) {
        closeModal();
        showNotice(enabled
          ? 'Proxy on for ' + account.label
            + (whereInput.value.trim() ? ' (' + whereInput.value.trim() + ')' : '') + '.'
          : 'Proxy off for ' + account.label + '. Settings are saved for next time.');
      } else {
        error.textContent = (outcome && outcome.error) || 'The Proxy settings could not be saved.';
      }
    });

    // MTProto (Telegram) proxy: saved per account, secret masked. It does
    // not route web pages; the web proxy above does that.
    const mtTitle = el('h3', 'proxy-subtitle', 'MTProto proxy (Telegram)');
    const mtSub = el('p', 'modal-sub',
      'For Telegram only. MTProto is Telegram\u2019s own protocol, so it cannot '
      + 'route web pages in HubDesk; the web proxy above does that. Save the '
      + 'details here, test that the server answers, then open the proxy link '
      + 'in Telegram. The secret stays on this PC and is never exported.');
    const mtStatusRow = el('div', 'proxy-status-row');
    const mtStatusText = el('div', 'proxy-status-text');
    const mtStatusTitle = el('div', 'proxy-status-title', '');
    const mtStatusHint = el('div', 'setting-hint', '');
    mtStatusText.append(mtStatusTitle, mtStatusHint);
    let mtEnabled = false;
    const mtToggle = toggle(false, (value) => { mtEnabled = value; syncMtStatus(); });
    mtStatusRow.append(mtStatusText, mtToggle);
    const mtServerLabel = el('label', '', 'MTProto server');
    const mtServerInput = document.createElement('input');
    mtServerInput.type = 'text';
    mtServerInput.placeholder = 'proxy.example.com';
    const mtPortLabel = el('label', '', 'MTProto port');
    const mtPortInput = document.createElement('input');
    mtPortInput.type = 'text';
    mtPortInput.placeholder = '443';
    const mtSecretLabel = el('label', '', 'MTProto secret');
    const mtSecretInput = document.createElement('input');
    mtSecretInput.type = 'password';
    mtSecretInput.placeholder = 'Secret from your proxy provider';
    mtSecretInput.autocomplete = 'off';
    const mtResult = el('div', 'proxy-result', '');
    function syncMtStatus() {
      mtStatusTitle.textContent = mtEnabled ? 'MTProto saved and on' : 'MTProto off';
      mtStatusHint.textContent = mtEnabled
        ? 'Use "Open in Telegram" to apply it there'
        : 'Details stay saved for next time';
      mtToggle.setAttribute('aria-checked', mtEnabled ? 'true' : 'false');
    }
    function syncMtFromAccount() {
      const current = account.mtproto || {};
      mtEnabled = Boolean(current.server && current.enabled !== false);
      mtServerInput.value = current.server || '';
      mtPortInput.value = current.port ? String(current.port) : '';
      mtSecretInput.value = current.secret || '';
      mtResult.textContent = '';
      syncMtStatus();
    }
    const readMtproto = () => ({
      server: mtServerInput.value,
      port: mtPortInput.value,
      secret: mtSecretInput.value,
      enabled: mtEnabled,
    });
    const mtTest = el('button', '', 'Test MTProto server');
    mtTest.addEventListener('click', async () => {
      error.textContent = '';
      mtResult.textContent = 'Testing. Checking the server answers on that port.';
      const outcome = await api.testAccountMtproto(account.id, readMtproto());
      if (outcome && outcome.ok) {
        mtResult.textContent = 'Server reachable in ' + outcome.ms + ' ms. '
          + 'The secret itself can only be checked by Telegram.';
      } else {
        mtResult.textContent = '';
        error.textContent = (outcome && outcome.error) || 'MTProto test failed.';
      }
    });
    const mtSave = el('button', '', 'Save MTProto');
    mtSave.addEventListener('click', async () => {
      error.textContent = '';
      const outcome = await api.setAccountMtproto(account.id, readMtproto());
      if (outcome && outcome.ok) {
        mtResult.textContent = 'Saved for ' + account.label + '.';
        showNotice('MTProto proxy saved for ' + account.label + '.');
      } else {
        error.textContent = (outcome && outcome.error) || 'The MTProto settings could not be saved.';
      }
    });
    const mtOpen = el('button', '', 'Open in Telegram');
    mtOpen.addEventListener('click', async () => {
      error.textContent = '';
      const saved = await api.setAccountMtproto(account.id, readMtproto());
      if (!saved || !saved.ok) {
        error.textContent = (saved && saved.error) || 'Save the MTProto proxy first.';
        return;
      }
      const outcome = await api.openMtprotoLink(account.id);
      if (!outcome || !outcome.ok) {
        error.textContent = (outcome && outcome.error) || 'The proxy link could not be opened.';
      }
    });
    const mtActions = el('div', 'proxy-mt-actions');
    mtActions.append(mtTest, mtSave, mtOpen);
    const originalSync = syncFromAccount;
    syncFromAccount = function () { originalSync(); syncMtFromAccount(); };

    modal.append(accountLabel, accountPicker, statusRow,
      whereLabel, whereInput, modeLabel, modePickerWrap,
      hostLabel, hostInput, portLabel, portInput,
      result, mtTitle, mtSub, mtStatusRow,
      mtServerLabel, mtServerInput, mtPortLabel, mtPortInput,
      mtSecretLabel, mtSecretInput, mtResult, mtActions,
      error, modalActions([cancelButton(), test, save]));
    syncFromAccount();
  });
}

// --- Settings ------------------------------------------------------------------

function dropdown(options, currentValue, onChange) {
  const wrap = el('div', 'dropdown');
  const current = options.find((o) => String(o.value) === String(currentValue)) || options[0];
  const button = el('button', 'dropdown-btn');
  const buttonLabel = el('span', '', current.label);
  button.append(buttonLabel, el('span', '', '\u25BE'));
  const list = el('div', 'dropdown-list');
  list.hidden = true;
  for (const option of options) {
    const item = el('button', '', option.label);
    item.addEventListener('click', () => {
      list.hidden = true;
      buttonLabel.textContent = option.label;
      for (const other of list.children) other.classList.remove('selected');
      item.classList.add('selected');
      onChange(option.value);
    });
    if (String(option.value) === String(currentValue)) item.classList.add('selected');
    list.appendChild(item);
  }
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    for (const other of document.querySelectorAll('.dropdown-list')) {
      if (other !== list) other.hidden = true;
    }
    list.hidden = !list.hidden;
  });
  document.addEventListener('click', () => { list.hidden = true; });
  wrap.append(button, list);
  return wrap;
}

function toggle(currentValue, onChange) {
  const button = el('button', 'toggle');
  button.setAttribute('role', 'switch');
  button.setAttribute('aria-checked', currentValue ? 'true' : 'false');
  button.addEventListener('click', () => {
    const next = button.getAttribute('aria-checked') !== 'true';
    button.setAttribute('aria-checked', next ? 'true' : 'false');
    onChange(next);
  });
  return button;
}

function settingRow(title, hint, control) {
  const row = el('div', 'setting-row');
  const text = el('div', 'setting-text');
  text.appendChild(el('div', '', title));
  if (hint) text.appendChild(el('div', 'setting-hint', hint));
  row.append(text, control);
  return row;
}

function settingsSection(modal, title) {
  const section = el('div', 'settings-section');
  section.appendChild(el('h3', '', title));
  modal.appendChild(section);
  return section;
}

function openSettings(initialSection, initialAccountId) {
  const s = state.settings;
  openModal((modal) => {
    modal.classList.add('settings-modal');
    modal.appendChild(el('h2', '', 'Settings'));
    modal.appendChild(el('p', 'modal-sub',
      'Everything here is saved on this PC only. Changes apply straight away, '
      + 'except hardware acceleration, which needs a restart.'));

    const layout = el('div', 'settings-layout');
    const nav = el('nav', 'settings-nav');
    nav.setAttribute('aria-label', 'Settings sections');
    const panels = el('div', 'settings-panels');
    layout.append(nav, panels);
    modal.appendChild(layout);

    const sections = [];
    function section(id, title, hint) {
      const panel = el('section', 'settings-panel');
      panel.dataset.section = id;
      panel.appendChild(el('h3', '', title));
      if (hint) panel.appendChild(el('p', 'settings-panel-hint', hint));
      const navButton = el('button', 'settings-nav-btn', title);
      navButton.dataset.section = id;
      if (id === 'updates') {
        const dot = el('span', 'update-dot');
        dot.id = 'updates-nav-dot';
        dot.hidden = !state.updateAvailable;
        navButton.appendChild(dot);
      }
      navButton.addEventListener('click', () => showSection(id));
      nav.appendChild(navButton);
      panels.appendChild(panel);
      sections.push({ id, panel, navButton });
      return panel;
    }
    function showSection(id) {
      for (const entry of sections) {
        entry.panel.hidden = entry.id !== id;
        entry.navButton.classList.toggle('active', entry.id === id);
      }
      panels.scrollTop = 0;
      if (id === 'updates' && typeof runUpdateCheck === 'function') runUpdateCheck();
    }

    // --- Appearance ---
    // Theme and colour only (Salaar, 1 Jan 2027). Zoom controls are at
    // the bottom of the main screen, the list width is the divider drag,
    // icons-only is Ctrl+B; none of that is duplicated here. Saved values
    // for those keep working exactly as before.
    const appearance = section('appearance', 'Appearance',
      'Theme and colour.');
    const swatches = el('div', 'color-swatches');
    for (const [value, label] of [
      ['neutral', 'Neutral'], ['blue', 'Blue'], ['green', 'Green'],
      ['violet', 'Violet'], ['amber', 'Amber'],
    ]) {
      const swatch = el('button', 'color-swatch');
      swatch.type = 'button';
      swatch.dataset.color = value;
      swatch.title = label;
      swatch.setAttribute('aria-label', label + ' colour theme');
      swatch.setAttribute('aria-pressed', (s.colorTheme || 'neutral') === value ? 'true' : 'false');
      if ((s.colorTheme || 'neutral') === value) swatch.classList.add('selected');
      swatch.append(el('span', 'color-dot'), el('span', 'color-name', label));
      swatch.addEventListener('click', () => {
        for (const other of swatches.children) {
          other.classList.toggle('selected', other === swatch);
          other.setAttribute('aria-pressed', other === swatch ? 'true' : 'false');
        }
        api.updateSettings({ colorTheme: value });
      });
      swatches.appendChild(swatch);
    }
    appearance.append(
      settingRow('Theme', '', dropdown([
        { value: 'system', label: api.platform === 'linux' ? 'Match system' : 'Match Windows' },
        { value: 'light', label: 'Light' },
        { value: 'dark', label: 'Dark' },
      ], s.theme, (value) => api.updateSettings({ theme: value }))),
      settingRow('Colour', 'One colour for the whole app. Works with light and dark.', swatches),
    );

    // --- General ---
    // There is no Behaviour section (Salaar, 1 Jan 2027): every account
    // simply stays awake, so there is nothing to configure there. The
    // start/close options that were in it live here, the unread-count
    // option moved to Notifications, and nothing else was dropped.
    const general = section('general', 'General',
      'Start and close options.');
    const startupOptions = [
      { value: 'last', label: 'Last account I used' },
      { value: 'none', label: 'No account (blank start)' },
      ...state.accounts.map((a) => ({
        value: a.id,
        label: a.serviceName + ' — ' + a.label,
      })),
    ];
    general.append(
      settingRow('Account that opens on start', 'Pick one account, the last one you used, or start blank.',
        dropdown(startupOptions, s.startupAccount || 'last',
          (value) => api.updateSettings({ startupAccount: value }))),
      settingRow('When I close the window', 'Keeping it in the tray means accounts stay signed in and WhatsApp can still notify you. Quit from the tray icon.',
        dropdown([
          { value: 'quit', label: 'Close the app' },
          { value: 'tray', label: 'Keep running in the tray' },
        ], s.closeToTray ? 'tray' : 'quit',
        (value) => api.updateSettings({ closeToTray: value === 'tray' }))),
      settingRow(api.platform === 'linux' ? 'Start when I sign in' : 'Start with Windows', '',
        toggle(s.startWithWindows, (value) => api.updateSettings({ startWithWindows: value }))),
      settingRow('Start minimised', 'With the tray option above, the app starts hidden in the tray.',
        toggle(s.launchMinimized, (value) => api.updateSettings({ launchMinimized: value }))),
      settingRow('Spellcheck while typing', 'Underlines spelling mistakes in account pages.',
        toggle(s.spellcheck !== false, (value) => api.updateSettings({ spellcheck: value }))),
      settingRow('Hardware acceleration', 'Uses the graphics chip for smoother pages. Turn it off only if pages flicker or look broken. Needs a restart.',
        toggle(s.hardwareAcceleration !== false,
          (value) => api.updateSettings({ hardwareAcceleration: value }))),
    );

    // --- Notifications ---
    const notifications = section('notifications', 'Notifications',
      'The main switch, then each service on its own. An account can also be muted from its own menu.');
    notifications.append(
      settingRow('Allow notifications from accounts', '',
        toggle(s.notifications, (value) => api.updateSettings({ notifications: value }))),
      settingRow('Unread count on the taskbar icon',
        api.platform === 'linux'
          ? 'Shows the total unread count from background accounts, where your desktop supports it.'
          : 'Shows the total unread count from background accounts, where Windows supports it.',
        toggle(s.showUnreadBadge !== false,
          (value) => api.updateSettings({ showUnreadBadge: value }))),
    );
    const serviceGrid = el('div', 'notification-grid');
    for (const service of state.services) {
      const row = el('div', 'notification-row');
      const label = el('div', 'notification-label');
      label.append(serviceIcon(service.id, 'service-icon small'), el('span', '', service.name));
      const enabled = (s.notificationsByService || {})[service.id] !== false;
      row.append(label, toggle(enabled, (value) => {
        const next = { ...(state.settings.notificationsByService || {}) };
        next[service.id] = value;
        api.updateSettings({ notificationsByService: next });
      }));
      serviceGrid.appendChild(row);
    }
    notifications.appendChild(serviceGrid);
    notifications.appendChild(el('p', 'settings-panel-hint',
      'Every account stays awake, so notifications keep arriving in the background.'));

    // --- Site permissions (v0.6.0) ---
    const permissionsPanel = section('permissions', 'Site permissions',
      'Microphone, camera and notifications, decided per account like a browser. '
      + 'Ask means the site prompts once and HubDesk remembers your answer.');
    if (state.accounts.length === 0) {
      permissionsPanel.appendChild(el('p', 'settings-panel-hint', 'Add an account first.'));
    } else {
      let permAccount = state.accounts.find((a) => a.id === initialAccountId)
        || state.accounts.find((a) => a.id === state.activeAccountId)
        || state.accounts[0];
      const permRows = el('div');
      function buildPermRows() {
        permRows.innerHTML = '';
        const saved = permAccount.permissions || {};
        const choices = [
          { value: 'ask', label: 'Ask me' },
          { value: 'allow', label: 'Allow' },
          { value: 'block', label: 'Block' },
        ];
        for (const [key, title, hint] of [
          ['microphone', 'Microphone', 'Voice input and calls on this account\u2019s site.'],
          ['camera', 'Camera', 'Video calls on this account\u2019s site.'],
          ['notifications', 'Notifications', 'Also follows the main Notifications switch.'],
        ]) {
          permRows.appendChild(settingRow(title, hint,
            dropdown(choices, saved[key] || 'ask', async (value) => {
              const outcome = await api.setAccountPermissions(permAccount.id, { [key]: value });
              if (outcome && outcome.ok) permAccount.permissions = outcome.permissions;
            })));
        }
      }
      permissionsPanel.append(
        settingRow('Account', '', dropdown(
          state.accounts.map((a) => ({ value: a.id, label: a.label + ' \u00b7 ' + a.serviceName })),
          permAccount.id,
          (value) => {
            permAccount = state.accounts.find((a) => a.id === value) || permAccount;
            buildPermRows();
          })),
        permRows,
      );
      buildPermRows();
    }

    // --- Downloads ---
    const downloads = section('downloads', 'Downloads',
      'Where files from your accounts are saved. A download never overwrites a file that is already there.');
    const folderText = el('div', 'setting-hint download-path',
      s.downloadFolder || (api.platform === 'linux' ? 'Your Downloads folder' : 'Your Windows Downloads folder'));
    const folderRow = settingRow('Download folder', '', el('span'));
    folderRow.querySelector('.setting-text').appendChild(folderText);
    const chooseFolderButton = el('button', '', 'Choose folder');
    chooseFolderButton.addEventListener('click', async () => {
      const result = await api.chooseDownloadFolder();
      if (result && result.ok) folderText.textContent = result.folder;
    });
    const openFolderButton = el('button', '', 'Open folder');
    openFolderButton.addEventListener('click', () => api.openDownloadFolder());
    const resetFolderButton = el('button', '', 'Use Downloads folder');
    resetFolderButton.addEventListener('click', async () => {
      await api.updateSettings({ downloadFolder: '' });
      folderText.textContent = (api.platform === 'linux' ? 'Your Downloads folder' : 'Your Windows Downloads folder');
    });
    const folderButtons = el('div', 'setting-buttons');
    folderButtons.append(chooseFolderButton, openFolderButton, resetFolderButton);
    folderRow.appendChild(folderButtons);
    downloads.append(
      folderRow,
      settingRow('Ask where to save each file', 'Off saves straight into the folder above.',
        toggle(s.askDownloadLocation, (value) => api.updateSettings({ askDownloadLocation: value }))),
    );

    // --- Extensions (managed here; top-bar button appears once one is added) ---
    const extensionsPanel = section('extensions', 'Extensions',
      'Add extensions here. Once one is added, an Extensions button appears '
      + 'at the top, on the left of the Proxy button.');
    appendExtensionsContent(extensionsPanel, () => openSettings('extensions'));

    // --- Privacy and sessions ---
    const privacy = section('privacy', 'Privacy and sessions',
      'Your sign-ins live only in this app folder on this PC. There is no server.');
    const exportButton = el('button', '', 'Export account list');
    exportButton.addEventListener('click', async () => {
      const result = await api.exportAccounts();
      if (result && result.ok) showNotice('Account list exported. It contains names and services only, never sign-ins.');
    });
    const importButton = el('button', '', 'Import account list');
    importButton.addEventListener('click', async () => {
      const result = await api.importAccounts();
      if (result && result.ok) showNotice(result.added + ' account(s) imported. Sign in to each one here.');
      else if (result && result.error) showNotice(result.error);
    });
    const clearCacheButton = el('button', '', 'Clear cache');
    clearCacheButton.addEventListener('click', async () => {
      const result = await api.clearCache();
      showNotice('Cache cleared for ' + ((result && result.accounts) || 0)
        + ' account(s). Sign-ins were not touched.');
    });
    const dataFolderButton = el('button', '', 'Open app data folder');
    dataFolderButton.addEventListener('click', () => api.openDataFolder());
    const resetButton = el('button', '', 'Reset settings');
    resetButton.addEventListener('click', () => openConfirm(
      'Reset settings?',
      'Every setting goes back to its default. Accounts, categories and sign-ins are not touched.',
      'Reset settings',
      async () => {
        await api.resetSettings();
        window.setTimeout(openSettings, 80);
      },
      false,
    ));
    const signOutAllButton = el('button', 'danger', 'Sign out all accounts');
    signOutAllButton.addEventListener('click', () => openConfirm(
      'Sign out all accounts?',
      'Every saved sign-in on this PC is cleared. You will need to sign in to each account again.',
      'Sign out all accounts',
      async () => { await api.signOutAll(); },
      true,
    ));
    privacy.append(
      settingRow('Account list backup', 'Names, services and order only. Sign-ins are never exported.', exportButton),
      settingRow('Restore account list', 'Imported accounts need a fresh sign-in on this PC.', importButton),
      settingRow('Clear cached page files', 'Frees space. You stay signed in everywhere.', clearCacheButton),
      settingRow('App data on this PC', 'Accounts, settings and sign-in sessions.', dataFolderButton),
      settingRow('Reset settings to defaults', 'Accounts and sign-ins stay as they are.', resetButton),
      settingRow('Sign out everywhere in this app', '', signOutAllButton),
    );

    // --- About ---
    const about = section('about', 'About', '');
    const aboutCard = el('div', 'about-card');
    aboutCard.appendChild(el('div', 'about-name', 'HubDesk'));
    aboutCard.appendChild(el('div', 'about-version', 'Version ' + state.version));
    aboutCard.appendChild(el('p', 'modal-sub', 'All your accounts in one place.'));
    aboutCard.appendChild(el('p', 'modal-sub', 'Made by Xenover Labs.'));
    about.appendChild(aboutCard);
    about.appendChild(el('h3', '', 'Keyboard shortcuts'));
    const shortcuts = el('div', 'shortcut-list');
    for (const [keys, action] of [
      ['Ctrl + K', 'Search accounts'],
      ['Ctrl + B', 'Icons only / full account list'],
      ['Ctrl + 1 to 9', 'Open an account by its position'],
      ['Ctrl + + / Ctrl + -', 'Zoom the open account page'],
      ['Ctrl + 0', 'Reset page zoom to 100%'],
      ['F11', 'Full size on / off'],
      ['Esc', 'Leave full size, or close a menu or dialog'],
    ]) {
      const row = el('div', 'shortcut-row');
      row.append(el('span', 'shortcut-keys', keys), el('span', '', action));
      shortcuts.appendChild(row);
    }
    about.appendChild(shortcuts);

    // --- Updates ---
    const updates = section('updates', 'Updates', '');
    const updateStatus = el('p', 'modal-sub', 'Version ' + state.version);
    const updateButtons = el('div', 'setting-buttons');
    const checkButton = el('button', '', 'Check for updates');
    const downloadButton = el('button', 'primary', 'Download update');
    downloadButton.hidden = true;
    let updateDownloadUrl = '';
    checkButton.addEventListener('click', () => runUpdateCheck());
    downloadButton.addEventListener('click', () => api.openUpdateDownload(updateDownloadUrl));
    updateButtons.append(checkButton, downloadButton);
    updates.append(updateStatus, updateButtons);
    let updateChecking = false;
    async function runUpdateCheck() {
      if (updateChecking) return;
      updateChecking = true;
      updateStatus.textContent = 'Checking...';
      downloadButton.hidden = true;
      try {
        const info = await api.checkUpdates();
        const dot = document.getElementById('updates-nav-dot');
        if (dot && info && info.ok) dot.hidden = !info.updateAvailable;
        if (!info || !info.ok) {
          updateStatus.textContent = 'Could not check for updates.';
        } else if (info.updateAvailable) {
          updateStatus.textContent = 'Version ' + info.latest + ' is available.';
          updateDownloadUrl = info.downloadUrl || info.releaseUrl || '';
          downloadButton.hidden = !updateDownloadUrl;
        } else {
          updateStatus.textContent = 'You are on the latest version (' + info.current + ').';
        }
      } catch {
        updateStatus.textContent = 'Could not check for updates.';
      } finally {
        updateChecking = false;
      }
    }

    showSection(sections.some((entry) => entry.id === initialSection) ? initialSection : 'appearance');
    const close = el('button', 'primary', 'Close');
    close.addEventListener('click', closeModal);
    modal.appendChild(modalActions([close]));
  });
}

// --- Wiring ----------------------------------------------------------------------

$('add-account-btn').addEventListener('click', openAddAccount);
$('new-category-btn').addEventListener('click', () => openNewCategory());
$('settings-btn').addEventListener('click', () => openSettings());
$('extensions-btn').addEventListener('click', openExtensions);
$('proxy-btn').addEventListener('click', () => openProxyPanel(state && state.activeAccountId));
$('fullsize-btn').addEventListener('click', () => {
  if (!state) return;
  if (!state.fullSize && !state.activeAccountId) {
    showNotice('Open an account first, then use Full size.');
    return;
  }
  api.setFullSize(!state.fullSize);
});
function setSidebar(collapsed, width) {
  const nextWidth = width || (state && state.settings.sidebarWidth) || 300;
  document.documentElement.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
  sidebarEl.style.width = (collapsed ? 68 : nextWidth) + 'px';
  api.sidebarResize(nextWidth, collapsed);
}

$('sidebar-toggle').addEventListener('click', () => {
  if (!state) return;
  const collapsed = !state.settings.sidebarCollapsed;
  setSidebar(collapsed);
  api.updateSettings({ sidebarCollapsed: collapsed });
});

const dividerEl = $('sidebar-divider');
dividerEl.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  dividerEl.setPointerCapture(event.pointerId);
  document.body.classList.add('dragging-sidebar');
  let lastWidth = (state && state.settings.sidebarWidth) || 300;
  let lastCollapsed = Boolean(state && state.settings.sidebarCollapsed);
  const move = (moveEvent) => {
    const x = moveEvent.clientX;
    if (x < 130) {
      lastCollapsed = true;
    } else {
      lastCollapsed = false;
      lastWidth = Math.min(420, Math.max(200, x));
    }
    setSidebar(lastCollapsed, lastWidth);
  };
  const up = () => {
    dividerEl.removeEventListener('pointermove', move);
    dividerEl.removeEventListener('pointerup', up);
    document.body.classList.remove('dragging-sidebar');
    api.updateSettings({ sidebarWidth: lastWidth, sidebarCollapsed: lastCollapsed });
  };
  dividerEl.addEventListener('pointermove', move);
  dividerEl.addEventListener('pointerup', up);
});
dividerEl.addEventListener('dblclick', () => {
  if (!state) return;
  const collapsed = !state.settings.sidebarCollapsed;
  setSidebar(collapsed);
  api.updateSettings({ sidebarCollapsed: collapsed });
});

function zoomActive(direction) {
  if (state && state.activeAccountId) api.zoomAccount(state.activeAccountId, direction);
}
const LIST_ZOOM_STEPS = [0.8, 0.9, 1, 1.1, 1.25, 1.4];
function zoomList(direction) {
  if (!state) return;
  const current = state.settings.listZoom || 1;
  let next = 1;
  if (direction > 0) next = LIST_ZOOM_STEPS.find((step) => step > current + 0.001) || 1.4;
  if (direction < 0) {
    next = [...LIST_ZOOM_STEPS].reverse().find((step) => step < current - 0.001) || 0.8;
  }
  state.settings.listZoom = next; // optimistic, so fast clicks keep stepping
  document.documentElement.style.setProperty('--list-zoom', String(next));
  $('list-zoom-level').textContent = Math.round(next * 100) + '%';
  api.updateSettings({ listZoom: next });
}
$('list-zoom-in').addEventListener('click', () => zoomList(1));
$('list-zoom-out').addEventListener('click', () => zoomList(-1));
$('list-zoom-level').addEventListener('click', () => zoomList(0));
$('zoom-in').addEventListener('click', () => zoomActive(1));
$('zoom-out').addEventListener('click', () => zoomActive(-1));
$('zoom-level').addEventListener('click', () => zoomActive(0));

$('search').addEventListener('input', (event) => {
  searchText = event.target.value;
  renderList();
});

document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    $('search').focus();
    $('search').select();
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
    event.preventDefault();
    $('sidebar-toggle').click();
  }
  if ((event.ctrlKey || event.metaKey) && (event.key === '=' || event.key === '+')) {
    event.preventDefault();
    zoomActive(1);
  }
  if ((event.ctrlKey || event.metaKey) && event.key === '-') {
    event.preventDefault();
    zoomActive(-1);
  }
  if ((event.ctrlKey || event.metaKey) && event.key === '0') {
    event.preventDefault();
    zoomActive(0);
  }
  if ((event.ctrlKey || event.metaKey) && /^[1-9]$/.test(event.key)) {
    const account = state && state.accounts[Number(event.key) - 1];
    if (account) {
      event.preventDefault();
      api.activateAccount(account.id);
    }
  }
  if (event.key === 'F11') {
    event.preventDefault();
    $('fullsize-btn').click();
  }
  if (event.key === 'Escape') {
    closeMenu();
    if (!backdropEl.hidden) closeModal();
    else if (state && state.fullSize) api.setFullSize(false);
  }
});

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

api.onState((nextState) => {
  state = nextState;
  render();
});
api.onNotice(showNotice);

api.getState().then((initial) => {
  state = initial;
  render();
  api.shellReady();
});
