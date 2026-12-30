# All-in-One Accounts — Structure Document (Working Title)

Date: 30 December 2026
Status: Research + structure only. No build yet. Build starts only after Salaar approves this structure.
Note: "All-in-One Accounts" is a working title only. Final name will be chosen by Salaar later. XenAll is a separate product and is not touched by this project.

---

## 1. Product purpose

One Windows desktop app where a person logs in to all their web accounts in one place — Instagram, WhatsApp, Facebook, X, Claude, Muse, Groq and other services — instead of keeping many browser tabs and profiles open.

The defining layout, from Salaar's own description: the left side is an account list in Messenger chat-list style (name + service + unread + status), and clicking an account opens that service on the right side.

### This product is for other people too, not only Salaar

Salaar's instruction (30 Dec 2026): design it so other people can also download and use it, all services in one place. Every user runs it on their own PC and keeps their own data on their own PC. We can never use anyone's data, because the data never leaves their PC.

That makes the privacy design the product's headline feature, not a footnote:

- **No server.** There is no backend where logins, cookies, or account data are sent. Nothing to sign up for, no app account, no cloud sync in v1.
- **Everything local.** Each user's sessions live only in that app's folder on that user's PC.
- **The app never sees passwords.** Login happens inside each service's own page. The app does not read, store, autofill, or transmit credentials.
- **Honest limit, stated in the app:** whoever can use your unlocked Windows account can use your logged-in sessions, exactly like a browser profile. The app concentrates accounts in one place, so the PC lock screen matters. This honesty is part of the product's trust.

### What this product is not

- Not a unified inbox. Chats from different services are not merged into one list of conversations. That would need unofficial bridges into each network (Beeper's model), with account-ban risk. Here each account opens its own real web page.
- Not automation. No bulk actions, no auto-posting, no auto-replies, no limit bypass. One human, their own accounts, manual use. This is both the terms-safe posture and the checkpoint-minimising one.
- Not a general browser. External links open in the user's default browser; general browsing does not move into this app.

---

## 2. Research basis

### 2.1 Skills read for this task

Per Salaar's standing rule (27 Dec 2026), all task-related skills were pulled from the awesome-muse-skills repo (https://github.com/aicodedecode/awesome-muse-skills), read as text, method only — no repo code was executed and nothing was bulk-installed. Repo state verified live: 951 original skills + 2,535 curated imports = 3,486.

Read in full (SKILL.md start to end):

- electron-pro, tauri-pro — desktop shell, renderer security, memory cost, packaging
- frontend-design, web-design-guidelines (including its guidelines.md), css-pro, ui-ux-designer, accessibility-design-checker, ai-ui-generation — UI method
- security-review (imported), best-practices (imported), auth-pro — session and input security
- playwright-pro — isolated-context model and testing discipline
- app-performance-monitoring, code-reviewer — measure first, layered review
- agent-evaluation, agent-memory-systems — read in full; only lightly relevant (test criteria; show user what is stored and let them delete it)
- windows-pro — read in full; mostly irrelevant (Windows power-user setup, not app development)

Catalog-entry only (not read in full): puppeteer-pro, agent-notifications, 1password-pro, brand-identity, web-components-pro.

Local learned skills also read in full: task_related_skill_adoption, desktop_software_delivery_qa, reference_inspired_design, account_login_preflight.

Honest gap: no skill in the repo covers the core problem of this app — per-account session isolation in embedded webviews plus services blocking embedded browsers. That part comes from competitor evidence and technical research, and only a real spike test on Salaar's laptop settles it.

Skill advice deliberately NOT followed, with reasons:

- Distinctive-identity / aesthetic-risk design direction (frontend-design) — Salaar's brief wins: clean neutral theme, nothing that looks AI-made.
- Code-signing as "non-negotiable" (electron-pro, tauri-pro) — certificates cost money; zero budget. Unsigned build with an honest SmartScreen note (see section 9).
- APM/telemetry (app-performance-monitoring) — paid and a privacy problem. Local timing only, nothing sent out.
- Blanket camera/microphone block (best-practices) — would break WhatsApp voice. Permissions are per-account.
- Blanket SameSite=Strict (security-review/auth-pro) — cookie policy belongs to each service; the app only keeps each account's cookie jar separate.
- Crash reporting on by default — crash data could contain service URLs. Default off; only ever with explicit user consent.

### 2.2 Competitors studied (verified Dec 2026)

| Product | Status | Free tier | Model |
|---|---|---|---|
| Rambox | Alive, v3.2.0 Nov 2026 | 2 instances per app, 2 custom apps, 1 workspace | Electron, icon sidebar, mandatory account, Pro $7/mo |
| Franz | Alive, Franz 6 | Only 3 services, nag screens | Electron historically, icon sidebar, Pro $5/mo yearly |
| Ferdium | Alive, 7.2.3 Sep 2026 | Everything free, no paid tier | Open source (Apache-2.0), Electron, icon sidebar + recipes |
| Wavebox | Alive | 2 groups x 2 apps = 4 apps | Full Chromium fork, Pro ~$100/yr |
| Shift | Alive | Conflicting caps on its own pricing page | Chromium browser, Spaces, $199.99/yr |
| Beeper | Alive (Automattic) | 5 accounts, 1 per network | True unified chat inbox, unofficial bridges, chat services only |
| Biscuit | Alive, v2.2.13 Dec 2026 | Fully free, no account | Workspaces/groups/apps, isolated session per app by default |
| WebCatalog | Alive | 2 apps, 2 profiles | Each web app as separate desktop app |
| Station | Dead since ~2021, domain now unrelated | — | Lesson only: beloved free product, no monetisation, category ate it |

What the field proves:

1. **Every account = isolated session** is the foundation of the whole category. Two Instagrams or two WhatsApps work because they are literally two browser profiles.
2. **Catalog + custom URL.** Ready-made services one-click; anything else (Claude, Muse, Groq, any site) by custom URL. Rambox free allows only 2 custom apps — Salaar's list is mostly "custom" services, so custom must be unlimited and free here.
3. **RAM is the category's biggest complaint, not UI.** Each awake account is a live Chromium page (roughly 100–300+ MB for heavy services; 6–10 awake = 1.5 GB+). Ferdium's hibernation is OFF by default — the single biggest mistake to avoid. Hibernation default ON, aggressive, is a headline feature for a light laptop.
4. **Google sign-in blocks embedded browsers by official policy** (`403 disallowed_useragent`, since Sep 2021), and direct Google sign-in often fails Botguard checks in embeds. Full Chromium browsers (Wavebox/Shift) pass more often; Electron wrappers often fail on "Continue with Google" into third-party services. This cannot be guaranteed away by any framework.
5. **WhatsApp Web is a linked device, not an account:** max 4 linked devices per number, phone must open WhatsApp every 14 days, 30-day inactive disconnect. Two numbers = two sessions = two QR scans; fine, but each eats a linked-device slot.
6. **Badges are recipe-dependent everywhere.** Unread counts are scraped from page title/DOM; quality varies per service and breaks when layouts change. No competitor guarantees perfect badges.
7. **Paywalls and AI bloat are the current direction of the paid players** (Franz 3-service cap, Rambox multi-login behind Pro, Franz/Rambox/Shift adding AI panels). A free, clean, no-account, no-AI app is the open lane.
8. **Server-dependent config breaks** (Ferdium account-mode outages several times in 2026; Rambox sign-in wall). Local-only config avoids this class of failure entirely — and matches the privacy design.

### 2.3 The differentiator: chat-list, not icon-sidebar

Every competitor uses an icon sidebar. Its real weakness: two Instagram accounts are two identical icons; you must remember which is which, hover for the name, and status (asleep, logged out, muted) is invisible. Rambox 3's expanded sidebar (name + page title + unread) is moving toward Salaar's design — direction proven, but nobody centers it.

Chat-list row (service icon/avatar + account name + service label + unread badge + status) fixes this directly:

- Identity at a glance: "Salaar — Instagram", "Xenover — Facebook" read as names, not guessed icons.
- Status visible: awake/asleep, signed out/checkpoint, muted.
- Sorting by recent activity/unread is possible; icon sidebars never do this.

Honest limit: Beeper-style real chat previews ("Ahmad: kal milte hain…") are not reliably available in a web-wrapper without scraping each service's DOM, which breaks constantly and is a privacy smell. Realistic row preview = unread count + page title + last notification text when captured. That is still far ahead of an icon sidebar.

Fair question recorded from research: Ferdium and Biscuit already do this job free today. Building our own is justified by exactly three things — (1) the chat-list design, (2) aggressive hibernation by default for a light laptop, (3) Salaar's exact services ready-made in a clean simple UI, downloadable by others with local-only privacy. If those three are the point, the foundation is sound.

---

## 3. Design rules (Salaar's, non-negotiable)

- **Bilkul clean theme, AI na lage kuch bhi** (30 Dec 2026): clean, professional, like software a big company ships. No neon, no shine/glow, no gradient-heavy AI look, no emoji anywhere.
- Neutral white / gray / charcoal palette. Light and dark themes, both neutral. Design tokens only (`--surface`, `--text`, `--border`, spacing scale); components never use raw hex.
- UI language: full professional English. No Roman Urdu in the product.
- Front simple, features inside. The main screen is the account list and the open service — nothing else competing for attention. No cards wall, no badges wall, no promotional panels.
- Own identity: borrow structure from competitors (isolated sessions, catalog + custom, hibernation), never their visual identity. Thumbnail test: it must not be mistaken for Rambox/Franz/Ferdium.
- Opens maximized; Windows taskbar must reveal at the bottom edge. Remembers window size/state.
- Settings complete from day one; no empty "coming soon" sections.
- Custom professional dropdowns; no native selects.
- Sentence case labels; buttons say exactly what happens ("Sign out this account", not "Submit"). Same action, same name, whole flow.
- Accessibility floor: text contrast 4.5:1 checked (gray-on-charcoal is the usual failure), status never by colour alone (badge + text/shape), visible focus ring, full keyboard operation of the account list (arrow keys, Ctrl+1..9, Ctrl+K search), account rows at least 24px targets, long names truncate cleanly, `prefers-reduced-motion` respected, animation only transform/opacity.
- Edge states designed first, not patched later: zero accounts, signed-out account, offline, service down, very long account name, 20 accounts.

---

## 4. Layout

```
+--------------------------------------------------------------+
|  [Search accounts...]              [Add account] [Settings]   |
+-------------------+------------------------------------------+
|  (icon) Salaar    |                                          |
|         Instagram |                                          |
|         3 unread  |        Active service page               |
|  (icon) WhatsApp  |        (its own isolated session)        |
|         Personal  |                                          |
|         awake     |                                          |
|  (icon) Xenover   |                                          |
|         Facebook  |                                          |
|         asleep    |                                          |
|  (icon) Claude    |                                          |
|         Work      |                                          |
+-------------------+------------------------------------------+
|  Status line: 2 awake, 5 asleep        [Lock]                |
+--------------------------------------------------------------+
```

- Left column: chat-list of accounts. Each row: service icon, account label (user-named), service name, unread badge (count when known, dot when only "something unread" is known), status (awake / asleep / signed out / muted). Right-click or row menu: Rename, Mute, Keep awake, Reload, Paste login link, Sign out this account, Remove account.
- Right pane: the active account's service page, full height. Only the active service is guaranteed awake (see hibernation).
- Top bar: account search (Ctrl+K), Add account, Settings. Nothing else.
- Bottom status line: how many accounts are awake/asleep (so RAM behaviour is never a mystery), and Lock.
- Sidebar collapsible to icons for narrow windows; rows adapt to the sidebar width, not the window width.
- First run (zero accounts): one calm empty state — "Add your first account" — with the ready-made service list. No tour, no account creation, no sign-up wall.

### First-run path for a new user (downloaded product)

1. Download the Windows installer, run it, app opens maximized to the empty state.
2. Click "Add account", pick a ready-made service (WhatsApp, Instagram, Facebook, X, Claude, Muse, Groq, ChatGPT, Telegram, LinkedIn, Gmail-with-warning, or Custom website).
3. Name the account ("Personal", "Work", "Page") — this name is what makes two accounts of one service tellable apart.
4. The service's own login page opens on the right; the user logs in there themselves. The app never sees the password.
5. Repeat for each account. Same service can be added again for a second account; it gets its own isolated session automatically.

---

## 5. Services

### Phase 1 ready-made list (one-click add)

WhatsApp, Instagram, Facebook, X, Claude, Muse, Groq, ChatGPT, Telegram, LinkedIn, Messenger, YouTube, Gmail (with the honest Google warning below), plus **Custom website** (any https URL, unlimited, free — this is where "baaqi saari services" live).

Each ready-made entry is only a name, icon, start URL, and small per-service settings (keep-awake default, scoped user-agent where needed, badge title pattern). It is not a DOM-scraping "recipe"; that maintenance treadmill is deliberately avoided.

### Login reality per service (must be shown honestly in the app)

- **WhatsApp Web:** generally works with a plain Chrome user-agent for that origin. QR-linked device; limits in section 2.2 apply.
- **Instagram / Facebook / Messenger:** generally work. Expect occasional checkpoints (new-device verification, 2FA) because each account is a brand-new browser profile. Checkpoints are completed manually by the account owner; never bypassed. Auth popups must stay inside the same account session or flows break.
- **X:** works in wrapper-class apps; same checkpoint/session-reset caveats, aggressive anti-automation scoring. Manual use only.
- **Claude:** email magic link or Google. Magic link is the reliable route — and the link must be opened inside the same account session (see Paste login link, section 6), or it lands in the default browser. hCaptcha/Cloudflare checks can loop in embeds; no ad/tracker blocking inside service pages, since blockers break these checks.
- **ChatGPT:** email login preferred; Cloudflare browser-check loops are a documented failure mode; cookies must be allowed.
- **Muse:** sign-in via Meta account (Facebook/Instagram/email/phone), so it inherits Meta checkpoint behaviour. Fresh-session availability from Pakistan is unverified — must be tested in the spike before it is promised as a tile.
- **Groq console:** Google, GitHub, SSO, or email magic link. Magic link + paste-link flow is the reliable route.
- **Google / Gmail / "Continue with Google":** highest risk, cannot be guaranteed in any embedded browser (official policy block + Botguard). Design rule: wherever a service offers a non-Google login (email link, password, GitHub), the app guides the user to that. Gmail is offered with a plain warning, never as a promised feature. "Open in system browser" exists as a fallback, with UI text saying the session will not transfer into the app.
- **General rule:** once a session cookie exists, day-to-day use is usually stable. Risk concentrates at sign-in, and sign-in checks change server-side without notice. No framework and no competitor can guarantee otherwise; the app says so plainly instead of hiding it.

---

## 6. Feature list

### Phase 1 (v1)

Accounts
- Add account: ready-made service or custom https URL (validated: https only, no file:/javascript:).
- Same service multiple times, each fully isolated; user-named labels; drag to reorder; rename anytime.
- Per-account menu: Reload, Mute notifications, Keep awake toggle, Paste login link, Sign out this account (clear session, with confirmation), Remove account (with confirmation).
- Sign out all accounts (Settings), with confirmation.

Chat-list sidebar
- Rows as in section 4; unread badge count or dot; awake/asleep/signed-out/muted status.
- Search accounts (Ctrl+K); switch with Ctrl+1..9 and arrow keys.
- Optional sort: manual order (default) or recent activity first.

Hibernation (the light-laptop feature)
- Only the active account plus up to 1–2 kept-awake accounts (WhatsApp by default opt-in) stay loaded. Others are unloaded after ~5 minutes idle or when the awake cap is exceeded; login survives on disk; click reloads.
- Startup loads only the list and the last-open account — never all accounts.
- Asleep accounts show it in the row; badges for asleep accounts are understood to be stale, and the status line says how many are awake. Honest, visible, no mystery RAM.

Notifications
- Windows toast notifications forwarded from awake accounts, per-account on/off and mute; global quiet toggle.
- Unread detection by page-title parsing + app-badge interception + notification forwarding. No DOM-scraping recipes.
- Taskbar overlay badge with total unread.

Login helpers
- **Paste login link into this account** — for Claude/Groq and any magic-link service. Without this, magic-link logins silently land in the default browser and the app looks broken.
- Popup policy: auth popups open inside the same account session; genuinely external links open in the system browser.

Settings (complete, no empty sections)
- Appearance: light/dark/system theme, sidebar width/collapsed, account row density.
- Behaviour: hibernation idle time, awake cap, start with Windows (default off), open last account on start, external-link behaviour.
- Notifications: global on/off, per-account list, quiet hours.
- Privacy & sessions: list of accounts with local data, per-account clear session, sign out all, PIN lock on/off + auto-lock timing, export/import account list (names/services/order only — never sessions).
- About: version shown in-app, update check, honest privacy statement (local-only, no server), known-limitations page (Google login, checkpoints, asleep badges).

PIN lock
- Optional PIN that locks the app window, auto-lock on minimise/idle. UI copy is honest: "PIN locks the app window; it does not encrypt your sessions." Real protection is the Windows account password/lock screen.

### Later (only after v1 proves itself on Salaar's PC)

- Workspaces/groups (Personal / Work / Pages) — every competitor has them; v1 does not need them. One clean list first.
- Per-account zoom, per-account proxy, custom user-agent per account.
- Split view (two services side by side) — RAM cost must be weighed first.
- Chrome-extension support (partial in Electron; not v1).
- macOS/Linux builds.
- Session export — deliberately not planned. A session export file is a master key to every account. New PC = log in again. That is the safe default.

### Explicit non-features

No automation, no bulk actions, no cookie import/export, no password storage or autofill, no fingerprint/anti-detection tricks, no limit bypass, no AI panel, no cloud sync, no app account, no telemetry.

---

## 7. Technical approach

### Framework decision: Electron for v1

- The core feature — many isolated logins in one window, sidebar + one active service — is exactly what Electron's `WebContentsView` + `persist:` session partitions do natively and stably, and what Ferdium/Rambox already prove in production.
- Tauri was seriously considered (smaller installer via system WebView2). Rejected for v1: per-webview profile isolation on Windows only arrived 28 Nov 2026 (Tauri 2.13 `profileIdentifier`), embedding several webviews in one window is still behind Tauri's `unstable` feature, Windows RAM advantage largely disappears because WebView2 is Chromium too, and it adds Rust/Cargo to an agent-directed solo build. Revisit for v2 if Tauri stabilises multi-webview.
- Honest price of Electron: ~100 MB+ installer, ~250–375 MB installed, and Chromium must be kept updated (stale Chromium = security holes + WhatsApp/Google version walls). Updates via electron-updater against GitHub Releases — free.
- Zero budget throughout: Electron, electron-builder, GitHub Releases hosting. No paid libraries, no paid services.

### Embedding and session isolation

- `WebContentsView` + `BaseWindow` (modern API). Not the `<webview>` tag (Electron docs recommend against it; availability not guaranteed) and not `BrowserView` (deprecated since Electron 30). Not iframes (framing protections + shared session).
- Each account: `partition: 'persist:account-<uuid>'`. Different partition = fully separate cookies, localStorage, IndexedDB, service workers, cache, permission handlers, enforced by Chromium. The default session is never used for a service — that is the classic cookie-leak bug.
- Sidebar is one trusted local view; the active service is another view. Layout by `setBounds` on resize. Child views are destroyed explicitly on close/hibernate (closing the window does not do it automatically).
- Hibernation = destroy the view/renderer; partition data stays on disk; click recreates and reloads. Hiding a view does not free RAM and is not hibernation.
- User-agent: plain Chromium/Chrome string matching the bundled Chromium (remove Electron/app tokens — competitor-standard, and WhatsApp rejects token-carrying UAs). Scoped plain-Chrome UA for WhatsApp origin. No fingerprint spoofing, no client-hints forgery, no auth-flow rewriting — anti-detection tricks are out, on principle and because they backfire.

### Renderer security (non-negotiable, cheap)

- Every service view: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, no preload or a minimal preload exposing only badge/notification callbacks. Remote pages never get Node APIs.
- Shell UI is local files only, strict CSP, no external scripts.
- Permission handlers deny-by-default on **every** partition (Electron grants many permissions by default, opposite of a browser; a handler on one session protects only that session). Notifications allowed per account setting; camera/mic only for accounts that need calls, asked in context.
- Custom service URLs validated (https only). Account names and IPC messages treated as untrusted input and validated in the main process.
- Logs and crash data never contain session tokens or URL query strings; crash reporting default off.

### Where data lives

- Windows: `%APPDATA%\<App>\Partitions\<account-id>\` per account (cookies, storage, cache), plus a small local config (account list, labels, order, settings) saved atomically with merge-on-write so a stale copy cannot overwrite newer state.
- User data lives outside the program folder, so upgrading/reinstalling never deletes sessions. Upgrade steps always state what to replace and what stays untouched.
- Cookie values are encrypted by Chromium with a DPAPI-protected key. Honest limit: DPAPI is tied to the Windows user — any process running as that user can decrypt. It protects against a stolen disk or another Windows user, not against malware or an unlocked laptop. The app states this plainly.
- App's own small secrets (PIN verifier) via Electron `safeStorage` (DPAPI). Whole live partitions cannot practically be encrypted while Chromium needs them readable; PIN is a privacy screen, not encryption (section 6).
- Clear session / remove account: destroy view first, then clear storage data + cache, then delete the partition folder (files are locked while the renderer lives). Verified by re-adding the service and confirming fresh login is asked.

### Notifications and badges

Layered, most robust first: (1) page-title parsing (e.g. "(3) WhatsApp") via main-process title events, no page injection; (2) `navigator.setAppBadge`/favicon-badge interception via minimal preload; (3) `window.Notification` forwarding to Windows toasts. DOM-scraping recipes deliberately skipped — most accurate, most fragile, a maintenance treadmill a solo project loses. Asleep accounts have stale/no badges until woken; disclosed in UI.

### Performance budget (light laptop)

- Awake cap default: active + WhatsApp = 2. Configurable 1–4 with a plain RAM warning.
- Measure before claiming: startup time, account-switch time (p95, not average), RAM with 1/2/3 awake services in Task Manager. Baseline numbers recorded at spike; each release compared against them.
- No telemetry. Local timing only.

---

## 8. Risks and mitigations

| Risk | Reality | Mitigation in design |
|---|---|---|
| Google login blocked | Official policy + Botguard; no framework fixes it | Guide to non-Google login; Gmail warned, not promised; system-browser fallback with honest text |
| Meta/X checkpoints | New profile looks like a new device; occasional ID/2FA checks | Manual completion by owner; auth popups stay in-session; never clear cookies casually; no automation |
| Claude/ChatGPT Cloudflare/hCaptcha loops | Documented in embeds | Email-link login + paste-link flow; no content blocking in service views |
| Muse region/checkpoint unknown | Fresh Pakistan session unverified | Spike test before promising the tile |
| RAM on light laptop | Each awake service 100–300+ MB | Hibernation default ON, awake cap, lazy startup, visible awake count |
| Session theft concentration | One folder = all accounts, no password/2FA needed | Local-only, DPAPI cookie encryption, PIN privacy screen, honest warnings, Windows lock guidance; no session export ever |
| Service layout/login changes | Badges/title patterns break | Generic title parsing, no DOM recipes; per-service settings are small and patchable |
| Stale Chromium | Security holes + version walls | electron-updater + GitHub Releases; update prompt in app |
| Unsigned installer SmartScreen | Zero budget, no signing certificate | Honest install note ("More info → Run anyway"); signing only if Salaar later decides to pay |
| WhatsApp linked-device limits | 4 devices, 14-day phone rule | Stated in WhatsApp add flow; keep-awake opt-in |
| Scope creep into Beeper territory | Unified inbox = unofficial bridges + ban risk | Explicit non-feature; each account opens its real page |

---

## 9. Download, install, and updates (for other users)

- **Installer:** Windows installer built with electron-builder (NSIS), one obvious setup file, installs per-user (no admin needed), desktop + Start menu shortcuts, uninstaller that asks whether to keep or delete local account data (default: keep, with plain wording — deleting means every account must log in again).
- **Hosting:** GitHub Releases (free). Download page can later sit on Xenover Labs; v1 needs only the release link.
- **SmartScreen:** unsigned builds trigger "Windows protected your PC". Install instructions state the two clicks honestly. This is the zero-budget reality; a signing certificate is a later decision for Salaar, never assumed.
- **Updates:** electron-updater checks GitHub Releases; user confirms before install; sessions/settings untouched by updates (data outside program folder). Version number visible in Settings → About and in the status line tooltip, so a screenshot proves which build is running.
- **First run:** empty state → Add account → pick service → name it → log in on the service's own page. No app account, no sign-up, no cloud. Privacy statement one click away, in plain English: your logins stay on this PC; we have no server and cannot see your data.

---

## 10. Build steps (after Salaar approves this structure)

Method per Salaar's rules: research (done) → structure (this document) → spike → build → his PC verdict decides done. No instant delivery.

1. **Spike (half a day, throwaway shell, his laptop, his real accounts):** 3 isolated partitions; WhatsApp QR link + send/receive + image upload; Instagram/Facebook login + checkpoint behaviour + session survives restart; Claude + Groq via magic link with paste-link flow; X login; Muse login (region unknown); one "Continue with Google" attempt to see the real failure mode; hibernate/wake cycle with login intact; RAM measured with 1/2/3 awake. Pass/fail written down per service before full build.
2. **Shell + account list:** window (maximized, taskbar reveal, remembered state), chat-list sidebar, add/remove/rename/reorder accounts, custom URL validation, settings skeleton with complete sections.
3. **Service views + isolation:** WebContentsView management, per-partition setup function (permissions, popup policy, downloads, UA), awake cap + hibernation + status line.
4. **Login helpers:** paste login link, auth-popup-in-session, external-link-to-system-browser, signed-out detection in rows.
5. **Notifications/badges:** title parsing, badge interception, toast forwarding, per-account mute, taskbar overlay.
6. **Privacy/security pass:** PIN lock, clear-session/remove verification, sign-out-all, account-list export/import, log redaction, renderer hardening audit against the security-review checklist.
7. **Packaging:** electron-builder NSIS installer, version in filename and in-app, extract-and-run test from a clean folder exactly as a user would, one-click launcher path verified, upgrade steps written.
8. **QA like the user:** full regression checklist (front simple, clean theme, English-only sweep, no emoji sweep, settings screenshots, empty state, 20-account list, long names, offline, signed-out), screenshots of every settings section and the empty first screen, then a 5-minute test script for Salaar with pass/fail signs. His screenshot outranks any test report. GUI items that cannot be verified headless (real window, QR scan, checkpoints) are named as untested, never claimed done.

Regression checklist lives beside the project from day one; every correction Salaar gives is added the same day and the whole list runs before each new version.

---

## 11. Decisions needed from Salaar before build

1. Approve this structure, or change what is wrong in it.
2. Spike first (recommended) or straight to build? Research strongly recommends the spike: Google/Claude/Muse login behaviour and real RAM on his laptop are unknowns no document can settle.
3. Phase 1 service list: is the ready-made list right (WhatsApp, Instagram, Facebook, X, Claude, Muse, Groq, ChatGPT, Telegram, LinkedIn, Messenger, YouTube, Gmail-with-warning, Custom)? Anything to add or remove?
4. Awake cap default: active + WhatsApp only (lightest), or active + 2?
5. PIN lock in v1, or later?
6. Name: working title stays until he chooses. No name list will be made; one strong suggestion when he asks, collision-checked.
