// Content script injected on allowed AUDISE origins (v0.2.0).
if (!window.__AUDISE_APP_BRIDGE_LOADED__) {
  window.__AUDISE_APP_BRIDGE_LOADED__ = true;

  const APP_SOURCE = 'AUDISE_APP';
  const EXT_SOURCE = 'AUDISE_EXTENSION';

  function postToApp(type, requestId, payload) {
    window.postMessage(
      {
        source: EXT_SOURCE,
        type,
        requestId,
        payload,
      },
      window.location.origin
    );
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    if (event.origin !== window.location.origin) return;

    const data = event.data;
    if (!data || data.source !== APP_SOURCE || !data.type) return;

    const { type, requestId, payload } = data;

    if (type === 'AUDISE_PING') {
      chrome.runtime.sendMessage({ type: 'AUDISE_PING' }, (res) => {
        if (chrome.runtime.lastError || !res) {
          postToApp('AUDISE_ERROR', requestId, { message: 'Extension service worker unavailable.' });
          return;
        }
        postToApp('AUDISE_PONG', requestId, res);
      });
      return;
    }

    if (type === 'AUDISE_OPEN_TAB') {
      chrome.runtime.sendMessage({ type: 'AUDISE_OPEN_TAB' }, (res) => {
        if (chrome.runtime.lastError) {
          postToApp('AUDISE_ERROR', requestId, { message: 'Could not open ChatGPT tab.' });
          return;
        }
        postToApp('AUDISE_TAB_OPENED', requestId, res || {});
      });
      return;
    }

    if (type === 'AUDISE_SEND_PROMPT') {
      chrome.runtime.sendMessage(
        { type: 'AUDISE_SEND_PROMPT', requestId, payload },
        (res) => {
          if (chrome.runtime.lastError || !res) {
            postToApp('AUDISE_ERROR', requestId, { message: 'Failed to communicate with extension.' });
            return;
          }
          if (res.error) {
            postToApp('AUDISE_ERROR', requestId, { message: res.error });
            return;
          }
          postToApp('AUDISE_RESPONSE_COMPLETE', requestId, res);
        }
      );
    }
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message && message.type === 'AUDISE_RESPONSE_STREAM') {
      postToApp('AUDISE_RESPONSE_STREAM', message.requestId, message.payload || {});
    }
  });
}
