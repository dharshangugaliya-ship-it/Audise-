// AUDISE MV3 Background Service Worker
// Routes messages between the AUDISE PWA tab and an open authenticated ChatGPT tab.

const CHATGPT_URL_PATTERN = 'https://chatgpt.com/*';

async function findChatGPTTab() {
  const tabs = await chrome.tabs.query({ url: CHATGPT_URL_PATTERN });
  if (!tabs.length) return null;
  const active = tabs.find((t) => t.active) || tabs[0];
  return active;
}

async function pingChatGPTTab(tabId) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, { type: 'AUDISE_CHECK_SESSION' }, (response) => {
      if (chrome.runtime.lastError || !response) {
        resolve({ reachable: false, authenticated: false });
        return;
      }
      resolve(response);
    });
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === 'AUDISE_PING') {
    (async () => {
      const tab = await findChatGPTTab();
      if (!tab || !tab.id) {
        sendResponse({
          extensionVersion: chrome.runtime.getManifest().version,
          tabOpen: false,
          authenticated: false,
          reachable: false,
        });
        return;
      }
      const status = await pingChatGPTTab(tab.id);
      sendResponse({
        extensionVersion: chrome.runtime.getManifest().version,
        tabOpen: true,
        ...status,
      });
    })();
    return true;
  }

  if (message.type === 'AUDISE_OPEN_TAB') {
    (async () => {
      const tab = await findChatGPTTab();
      if (tab && tab.id) {
        await chrome.tabs.update(tab.id, { active: true });
        if (tab.windowId) await chrome.windows.update(tab.windowId, { focused: true });
        sendResponse({ opened: true, reused: true });
        return;
      }
      await chrome.tabs.create({ url: 'https://chatgpt.com/' });
      sendResponse({ opened: true, reused: false });
    })();
    return true;
  }

  if (message.type === 'AUDISE_SEND_PROMPT') {
    (async () => {
      const tab = await findChatGPTTab();
      if (!tab || !tab.id) {
        sendResponse({
          error: 'No open ChatGPT tab found. Open https://chatgpt.com and sign in first.',
        });
        return;
      }
      chrome.tabs.sendMessage(
        tab.id,
        {
          type: 'AUDISE_RUN_PROMPT',
          requestId: message.requestId,
          prompt: message.payload?.prompt || '',
          externalConversationId: message.payload?.externalConversationId,
          sourceTabId: sender.tab?.id,
        },
        (result) => {
          if (chrome.runtime.lastError) {
            sendResponse({
              error: 'Could not reach the ChatGPT tab content script. Reload the ChatGPT tab and try again.',
            });
            return;
          }
          sendResponse(result);
        }
      );
    })();
    return true;
  }

  if (message.type === 'AUDISE_STREAM_FORWARD' && message.sourceTabId) {
    chrome.tabs.sendMessage(message.sourceTabId, {
      type: 'AUDISE_RESPONSE_STREAM',
      requestId: message.requestId,
      payload: { partialText: message.partialText },
    });
    return false;
  }

  return false;
});
