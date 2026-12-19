// Content script for https://chatgpt.com/*
// IMPORTANT: Website DOM selectors can change when OpenAI updates ChatGPT's web UI.
// Always detect failures honestly rather than returning partial or fabricated output.

function getPromptInput() {
  return (
    document.querySelector('#prompt-textarea') ||
    document.querySelector('textarea[placeholder*="Message"]') ||
    document.querySelector('[contenteditable="true"][id*="prompt"]')
  );
}

function getStopButton() {
  return (
    document.querySelector('button[data-testid="stop-button"]') ||
    document.querySelector('button[aria-label*="Stop"]')
  );
}

function getSendButton() {
  return (
    document.querySelector('button[data-testid="send-button"]') ||
    document.querySelector('button[aria-label*="Send"]')
  );
}

function getAssistantMessages() {
  return Array.from(
    document.querySelectorAll('[data-message-author-role="assistant"]')
  );
}

function isAuthenticatedSession() {
  const loginButton = document.querySelector('button[data-testid="login-button"]');
  if (loginButton) return false;
  return Boolean(getPromptInput());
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
  document.execCommand('selectAll', false, null);
  document.execCommand('insertText', false, text);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function waitForCompleteResponse(previousCount, requestId, sourceTabId) {
  return new Promise((resolve) => {
    let lastText = '';
    let stableTicks = 0;
    let startedAt = Date.now();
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
    sendResponse({
      reachable: true,
      authenticated: isAuthenticatedSession(),
    });
    return true;
  }

  if (message.type === 'AUDISE_RUN_PROMPT') {
    (async () => {
      if (!isAuthenticatedSession()) {
        sendResponse({ error: 'Please sign in to ChatGPT in your open tab first.' });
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

      await new Promise((r) => setTimeout(r, 150));
      const sendBtn = getSendButton();
      if (sendBtn && !sendBtn.disabled) {
        sendBtn.click();
      } else {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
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
