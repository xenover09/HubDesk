# Testing HubDesk 0.1.0 on a Windows PC

This build is the spike from docs/PLAN.md: it proves sign-in behaviour and
memory use on a real PC before the full build continues. Nothing here is
"done" until these checks pass on the PC where it will be used.

## Start it

1. Install Node.js if it is not installed (free, from nodejs.org).
2. Open the project folder, then run `npm install` once, then `npm start`.
3. The app should open large, with a clean empty state: "Add your first
   account". No emoji, no neon, plain white/gray.

## Checks, in order

Write down pass or fail for each, with a screenshot of any failure.

1. **WhatsApp** — Add account, WhatsApp, name it. Scan the QR code with your
   phone. Send and receive a message. Send an image.
2. **Instagram** — Add and sign in. Note any verification check and whether
   completing it manually works.
3. **Facebook** — Add and sign in. Same note as Instagram.
4. **Claude** — Add, request the email sign-in link, copy the link from your
   email, then use the account menu (three dots) → "Paste login link".
   It must sign in inside the app, not in your system browser.
5. **Groq** — Same email-link test as Claude.
6. **X** — Add and sign in. Note any verification check.
7. **Muse** — Add and try to sign in. This one is unverified from Pakistan;
   note exactly what happens.
8. **Google sign-in** — In any service, try "Continue with Google" once and
   note the exact failure message, if it fails. This is expected to fail in
   many cases; the point is to see the real behaviour.
9. **Restart** — Close the app completely and open it again. Every account
   should still be signed in, with no new QR scan or password.
10. **Sleep and wake** — Open several accounts one by one. The status line at
    the bottom should show at most 2 awake. Clicking a sleeping account
    should wake it, still signed in.
11. **Memory** — With WhatsApp plus one other account awake, open Task
    Manager and note HubDesk memory use. Note it again with the awake cap
    raised to 4 in Settings and four accounts opened.
12. **Second account of one service** — Add Instagram again with a different
    name and sign in to a different account. Switching between the two must
    not mix them up.
13. **Sign out** — Account menu → "Sign out this account". That account must
    ask for sign-in again; the others must stay signed in.
14. **Settings** — Open Settings and check every section: Appearance,
    Behaviour, Notifications, Privacy and sessions, About. Theme light/dark
    must both look clean.

## What a failure means

A service failing to sign in here does not automatically kill the product.
The plan already expects Google sign-in to be unreliable and checkpoints to
happen. What matters is which services work, which need the email-link route,
and how much memory the awake accounts use on this laptop. Those results
decide the next build step.

## Version 0.2.0 checks (after the first PC test)

1. The existing Muse account opens muse.ai by itself (no re-adding).
   The first page is Meta's sign-in (Continue with Facebook / Instagram /
   mobile number or email) — that is the normal Muse sign-in.
2. The three-dot account menu opens fully, nothing cut off, in both the
   full list and icons-only mode.
3. Every account shows its service icon (WhatsApp, Facebook, X, Muse,
   Claude, and the rest), in the list, icons-only mode and Add account.
4. Drag the divider between the list and the page: the list resizes live,
   drags to icons only, and remembers its state after restart.
   Double-click the divider or press Ctrl+B to switch icons only on/off.
5. Zoom: top-bar minus/plus and Ctrl + / Ctrl - / Ctrl 0 zoom only the
   open account page. Set WhatsApp to 125%, switch away and back, restart
   the app — the zoom is remembered per account.
6. Look and feel: buttons, rows and menus in light and dark theme.
   Does it look like real professional software now?

## Version 0.3.0 checks (categories)

1. Existing accounts appear grouped by service with a count on each group
   (for example WhatsApp 2, Muse 2). Nothing needed re-adding, and
   sign-ins are still there.
2. The Muse icon check from this version was superseded in 0.3.1 (bear icon).
3. Click a group header: the group folds shut; click again to open it.
   Restart the app — the folded state is remembered.
4. New category button (top of the list): make a category such as Work.
   Move an account into it from its three-dot menu (Move to category) or
   by dragging it onto the category header.
5. Each service shows one Main pill, on its first account. Use the menu
   (Make main ... account) to change it, then check the group order.
6. Icons-only mode (Ctrl+B): group icons show the account count, and the
   main account has a small dot.
7. Search still finds accounts inside folded groups and categories.


## Version 0.3.1 checks (plus button, bear icon, Settings)

1. There is no Add account button in the top bar. The + next to the
   Accounts heading opens Add account. In icons-only mode (Ctrl+B) the +
   is at the top and New category is the folder icon under it; both work.
2. The Muse icon is the small bear in the list, the Muse group header,
   Add account and Settings > Notifications.
3. Settings opens with sections on the left: Appearance, Behaviour,
   Notifications, Downloads, Privacy and sessions, About. No section is
   empty, and every dropdown is the app's own, not a Windows select.
4. Behaviour: set "Account that opens on start" to one named account,
   restart, and that account opens. Set it to "No account", restart, and
   the app starts blank. Set "When I close the window" to tray, close the
   window, and the app stays in the tray; open it from the tray icon and
   quit from the tray menu.
5. Notifications: turn WhatsApp off and the others on; WhatsApp stays
   silent while another service can still notify.
6. Appearance: set default zoom to 125%, add a new account and it opens
   at 125%. "Apply to all accounts" sets every account to 125%.
7. Downloads: choose a folder, download a file from an account, and it
   lands there. Download the same file again and it is saved as
   "name (1)" instead of overwriting. Turn on ask-where-to-save and the
   save dialog appears.
8. Spellcheck off removes the red underlines while typing. Hardware
   acceleration off takes effect after a restart.
9. Privacy: Clear cache keeps every sign-in. Reset settings returns
   defaults and keeps accounts and sign-ins.

## Version 0.4.0 checks (flat list, extensions, proxy)

1. Existing accounts appear in one flat list. There are no automatic
   WhatsApp/Muse/etc. category headings and no category logos. Sign-ins
   are still there.
2. New category: make one with your own name, for example Work. Only the
   name shows, with a count. Move an account into it from its menu or by
   dragging it onto the category name. Rename it, fold it, restart, then
   delete it: its accounts return to the main list, nothing is deleted.
3. Extensions button is in the top bar next to the zoom controls. Add an
   unpacked extension folder (containing manifest.json), switch it off and
   on, then remove it. A folder without manifest.json shows a clear error.
4. Urban VPN / Browsec: the Extensions panel itself says they cannot work
   here because `chrome.proxy` is not supported. If you add one anyway, it
   is flagged with that warning. Do not expect it to change your IP.
5. Proxy: account menu -> Proxy settings. Enter a proxy you trust (type,
   host, port), press Test proxy and note the exit IP, then Save. Only that
   account is routed; another account still shows your normal connection.
   Remove the proxy (No proxy) and the account goes direct again.
6. Icons-only mode (Ctrl+B): a category shows its first letter and count,
   accounts show their service icons.
7. GitHub: Add account shows GitHub with its icon. Add it, sign in on
   github.com, complete two-factor if asked, open a repository, restart
   the app and check you are still signed in. Note if a passkey prompt
   fails; authenticator codes are the reliable route here.

## Version 0.4.1 checks (no top strip, logo, zoom corner, VPN panel)

1. No old strip on top: no menu bar above the app. The window
   minimise/maximise/close buttons sit inside the top bar at the right,
   and dragging the top bar moves the window. Maximised, the Windows
   taskbar still appears at the bottom edge.
2. The HD logo shows to the left of the HubDesk name, clean at small size.
3. The sidebar show/hide icon is inside the sidebar at the right, above
   New category. It still collapses to icons only (also Ctrl+B), and the
   collapsed rail shows +, the sidebar icon, then the folder icon.
4. Zoom is in the bottom-right corner, not at the top. Minus, percent and
   plus zoom only the open account page; percent resets to 100%.
5. VPN button in the top bar: pick an account, write your own country or
   place name, enter a proxy you trust, Test proxy, turn it on and Save.
   The VPN button shows a green dot while the open account is routed.
   Turn it off in the same panel: the account goes direct and the proxy
   settings stay saved for one click back on.
6. Urban VPN / Browsec: the VPN panel itself says they cannot be added
   because chrome.proxy is not supported. Nothing in the app claims
   otherwise.

## Version 0.4.2 checks (Extensions in Settings, Proxy label, list zoom)

1. With no extensions added, the top bar shows only Proxy and Settings at
   the right corner. No Extensions button.
2. Settings > Extensions: add an unpacked extension folder. The
   Extensions button now appears in the top bar, on the left of Proxy.
   Remove the last extension and the button disappears again.
3. Everywhere the old VPN wording is gone: the top-bar button says Proxy,
   the panel title says Proxy, the on/off switch says Proxy on/off, the
   account line says "Proxy on", and the account menu says Proxy. A proxy
   saved in an older version is still on. (Urban VPN / Browsec are still
   named in the honest warning that they cannot route traffic here.)
4. Bottom left, the List zoom minus/percent/plus changes only the account
   list size (80% to 140%); percent resets to 100%. The Page zoom at the
   bottom right does not move, and list zoom survives a restart.
5. Sidebar top line is one clean row: Accounts with +, New category in
   the middle, sidebar show/hide icon at the right. Icons-only mode shows
   +, folder, sidebar icon in that order.
6. Window buttons still sit cleanly in the top bar at the right, with
   Proxy and Settings clear of them, maximised and windowed.

## Version 0.4.3 checks (Muse bear icon)

1. The Muse account in the list shows the soft bear logo, clear at list
   size, with rounded corners like the other service icons.
2. Add account grid, Settings > Notifications and icons-only mode all
   show the same bear icon for Muse.
3. Nothing else changed from 0.4.2: layout, Proxy label, Extensions in
   Settings, List/Page zoom and saved accounts all behave as before.

## Version 0.5.0 checks (fast, tight security, installer)

1. Installer: double-click HubDesk-Setup-0.5.0.exe. SmartScreen may warn
   (not code-signed): More info > Run anyway. Install, desktop and
   Start-menu shortcuts appear with the desk logo, app opens after finish.
2. Existing accounts and sign-ins are still there after installing over
   the source-build version. Uninstall from Windows Settings, reinstall,
   accounts/sign-ins are still there (app data is kept on uninstall).
3. Launch HubDesk twice: the second launch focuses the running window,
   no duplicate copy loads accounts again.
4. Sidebar logo is the desk with app icons, no boxes underneath, clear
   at small size. Tray and shortcut icons match.
5. Switch between accounts repeatedly and watch Task Manager: awake
   count stays at the cap, memory does not keep growing each wake.
6. Paste login link: a link for a different site is refused with a clear
   message; the service's own emailed link still works.
7. Add a custom website with a password in the address
   (https://user:pass@example.com) or a private address
   (https://192.168.1.1): both are refused.
8. Download a file: it lands with a safe name and never overwrites.

## Version 0.5.1 checks (Linux blank window)

1. Linux AppImage and .deb open to the account list, not a blank white
   window, on a Wayland session and on an X11 session.
2. Settings > About shows Version 0.5.1. Existing accounts, categories,
   settings and sign-ins carry over from 0.5.0.
3. If the interface cannot load, HubDesk retries once in safe graphics
   mode, then shows a clear error with the log file path. It never sits
   on a silent blank window.
