import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanTextForSpeech,
  computeReadingProgress,
  findAdjacentSentenceIndex,
  segmentResponseForReading,
  splitParagraphIntoSentences,
} from './sentences';

test('cleanTextForSpeech removes markdown syntax without losing prose', () => {
  const input = '## Hello **AUDISE** — see `npm run build` and [docs](https://example.com).';
  assert.equal(
    cleanTextForSpeech(input),
    'Hello AUDISE — see npm run build and docs.'
  );
});

test('splitParagraphIntoSentences preserves abbreviations and splits real sentences', () => {
  const text = 'Dr. Smith checked v2.1 today. It worked cleanly! Ready for release?';
  const result = splitParagraphIntoSentences(text);
  assert.equal(result.length, 3);
  assert.equal(result[0], 'Dr. Smith checked v2.1 today.');
  assert.equal(result[1], 'It worked cleanly!');
  assert.equal(result[2], 'Ready for release?');
});

test('segmentResponseForReading isolates fenced code blocks and keeps original text intact', () => {
  const md = [
    '# Setup',
    '',
    'First sentence. Second sentence.',
    '',
    '```ts',
    'const x = 1;',
    'console.log(x);',
    '```',
    '',
    'Done.',
  ].join('\n');

  const segments = segmentResponseForReading('msg-1', md);
  assert.equal(segments.length, 5);
  assert.equal(segments[0].speechText, 'Setup');
  assert.equal(segments[1].text, 'First sentence.');
  assert.equal(segments[2].text, 'Second sentence.');
  assert.equal(segments[3].isCodeBlock, true);
  assert.equal(segments[3].language, 'ts');
  assert.equal(segments[3].text, 'const x = 1;\nconsole.log(x);');
  assert.equal(segments[4].text, 'Done.');
});

test('findAdjacentSentenceIndex skips code blocks when requested', () => {
  const md = 'Intro.\n\n```js\nconst a = 1;\n```\n\nOutro.';
  const segs = segmentResponseForReading('m2', md);
  assert.equal(findAdjacentSentenceIndex(segs, 0, 1, true), 2);
  assert.equal(findAdjacentSentenceIndex(segs, 0, 1, false), 1);
  assert.equal(findAdjacentSentenceIndex(segs, 2, -1, true), 0);
  assert.equal(findAdjacentSentenceIndex(segs, 2, 1, true), -1);
});

test('computeReadingProgress returns bounded integer percentages', () => {
  assert.equal(computeReadingProgress(-1, 5), 0);
  assert.equal(computeReadingProgress(0, 0), 0);
  assert.equal(computeReadingProgress(0, 4), 25);
  assert.equal(computeReadingProgress(3, 4), 100);
});
