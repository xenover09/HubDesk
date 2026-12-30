# SignPath Foundation application — prepared answers

Apply at https://signpath.org/apply (form is on SignPath's site; the
maintainer submits it personally). Copy-paste answers:

- **Project name:** HubDesk
- **Project description:** HubDesk is a free, open-source desktop app that
  keeps all of a user's web accounts (WhatsApp, Instagram, Facebook, X,
  Muse, GitHub and any other https website) in one clean chat-style list.
  Each account runs in its own isolated browser session, everything stays
  on the user's own PC, there is no server, no telemetry and no app
  account. Developed by Xenover.
- **Repository URL:** https://github.com/xenover09/HubDesk
- **License:** MIT (OSI-approved) — see LICENSE in the repository root.
- **Download / release page:** https://github.com/xenover09/HubDesk/releases
  and https://xenoverlabs.vercel.app/software/hubdesk.html
- **Build system:** GitHub Actions
  (`.github/workflows/build-windows.yml`, windows-latest runner, builds the
  NSIS installer from the tagged source and uploads it as an artifact).
- **Team roles:** Authors, reviewers and approvers — @xenover09
  (repository owner and maintainer).
- **Code signing policy:** see the "Code signing policy" section in
  README.md.

## Before submitting — maintainer checklist

1. Push LICENSE, README, package.json and the workflow to GitHub first.
2. Enable multi-factor authentication (MFA) on the GitHub account
   (SignPath requires MFA for every team member on GitHub and SignPath).
3. Run the "Build Windows installer" workflow once on GitHub so a
   successful automated build is visible.
4. Submit the form at https://signpath.org/apply.

## Honest expectations

- Acceptance is SignPath Foundation's decision alone; there is no right to
  a certificate and no appeal. For downloadable executable programs they
  require a verifiable project reputation, so a brand-new project may be
  asked to build usage/reputation first.
- Review typically takes days to a few weeks.
- Even after signing starts, a new certificate has little SmartScreen
  reputation at first, so warnings may still appear until enough users
  download the signed installer. Signing removes the "unknown publisher"
  problem first; the warning fades as reputation builds.
- Every release needs manual approval of the signing request.
