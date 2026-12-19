import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptWithContext, summarizeContextStats } from './contextBuilder';

test('buildPromptWithContext returns exact prompt when no context attached', () => {
  assert.equal(buildPromptWithContext('  Explain closures.  '), 'Explain closures.');
});

test('buildPromptWithContext wraps programming errors clearly in code fences', () => {
  const formatted = buildPromptWithContext('Why does this fail?', {
    kind: 'code-error',
    label: 'TypeScript error',
    sourceName: 'src/app.ts',
    content: 'TS2322: Type string is not assignable to type number.',
  });
  assert.ok(formatted.includes('Context (TypeScript error):'));
  assert.ok(formatted.includes('Source: src/app.ts'));
  assert.ok(formatted.includes('```\nTS2322: Type string is not assignable to type number.\n```'));
});

test('summarizeContextStats counts characters, lines, and words accurately', () => {
  assert.deepEqual(summarizeContextStats('one two\nthree'), {
    chars: 13,
    lines: 2,
    words: 3,
  });
  assert.deepEqual(summarizeContextStats('   '), {
    chars: 0,
    lines: 0,
    words: 0,
  });
});
