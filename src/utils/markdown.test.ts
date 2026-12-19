import test from 'node:test';
import assert from 'node:assert/strict';
import { extractHeading, isSafeUrl, parseInlineMarkdown } from './markdown';

test('isSafeUrl rejects javascript and data protocols', () => {
  assert.equal(isSafeUrl('https://chatgpt.com'), true);
  assert.equal(isSafeUrl('http://localhost:3000'), true);
  assert.equal(isSafeUrl('mailto:user@example.com'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('parseInlineMarkdown tokenizes bold, italic, code, and safe links', () => {
  const tokens = parseInlineMarkdown(
    'Use **AUDISE** with `IndexedDB` and *local* [guide](https://example.com) plus [bad](javascript:alert(1)).'
  );
  assert.equal(tokens[1].type, 'bold');
  assert.equal(tokens[1].content, 'AUDISE');
  assert.equal(tokens[3].type, 'code');
  assert.equal(tokens[3].content, 'IndexedDB');
  assert.equal(tokens[5].type, 'italic');
  assert.equal(tokens[5].content, 'local');
  assert.equal(tokens[7].type, 'link');
  assert.equal(tokens[7].href, 'https://example.com');
  assert.equal(tokens[9].type, 'text');
  assert.equal(tokens[9].content, '[bad](javascript:alert(1))');
});

test('extractHeading returns heading level and text', () => {
  assert.deepEqual(extractHeading('## Architecture'), { level: 2, text: 'Architecture' });
  assert.equal(extractHeading('Normal paragraph'), null);
});
