import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackupPayload, validateBackupPayload } from './backup';
import { DEFAULT_SETTINGS } from '../types';

test('createBackupPayload and validateBackupPayload round-trip cleanly', () => {
  const payload = createBackupPayload({
    conversations: [
      {
        id: 'c1',
        title: 'Test chat',
        createdAt: '2026-12-18T00:00:00.000Z',
        updatedAt: '2026-12-18T00:00:00.000Z',
        source: 'manual-import',
        messages: [
          {
            id: 'm1',
            role: 'user',
            content: 'Hello',
            createdAt: '2026-12-18T00:00:00.000Z',
            source: 'manual-import',
          },
        ],
      },
    ],
    notes: [],
    readingProgress: [],
    queuedPrompts: [],
    settings: DEFAULT_SETTINGS,
  });

  const validated = validateBackupPayload(JSON.stringify(payload));
  assert.equal(validated.valid, true);
  assert.equal(validated.payload?.conversations.length, 1);
  assert.equal(validated.payload?.conversations[0].id, 'c1');
});

test('validateBackupPayload rejects invalid JSON and foreign files', () => {
  assert.equal(validateBackupPayload('{bad').valid, false);
  assert.equal(validateBackupPayload(JSON.stringify({ app: 'OTHER', schemaVersion: 1 })).valid, false);
  assert.equal(
    validateBackupPayload(JSON.stringify({ app: 'AUDISE', schemaVersion: 99, conversations: [] })).valid,
    false
  );
});
