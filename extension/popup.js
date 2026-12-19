const statusEl = document.getElementById('status');
const openBtn = document.getElementById('open-btn');

chrome.runtime.sendMessage({ type: 'AUDISE_PING' }, (res) => {
  if (chrome.runtime.lastError || !res) {
    statusEl.textContent = 'Extension worker unavailable. Reload the extension in chrome://extensions.';
    return;
  }
  statusEl.textContent = res.detail || (res.authenticated ? 'Connected to signed-in ChatGPT tab.' : 'Not connected yet.');
});

openBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'AUDISE_OPEN_TAB' });
});
