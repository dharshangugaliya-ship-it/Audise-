// AUDISE MV3 Background Service Worker (v0.2.0)
// Routes messages between the AUDISE PWA tab and an open authenticated ChatGPT tab,
// auto-injecting content scripts if a tab was opened before the extension loaded.

const CHATGPT_URL_PATTERNS = ['https://chatgpt.com/*', 'https://chat.openai.com/*'];

async function findChatGPTTab() {
  const tabs = await chrome.tabs.query({ url: CHATGPT_URL_PATTERNS });
  if (!tabs.length) return null;
  return tabs.find((t) => t.active) || tabs[0];
}

async function ensureChatGPTScriptInjected(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content-chatgpt.js'],
    });
    return true;
  } catch {
    return false;
  }
}

function sendTabMessage(tabId, message) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError || !response) {
        resolve(null);
        return;
      }
      resolve(response);
    });
  });
}

async function pingChatGPTTab(tabId) {
  let response = await sendTabMessage(tabId, { type: 'AUDISE_CHECK_SESSION' });
  if (!response) {
    // Tab was likely already open before extension install — inject and retry once
    await ensureChatGPTScriptInjected(tabId);
    await new Promise((r) => setTimeout(r, 150));
    response = await sendTabMessage(tabId, { type: 'AUDISE_CHECK_SESSION' });
  }
  if (!response) {
    return {
      reachable: false,
      authenticated: false,
      detail: 'ChatGPT tab is open, but AUDISE could not inspect it. Refresh the ChatGPT tab once and click Recheck.',
    };
  }
  return response;
}

// Automatically inject content-audise.js into already-open AUDISE tabs on install/update
chrome.runtime.onInstalled.addListener(async () => {
  try {
    const audiseTabs = await chrome.tabs.query({
      url: ['http://localhost:3000/*', 'https://*.github.io/*', 'https://*.run.app/*'],
    });
    for (const tab of audiseTabs) {
      if (!tab.id) continue;
      chrome.scripting
        .executeScript({ target: { tabId: tab.id }, files: ['content-audise.js'] })
        .catch(() => {});
    }
  } catch {
    // Ignore restricted tabs
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === 'AUDISE_PING') {
    (async () => {
      const version = chrome.runtime.getManifest().version;
      const tab = await findChatGPTTab();
      if (!tab || !tab.id) {
        sendResponse({
          extensionVersion: version,
          tabOpen: false,
          authenticated: false,
          reachable: false,
          detail: 'Extension v' + version + ' is active, but no ChatGPT tab is open yet. Click "Focus real ChatGPT tab" to open https://chatgpt.com.',
        });
        return;
      }
      const status = await pingChatGPTTab(tab.id);
      sendResponse({
        extensionVersion: version,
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
      await pingChatGPTTab(tab.id);
      const result = await sendTabMessage(tab.id, {
        type: 'AUDISE_RUN_PROMPT',
        requestId: message.requestId,
        prompt: message.payload?.prompt || '',
        externalConversationId: message.payload?.externalConversationId,
        sourceTabId: sender.tab?.id,
      });
      if (!result) {
        sendResponse({
          error: 'Could not reach the ChatGPT tab. Refresh the ChatGPT tab and try again.',
        });
        return;
      }
      sendResponse(result);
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
