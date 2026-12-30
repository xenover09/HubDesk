<p align="center"><img src="src/logo.png" alt="HubDesk logo" width="120"></p>

# HubDesk

All your web accounts in one clean desktop app.

WhatsApp, Instagram, Facebook, X, Claude, Muse, Groq, ChatGPT, Telegram,
LinkedIn, Messenger, GitHub, YouTube, Gmail and any other https website — each account
signed in once, listed on the left like a chat list, opened on the right.
The same service can be added more than once; every account is fully separate.

> HubDesk is a working name, not the final product name. This repository is
> private while the product is being built and tested.

## Privacy

- **No server.** There is no backend where logins, cookies or account data are
  sent. Nothing to sign up for, no app account, no cloud sync.
- **Everything stays on your PC.** Each account's session lives only in this
  app's folder on your computer.
- **The app never sees your password.** You sign in on each service's own page.
  The app does not read, store, autofill or transmit credentials.
- **Honest limit:** anyone who can use your unlocked Windows account can use
  your signed-in accounts, exactly like a browser profile. Lock your PC when
  you step away.

There is no automation, no bulk actions, no cookie import/export, no password
storage, no anti-detection tricks and no limit bypass. One person, their own
accounts, manual use.

## How it works

- Each account runs in its own isolated browser session, so two Instagram
  accounts or two WhatsApp numbers never mix.
- Only the account you are using, plus one kept awake (WhatsApp by default),
  stay loaded. The rest go to sleep to save memory; their sign-in is kept and
  clicking one wakes it. The status line always shows how many are awake.
- Services that email a sign-in link (Claude, Groq) are supported through
  "Paste login link" on the account menu, so the link opens inside the right
  account instead of your system browser.

## Known limits

- Google sign-in often does not work inside apps like this; Google blocks it
  by policy. Where a service offers email sign-in, use that. Gmail is offered
  with this warning, not as a promise.
- Some services ask for a verification check on first sign-in, because each
  account here is a brand-new browser profile. Complete it manually; it is
  never bypassed.
- WhatsApp Web is a linked device: maximum 4 linked devices per number, and
  your phone must open WhatsApp at least once every 14 days.
- Sleeping accounts cannot show new unread counts until they are opened.

## Run it (development)

Requires Node.js. Everything used is free and open source.

On Windows, double-click `START-HUBDESK.bat`. It installs what is needed the
first time and then opens the app. Or run it manually:

```text
npm install
npm start
```

Run the tests:

```text
npm test
```

Build the Windows installer:

```text
npm run dist
```

The installer is unsigned, so Windows SmartScreen will show
"Windows protected your PC" on first run. Choose "More info", then
"Run anyway". A signing certificate costs money and is a later decision.

## Status

Version 0.3.1 moves Add account to a + button next to the Accounts heading
(the top-bar button is gone; in icons-only mode the + stays at the top and
New category becomes a folder icon), and the Muse icon is the small bear.
Settings now has section navigation (Appearance, Behaviour, Notifications,
Downloads, Privacy and sessions, About) and new working options: which
account opens on start (last used, none, or one chosen account), keep
running in the tray when the window closes, start minimised, notifications
per service, default page zoom for new accounts (with apply-to-all),
download folder with ask-where-to-save and never-overwrite file names,
spellcheck on/off, hardware acceleration on/off (restart needed), unread
taskbar badge on/off, clear cache without signing out, open the app data
folder, and reset settings to defaults. Existing accounts, categories,
sign-ins and settings carry over.

Version 0.3.0 groups the account list: accounts sit under their service
(WhatsApp accounts together, Muse accounts together, and so on) with the
count shown on each group, groups fold shut and remember it, and you can
make your own categories (Work, Personal) and move accounts into them from
the account menu or by dragging. Each service has one main account, marked
with a Main pill and shown first in its group; the account menu can change
which one is main. Existing
accounts move into their service groups automatically — nothing to re-add.

Version 0.2.0 fixes what the first real-PC test (0.1.0) showed: the Muse
service now opens muse.ai (it wrongly opened meta.ai; saved Muse accounts
are corrected automatically), the account menu can no longer be cut off by
the service pane, every service has its real icon, the account list can be
drag-resized or collapsed to icons only (drag the divider, double-click it,
or Ctrl+B), each account page has its own zoom (top-bar controls or
Ctrl + / Ctrl - / Ctrl 0, remembered per account), and the whole interface
was polished to a clean professional standard in light and dark themes.
Real sign-in behaviour and memory use still have to be verified on a real
Windows PC with real accounts before this is called done.

The full research and structure document is in [docs/PLAN.md](docs/PLAN.md).
What to test, step by step, is in [docs/TESTING.md](docs/TESTING.md).

Version 0.4.0 removes automatic categories: accounts sit in one flat list
until the user makes a category with their own name and moves accounts into
it. A category is only that name, never a logo; each account still shows its
service icon. It also adds an Extensions button next to the zoom controls:
add an unpacked extension folder like Chrome developer mode, switch it on or
off, or remove it. Honest limit: Electron supports only part of the Chrome
extension APIs and `chrome.proxy` is not supported, so VPN extensions such
as Urban VPN and Browsec cannot route traffic in this app and are not
bundled. Instead, every account has Proxy settings on its menu (HTTP, HTTPS,
SOCKS5 or SOCKS4, host and port only, no login stored) with a Test proxy
button that shows the exit IP. Existing accounts, user categories, sign-ins
and settings carry over; old automatic service groups simply become the flat
list. GitHub is also a service now (github.com, its own icon, in the Add
account grid); sign in on GitHub\u2019s own page, two-factor codes work,
passkeys may not.

Version 0.4.1 removes the old strip on top: there is no menu bar, and the
window minimise/maximise/close buttons sit inside the app's own top bar.
The HD logo sits to the left of the HubDesk name. The sidebar show/hide
icon moved into the sidebar, at the right above New category. Page zoom
moved to the bottom-right corner. A VPN button in the top bar opens the
VPN panel: pick an account, name the country or place yourself, enter a
proxy you trust, and turn it on or off with one click; turning it off
keeps the settings saved. Urban VPN and Browsec still cannot be added,
for the chrome.proxy reason above; the VPN panel says so plainly and the
proxy route is the working one. Existing accounts, categories, settings
and sign-ins carry over, and proxies saved before this version stay on.

Version 0.4.2 tidies the layout. Extensions are managed in Settings
(Settings > Extensions); once at least one extension is added, an
Extensions button appears in the top bar on the left of the Proxy button,
and it disappears again when the last extension is removed. The old VPN
button and panel are now called Proxy everywhere, because a proxy is what
you add; saved proxies stay on exactly as before. Proxy and Settings sit
together at the right corner of the top bar. The sidebar has one clean
line: Accounts with its + button, then New category, then the sidebar
show/hide icon. The account list has its own zoom at the bottom left
(labelled List, 80% to 140%, also in Settings > Appearance); page zoom
stays at the bottom right (labelled Page) and the two never affect each
other. Existing accounts, categories, settings, sign-ins, extensions and
proxies carry over.

Version 0.4.3 changes only the Muse service icon: it is now the soft
bear logo, shown in the account list, the Add account grid, Settings >
Notifications and icons-only mode. The image is a local file
(src/muse-icon.png), never loaded from a server. Everything else is
exactly as in 0.4.2, and existing accounts, categories, settings,
sign-ins, extensions and proxies carry over.

Version 0.5.0 is the fast, tight-security and installer release. The desk
logo (a desk with a bunch of app icons above it, no boxes underneath)
replaces the HD logo in the sidebar, window, tray and installer. Speed:
one copy of the app only (a second launch focuses the running one),
account-page title changes no longer re-render the whole list each time,
session handlers are registered once per account instead of stacking on
every wake, and settings/zoom saves are coalesced instead of writing the
whole file on every click. Security: only the local shell window may use
the app's internal actions, camera/microphone/notifications are allowed
only on the account's own site or a known sign-in host, pasted sign-in
links must belong to that account's site, addresses with a password baked
in or pointing at the local/private network are refused, download file
names from sites are sanitised, import and extension files are size
capped, bad certificates are never waved through, and the packaged build
has Electron fuses set (no RunAsNode, no NODE_OPTIONS, no inspect
arguments, asar integrity validation, app loads only from asar). Cookie
encryption fuse is deliberately left off: it is one-way, and running the
source build afterwards would corrupt the cookie store and sign every
account out. The honest limit stays: anyone who can use your unlocked
Windows account can use your signed-in accounts, like a browser profile.
Lock your PC. The Windows installer (HubDesk-Setup-0.5.0.exe) installs per
user with desktop and Start-menu shortcuts and an uninstaller; uninstalling
keeps your accounts and sign-ins, so reinstalling picks up where you left
off. The installer is not code-signed (that costs money), so Windows
SmartScreen may warn on first run: choose "More info" then "Run anyway"
only for a copy you got from Salaar himself. Existing accounts,
categories, settings, sign-ins, extensions and proxies carry over.
