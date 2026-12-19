# AUDISE Setup & Troubleshooting Guide

This guide explains how to deploy, install, update, and troubleshoot AUDISE on Windows 10 without needing programming experience.

## 1. Publishing to GitHub Pages (Automatic Updates)

1. Push this repository to GitHub (with default branch `main`).
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment**, select **GitHub Actions** as the source.
4. Every push to `main` automatically runs type checks, unit tests, builds the production PWA with the correct repository subpath, verifies the manifest and service worker, and deploys to:
   `https://<your-username>.github.io/<repository-name>/`

## 2. Installing on Windows 10 (Chrome or Edge)

1. Open the deployed GitHub Pages URL in **Microsoft Edge** or **Google Chrome**.
2. Click the **Install** button in the AUDISE top bar (or the install icon inside the browser's address bar).
3. AUDISE opens in its own standalone window and can be pinned to the Start Menu or Taskbar.
4. **No `.exe` or `.msi` installer is required.**

## 3. Verifying Offline Mode

1. Visit the installed AUDISE app once while online so essential assets are cached.
2. Disconnect Wi-Fi or turn on Airplane Mode.
3. Launch AUDISE again. You can:
   - Read all previously saved conversations.
   - Search local history and manage notes.
   - Listen using any **Local** Windows voice (like Microsoft David, Zira, or Mark).
   - Queue new questions safely in the Outbox.
4. Live ChatGPT requests are disabled while offline; AUDISE never fabricates answers.

## 4. Receiving Updates Without Losing Data

When a new version is deployed:

1. AUDISE checks quietly in the background while online.
2. A subtle banner appears offering **Update now** — it never interrupts active reading unexpectedly.
3. All saved conversations, notes, reading progress, and preferences live in **IndexedDB**, separate from app files, so updates keep your data intact.
4. Use **Settings → Export JSON backup** anytime for an extra copy on your computer.

## 5. Connecting Your ChatGPT Session

1. Load the optional companion extension from the `extension/` folder (see `extension/README.md`).
2. Sign in to `https://chatgpt.com` normally in Chrome or Edge.
3. AUDISE never asks for your ChatGPT password or OpenAI API key.
4. If the extension is unavailable, use **Paste ChatGPT response** (or **Split Mode**) to capture real ChatGPT replies verbatim into your offline reading library.

## 6. Honest Platform Limitations

A pure Progressive Web Application running in Chrome/Edge **cannot**:

- Register Windows-wide global hotkeys while other apps are focused.
- Live inside the Windows system tray or float permanently above other desktop windows.
- Embed `https://chatgpt.com` inside an internal iframe (ChatGPT blocks embedding for account security).
- Silently read your screen, clipboard, or other apps.

Future native Windows helpers and approved agent workflows can be layered on separately without replacing this lightweight core.

## 7. Troubleshooting

- **No voices work offline**: Open **Settings → Speech voice** and choose one listed under **Local — Works Offline**. Microsoft Edge on Windows 10 exposes built-in Windows desktop voices.
- **GitHub Pages shows a blank page**: Ensure **Settings → Pages → Source** is set to **GitHub Actions** and the workflow in `.github/workflows/deploy.yml` completed cleanly.
- **ChatGPT extension says "not connected"**: Confirm the extension is enabled in `chrome://extensions` or `edge://extensions`, reload the AUDISE tab, and check that `https://chatgpt.com` is open in the same browser profile.
