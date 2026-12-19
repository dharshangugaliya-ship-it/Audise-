import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveConversationTitle, evaluateConnectivity } from './connectivity';

const now = '2026-12-18T00:00:00.000Z';

test('evaluateConnectivity always forces offline mode when browser is offline', () => {
  const result = evaluateConnectivity(false, {
    code: 'connected',
    providerName: 'ChatGPT',
    lastCheckedAt: now,
    detail: 'Cached connected state',
  });
  assert.equal(result.code, 'offline');
  assert.equal(result.canSubmitLive, false);
  assert.equal(result.isOffline, true);
});

test('evaluateConnectivity allows live submission only when online and extension connected', () => {
  const connected = evaluateConnectivity(true, {
    code: 'connected',
    providerName: 'ChatGPT',
    lastCheckedAt: now,
    detail: 'Ready',
  });
  assert.equal(connected.canSubmitLive, true);

  const authReq = evaluateConnectivity(true, {
    code: 'auth_required',
    providerName: 'ChatGPT',
    lastCheckedAt: now,
    detail: 'Sign in needed',
  });
  assert.equal(authReq.canSubmitLive, false);
  assert.equal(authReq.label, 'Sign in to ChatGPT');
});

test('deriveConversationTitle truncates long prompts cleanly', () => {
  assert.equal(deriveConversationTitle('   '), 'Untitled Conversation');
  assert.equal(deriveConversationTitle('Short title'), 'Short title');
  const long = 'Explain how IndexedDB schema migrations work across PWA updates safely without losing user records';
  const title = deriveConversationTitle(long);
  assert.ok(title.endsWith('...'));
  assert.ok(title.length <= 52);
});
