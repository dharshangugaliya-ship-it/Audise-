# AUDISE Browser Extension (Chrome / Edge MV3)

This optional companion extension lets the AUDISE PWA communicate with your existing signed-in `https://chatgpt.com` browser tab without passwords or OpenAI API keys.

## Important Honest Limitations

- This uses standard browser DOM interaction on the ChatGPT website. It is **not** an official OpenAI API integration.
- If OpenAI changes ChatGPT's webpage layout, selectors inside `content-chatgpt.js` may need updating.
- Chrome or Edge must remain open with a signed-in ChatGPT tab for live prompts to work.
- When the extension is unloaded or the browser is offline, AUDISE stays usable offline and saves questions to your local Outbox rather than inventing replies.

## How to Load Locally (Windows 10)

1. Open Chrome (`chrome://extensions`) or Edge (`edge://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select this `extension/` folder.
4. Open `https://chatgpt.com` in a browser tab and sign in normally.
5. Open your deployed AUDISE PWA and click **Recheck** in Split Mode or the top bar status button.

## Pre-Release Validation Checklist

Before relying on live automation:

1. Verify `AUDISE_PING` returns `authenticated: true` with your signed-in tab.
2. Confirm a short test prompt inserts verbatim and submits exactly once.
3. Confirm streaming text updates appear and complete responses finish cleanly.
4. Verify no truncation occurs on longer multi-paragraph responses.
5. Test signing out of ChatGPT and confirm AUDISE displays **Sign in to ChatGPT**.
