<p align="center"><img src="src/logo.png" alt="HubDesk logo" width="120"></p>

<h1 align="center">HubDesk</h1>

<p align="center"><strong>All your web accounts in one clean desktop app.</strong></p>

<p align="center">Developed by <strong>Xenover</strong> · <a href="https://xenoverlabs.vercel.app/software/hubdesk.html">Xenover Labs</a></p>

---

WhatsApp, Instagram, Facebook, X, Claude, Muse, Groq, ChatGPT, Telegram,
LinkedIn, Messenger, GitHub, YouTube, Gmail and any other https website —
each account signed in once, listed on the left like a chat list, opened on
the right. The same service can be added more than once; every account is
fully separate.

> HubDesk is a working name, not the final product name.

## Download

**[Download for Windows](https://github.com/xenover09/HubDesk/releases/download/v0.5.0/HubDesk-Setup-0.5.0.exe)**
— version 0.5.0, 112 MB, Windows 10/11.

**[Download for Linux](https://github.com/xenover09/HubDesk/releases/download/v0.5.0/HubDesk-0.5.0-linux-x86_64.AppImage)**
— version 0.5.0, AppImage for most 64-bit Linux distributions. Make it
executable, then run it:

```text
chmod +x HubDesk-0.5.0-linux-x86_64.AppImage
./HubDesk-0.5.0-linux-x86_64.AppImage
```

Ubuntu and Debian users can install the
**[.deb package](https://github.com/xenover09/HubDesk/releases/download/v0.5.0/HubDesk-0.5.0-linux-amd64.deb)**
instead.

The installer installs per user (no admin rights needed), adds desktop and
Start-menu shortcuts, and includes an uninstaller. Uninstalling keeps your
accounts and sign-ins, so reinstalling picks up where you left off.

The installer is not code-signed yet, so Windows SmartScreen may show
"Windows protected your PC" on first run. Choose **More info**, then
**Run anyway** — only for a copy you downloaded from Xenover Labs.

## Features

- **Many accounts, one list.** Accounts sit in a clean chat-style list.
  Make your own categories with your own names and move accounts into them.
- **Separate sessions.** Each account runs in its own isolated browser
  session, so two Instagram accounts or two WhatsApp numbers never mix.
- **Light on memory.** Only the account you are using, plus one kept awake
  (WhatsApp by default), stay loaded. The rest sleep and wake on click;
  their sign-in is kept. The status line shows how many are awake.
- **Paste login link.** Services that email a sign-in link (Claude, Groq)
  work through "Paste login link" on the account menu, so the link opens
  inside the right account instead of your system browser.
- **Per-account proxy.** HTTP, HTTPS, SOCKS5 or SOCKS4, host and port only,
  with a Test proxy button that shows the exit IP. No proxy login is stored.
- **Extensions.** Add an unpacked extension folder from Settings, switch it
  on or off, or remove it. Honest limit: Electron supports only part of the
  Chrome extension APIs and `chrome.proxy` is not supported, so VPN
  extensions such as Urban VPN and Browsec cannot route traffic in this app
  and are not bundled — the per-account proxy is the working route.
- **Clean, professional interface.** Light and dark themes, a resizable
  account list that collapses to icons, per-account page zoom, complete
  Settings, and no clutter.

## Privacy and security

- **No server.** There is no backend where logins, cookies or account data
  are sent. Nothing to sign up for, no app account, no cloud sync, no
  telemetry.
- **Everything stays on your PC.** Each account's session lives only in
  this app's folder on your computer.
- **The app never sees your password.** You sign in on each service's own
  page. The app does not read, store, autofill or transmit credentials.
- **Hardened shell.** Only the app's own window may use its internal
  actions; camera, microphone and notifications are allowed only on the
  account's own site or a known sign-in host; pasted sign-in links must
  belong to that account's site; addresses with a password baked in or
  pointing at the local/private network are refused; download file names
  from sites are sanitised; bad certificates are never waved through.
- **Honest limit:** anyone who can use your unlocked computer account can
  use your signed-in accounts, exactly like a browser profile. Lock your
  PC when you step away.

There is no automation, no bulk actions, no cookie import/export, no
password storage, no anti-detection tricks and no limit bypass. One person,
their own accounts, manual use.

## Known limits

- Google sign-in often does not work inside apps like this; Google blocks
  it by policy. Where a service offers email sign-in, use that. Gmail is
  offered with this warning, not as a promise.
- Some services ask for a verification check on first sign-in, because each
  account here is a brand-new browser profile. Complete it manually; it is
  never bypassed.
- WhatsApp Web is a linked device: maximum 4 linked devices per number,
  and your phone must open WhatsApp at least once every 14 days.
- Sleeping accounts cannot show new unread counts until they are opened.

## Run from source (development)

Requires Node.js. On Windows, double-click `START-HUBDESK.bat` — it installs
what is needed the first time and then opens the app. Or run it manually:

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

Build the Linux AppImage and .deb package:

```text
npm run dist:linux
```

## Documentation

- [docs/PLAN.md](docs/PLAN.md) — research and structure document.
- [docs/TESTING.md](docs/TESTING.md) — what to test, step by step.

## Status

Version 0.5.0 is the current release: fast (single instance, coalesced
updates, hibernation), tight security (see above), the desk logo, the
Windows installer, and Linux AppImage/.deb packages. Existing accounts, categories, settings, sign-ins,
extensions and proxies carry over between versions.

## License

HubDesk is open-source software released under the [MIT License](LICENSE).

## Code signing policy

Windows releases of HubDesk are built from the source code in this public
repository by the automated GitHub Actions workflow in
`.github/workflows/build-windows.yml`. Only artifacts produced by that
workflow from a tagged release of this repository are submitted for code
signing; locally built binaries are never signed. Every signing request is
manually approved before release.

Team roles:

- Authors, reviewers and approvers: [@xenover09](https://github.com/xenover09)
  (repository owner and maintainer). Changes proposed by non-committers are
  reviewed by the maintainer before merging.

Privacy: this program will not transfer any information to other networked
systems unless specifically requested by the user or the person installing
or operating it. There is no server, no telemetry and no app account; each
account session stays on the user's own computer, and the user signs in on
each service's own page.

Code signing for HubDesk has been requested from the SignPath Foundation
free open-source program. Once approved, this section will state: "Free code
signing provided by SignPath.io, certificate by SignPath Foundation". Until
then, the Windows installer is unsigned and SmartScreen may warn on first
run (choose **More info**, then **Run anyway**, only for a copy downloaded
from Xenover Labs or this repository).

---

<p align="center">Developed by <strong>Xenover</strong> · <a href="https://xenoverlabs.vercel.app">xenoverlabs.vercel.app</a></p>
