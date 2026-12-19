const statusEl = document.getElementById('status');
const openBtn = document.getElementById('open-btn');

chrome.runtime.sendMessage({ type: 'AUDISE_PING' }, (res) => {
  if (chrome.runtime.lastError || !res) {
    statusEl.textContent = 'Extension worker unavailable.';
    return;
  }
  if (!res.tabOpen) {
    statusEl.textContent = 'No ChatGPT tab open. Click below to launch it.';
    return;
  }
  if (!res.authenticated) {
    statusEl.textContent = 'ChatGPT tab is open, but sign-in is required.';
    return;
  }
  statusEl.textContent = 'Connected to signed-in ChatGPT tab.';
});

openBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'AUDISE_OPEN_TAB' });
});
