// Content script for https://chatgpt.com/* and https://chat.openai.com/* (v0.2.0)
// Guard against duplicate injection when programmatically executed by background.js
if (!window.__AUDISE_CHATGPT_LOADED__) {
  window.__AUDISE_CHATGPT_LOADED__ = true;

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function getPromptInput() {
    const candidates = [
      '#prompt-textarea',
      'div.ProseMirror[contenteditable="true"]',
      'div[contenteditable="true"][data-placeholder]',
      'form textarea',
      'form [contenteditable="true"]',
      'textarea[placeholder*="Message"]',
      'textarea[placeholder*="Ask"]',
    ];
    for (const selector of candidates) {
      const nodes = Array.from(document.querySelectorAll(selector));
      const visible = nodes.find(isVisible);
      if (visible) return visible;
    }
    return null;
  }

  function getStopButton() {
    return (
      document.querySelector('button[data-testid="stop-button"]') ||
      document.querySelector('button[aria-label*="Stop generating"]') ||
      document.querySelector('button[aria-label*="Stop streaming"]') ||
      document.querySelector('button[aria-label*="Stop"]')
    );
  }

  function getSendButton() {
    return (
      document.querySelector('button[data-testid="send-button"]') ||
      document.querySelector('button[data-testid="composer-submit-button"]') ||
      document.querySelector('button[aria-label*="Send prompt"]') ||
      document.querySelector('button[aria-label*="Send message"]') ||
      document.querySelector('form button[type="submit"]')
    );
  }

  function getAssistantMessages() {
    return Array.from(
      document.querySelectorAll('[data-message-author-role="assistant"]')
    );
  }

  function inspectSession() {
    const loginButton = Array.from(
      document.querySelectorAll('button[data-testid="login-button"], a[href*="/auth/login"]')
    ).find(isVisible);

    const input = getPromptInput();

    if (loginButton && !input) {
      return {
        reachable: true,
        authenticated: false,
        detail: 'ChatGPT is showing the sign-in screen. Sign in inside your browser tab first.',
      };
    }

    if (!input) {
      return {
        reachable: true,
        authenticated: false,
        detail: 'ChatGPT is open, but no message box was detected yet. Finish loading the page or sign in.',
      };
    }

    return {
      reachable: true,
      authenticated: true,
      detail: 'Authenticated ChatGPT tab is ready.',
    };
  }

  function setInputText(el, text) {
    if (el.tagName === 'TEXTAREA') {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value'
      )?.set;
      if (setter) setter.call(el, text);
      else el.value = text;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    el.focus();
    const selection = window.getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(el);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    const inserted = document.execCommand('insertText', false, text);
    if (!inserted) {
      el.textContent = text;
    }
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
  }

  function waitForCompleteResponse(previousCount, requestId, sourceTabId) {
    return new Promise((resolve) => {
      let lastText = '';
      let stableTicks = 0;
      const startedAt = Date.now();
      const MAX_WAIT_MS = 110000;

      const timer = setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const assistants = getAssistantMessages();
        const hasNew = assistants.length > previousCount;
        const stopVisible = Boolean(getStopButton());

        if (hasNew) {
          const latest = assistants[assistants.length - 1];
          const currentText = (latest.innerText || '').trim();
          if (currentText && currentText !== lastText) {
            lastText = currentText;
            stableTicks = 0;
            if (sourceTabId) {
              chrome.runtime.sendMessage({
                type: 'AUDISE_STREAM_FORWARD',
                sourceTabId,
                requestId,
                partialText: currentText,
              });
            }
          } else if (currentText && !stopVisible) {
            stableTicks += 1;
          }

          if (currentText && !stopVisible && stableTicks >= 3) {
            clearInterval(timer);
            resolve({
              responseText: currentText,
              incomplete: false,
              externalConversationId: window.location.pathname.includes('/c/')
                ? window.location.pathname.split('/c/')[1]?.split('/')[0]
                : undefined,
            });
            return;
          }
        }

        if (elapsed > MAX_WAIT_MS) {
          clearInterval(timer);
          if (lastText) {
            resolve({
              responseText: lastText,
              incomplete: true,
              warning: 'Response timed out before completion confirmed; text may be incomplete.',
            });
          } else {
            resolve({
              error: 'Timed out waiting for ChatGPT to start responding. Verify the tab is signed in and ready.',
            });
          }
        }
      }, 600);
    });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return false;

    if (message.type === 'AUDISE_CHECK_SESSION') {
      sendResponse(inspectSession());
      return true;
    }

    if (message.type === 'AUDISE_RUN_PROMPT') {
      (async () => {
        const session = inspectSession();
        if (!session.authenticated) {
          sendResponse({ error: session.detail });
          return;
        }

        const input = getPromptInput();
        if (!input) {
          sendResponse({ error: 'ChatGPT prompt box could not be found. Check if the page layout changed.' });
          return;
        }

        if (getStopButton()) {
          sendResponse({ error: 'ChatGPT is still generating a previous response. Wait until it completes.' });
          return;
        }

        const previousCount = getAssistantMessages().length;
        setInputText(input, message.prompt);

        await new Promise((r) => setTimeout(r, 250));
        const sendBtn = getSendButton();
        if (sendBtn && !sendBtn.disabled) {
          sendBtn.click();
        } else {
          input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
        }

        const result = await waitForCompleteResponse(
          previousCount,
          message.requestId,
          message.sourceTabId
        );
        sendResponse(result);
      })();
      return true;
    }

    return false;
  });
}
