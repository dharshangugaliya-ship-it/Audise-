// AUDISE Floating Quick-Ask & Friendly Math Solver Widget (v0.3.0)
// Injects a small, non-intrusive floating "A" symbol on Chrome/Edge webpage tabs.
// Uses closed/isolated Shadow DOM so webpage CSS never breaks the widget or vice versa.
// NOTE: Browser extensions float over Chrome/Edge webpages — not over separate native Windows apps.
(function () {
  if (window.__AUDISE_WIDGET_LOADED__) return;
  if (window.top !== window) return;
  const hostName = window.location.hostname || '';
  // Skip inside ChatGPT itself and inside the AUDISE PWA (which already has its own floating button)
  if (
    hostName.endsWith('chatgpt.com') ||
    hostName.endsWith('chat.openai.com') ||
    document.title.toUpperCase().includes('AUDISE')
  ) {
    return;
  }
  window.__AUDISE_WIDGET_LOADED__ = true;

  const host = document.createElement('div');
  host.id = 'audise-floating-shortcut-root';
  host.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483646;font-family:system-ui,-apple-system,sans-serif;';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    * { box-sizing: border-box; }
    .fab {
      width: 48px; height: 48px; border-radius: 9999px; border: 1px solid rgba(255,255,255,0.2);
      background: #2563EB; color: #FFFFFF; font-size: 18px; font-weight: 700;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.35); transition: transform 140ms ease, background 140ms ease;
    }
    .fab:hover { background: #1D4ED8; transform: translateY(-1px); }
    .panel {
      width: 340px; max-width: calc(100vw - 32px); border-radius: 14px;
      background: #0E141B; color: #F1F5F9; border: 1px solid #1E293B;
      box-shadow: 0 20px 50px rgba(0,0,0,0.45); overflow: hidden; margin-bottom: 10px;
    }
    .header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 14px; border-bottom: 1px solid #1E293B; font-size: 13px; font-weight: 600;
    }
    .icon-btn {
      background: transparent; border: 0; color: #94A3B8; cursor: pointer;
      font-size: 16px; line-height: 1; padding: 2px 6px; border-radius: 6px;
    }
    .icon-btn:hover { background: #1E293B; color: #F8FAFC; }
    .body { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
    .modes { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; background: #0B0F14; padding: 3px; border-radius: 8px; }
    .mode-btn {
      border: 0; background: transparent; color: #94A3B8; font-size: 11px; font-weight: 600;
      padding: 6px; border-radius: 6px; cursor: pointer;
    }
    .mode-btn.active { background: #1E293B; color: #F8FAFC; }
    textarea {
      width: 100%; min-height: 76px; resize: vertical; border-radius: 8px;
      border: 1px solid #334155; background: #121821; color: #F8FAFC;
      padding: 9px 10px; font-size: 12px; line-height: 1.45; font-family: inherit;
    }
    textarea:focus { outline: none; border-color: #3B82F6; }
    .actions { display: flex; gap: 6px; justify-content: flex-end; }
    .btn {
      border: 0; border-radius: 7px; padding: 7px 12px; font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .btn-primary { background: #2563EB; color: #fff; }
    .btn-primary:hover { background: #1D4ED8; }
    .btn-primary:disabled { opacity: 0.5; cursor: default; }
    .btn-ghost { background: #1E293B; color: #E2E8F0; }
    .btn-ghost:hover { background: #334155; }
    .answer {
      max-height: 220px; overflow-y: auto; border-radius: 8px; padding: 10px;
      background: #121821; border: 1px solid #1E293B; font-size: 12px; line-height: 1.55;
      white-space: pre-wrap; color: #E2E8F0;
    }
    .status { font-size: 11px; color: #94A3B8; }
    .hidden { display: none; }
  `;
  shadow.appendChild(style);

  const panel = document.createElement('div');
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="header">
      <span>AUDISE Quick Ask</span>
      <div>
        <button class="icon-btn" id="hide-widget" title="Hide symbol on this page">−</button>
        <button class="icon-btn" id="close-panel" title="Close box">×</button>
      </div>
    </div>
    <div class="body">
      <div class="modes">
        <button class="mode-btn active" id="mode-math" type="button">Math solver</button>
        <button class="mode-btn" id="mode-friendly" type="button">Friendly</button>
      </div>
      <textarea id="question" placeholder="Type a math problem or question..."></textarea>
      <div class="actions">
        <button class="btn btn-ghost hidden" id="speak-btn" type="button">Read aloud</button>
        <button class="btn btn-ghost hidden" id="stop-btn" type="button">Stop</button>
        <button class="btn btn-primary" id="ask-btn" type="button">Ask &amp; explain</button>
      </div>
      <div class="status" id="status">Explains step by step in warm, everyday language.</div>
      <div class="answer hidden" id="answer"></div>
    </div>
  `;

  const fab = document.createElement('button');
  fab.className = 'fab';
  fab.type = 'button';
  fab.title = 'AUDISE Quick Ask & Math Solver';
  fab.setAttribute('aria-label', 'Open AUDISE Quick Ask');
  fab.textContent = 'A';

  shadow.appendChild(panel);
  shadow.appendChild(fab);
  document.documentElement.appendChild(host);

  let mode = 'math-tutor';
  let lastAnswer = '';

  const modeMathBtn = shadow.getElementById('mode-math');
  const modeFriendlyBtn = shadow.getElementById('mode-friendly');
  const questionEl = shadow.getElementById('question');
  const askBtn = shadow.getElementById('ask-btn');
  const speakBtn = shadow.getElementById('speak-btn');
  const stopBtn = shadow.getElementById('stop-btn');
  const statusEl = shadow.getElementById('status');
  const answerEl = shadow.getElementById('answer');

  function humanizeForSpeech(text) {
    return text
      .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1 over $2')
      .replace(/\\sqrt\s*\{([^{}]+)\}/g, 'the square root of $1')
      .replace(/\\(?:times|cdot)/g, ' times ')
      .replace(/\\div/g, ' divided by ')
      .replace(/\\pm/g, ' plus or minus ')
      .replace(/\\pi\b/g, ' pi ')
      .replace(/\\\[|\\\]|\\\(|\\\)|\$\$/g, ' ')
      .replace(/([A-Za-z0-9)])\^2(?![0-9])/g, '$1 squared')
      .replace(/([A-Za-z0-9)])\^3(?![0-9])/g, '$1 cubed')
      .replace(/×/g, ' times ')
      .replace(/÷/g, ' divided by ')
      .replace(/≠/g, ' is not equal to ')
      .replace(/≤/g, ' is less than or equal to ')
      .replace(/≥/g, ' is greater than or equal to ')
      .replace(/≈/g, ' is approximately ')
      .replace(/√([A-Za-z0-9]+)/g, 'the square root of $1')
      .replace(/[*`#]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildPrompt(raw) {
    if (mode === 'math-tutor') {
      return [
        'Please act like a warm, patient human math tutor talking to a friend.',
        'Solve and fully explain this question in plain, conversational English.',
        'Explain why each step makes sense, write math smoothly in words so it sounds natural out loud (no backslashes or dollar signs), and end with a friendly summary of the final answer.',
        '',
        'Question: ' + raw,
      ].join('\n');
    }
    return [
      'Please explain this like a friendly, thoughtful human talking to a friend.',
      'Use clear everyday language, simple analogies where helpful, and natural conversational flow without raw formatting symbols.',
      '',
      'Question: ' + raw,
    ].join('\n');
  }

  fab.addEventListener('click', () => {
    panel.classList.toggle('hidden');
    if (!panel.classList.contains('hidden')) {
      questionEl.focus();
    }
  });
  shadow.getElementById('close-panel').addEventListener('click', () => {
    panel.classList.add('hidden');
  });
  shadow.getElementById('hide-widget').addEventListener('click', () => {
    host.remove();
  });

  modeMathBtn.addEventListener('click', () => {
    mode = 'math-tutor';
    modeMathBtn.classList.add('active');
    modeFriendlyBtn.classList.remove('active');
  });
  modeFriendlyBtn.addEventListener('click', () => {
    mode = 'friendly';
    modeFriendlyBtn.classList.add('active');
    modeMathBtn.classList.remove('active');
  });

  speakBtn.addEventListener('click', () => {
    if (!lastAnswer || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(humanizeForSpeech(lastAnswer));
    const voices = window.speechSynthesis.getVoices();
    const localVoice = voices.find((v) => v.localService);
    if (localVoice) u.voice = localVoice;
    window.speechSynthesis.speak(u);
  });
  stopBtn.addEventListener('click', () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  });

  askBtn.addEventListener('click', () => {
    const raw = (questionEl.value || '').trim();
    if (!raw) return;
    askBtn.disabled = true;
    statusEl.textContent = 'Sending to your connected ChatGPT tab...';
    answerEl.classList.add('hidden');
    speakBtn.classList.add('hidden');
    stopBtn.classList.add('hidden');

    chrome.runtime.sendMessage(
      {
        type: 'AUDISE_SEND_PROMPT',
        requestId: 'widget-' + Date.now(),
        payload: { prompt: buildPrompt(raw) },
      },
      (res) => {
        askBtn.disabled = false;
        if (chrome.runtime.lastError || !res) {
          statusEl.textContent = 'Could not reach the extension worker. Reload this tab and try again.';
          return;
        }
        if (res.error) {
          statusEl.textContent = res.error;
          return;
        }
        lastAnswer = res.responseText || '';
        answerEl.textContent = lastAnswer;
        answerEl.classList.remove('hidden');
        speakBtn.classList.remove('hidden');
        stopBtn.classList.remove('hidden');
        statusEl.textContent = 'Ready — click Read aloud for a friendly spoken explanation.';
      }
    );
  });
})();
