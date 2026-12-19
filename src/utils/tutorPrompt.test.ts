import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStyledPrompt, humanizeMathForSpeech } from './tutorPrompt';

test('buildStyledPrompt returns exact text for direct mode', () => {
  assert.equal(buildStyledPrompt('  What is 2+2?  ', 'direct'), 'What is 2+2?');
});

test('buildStyledPrompt wraps math-tutor prompts with friendly conversational guidance', () => {
  const prompt = buildStyledPrompt('Solve 2x + 5 = 15', 'math-tutor');
  assert.ok(prompt.includes('warm, patient human math tutor'));
  assert.ok(prompt.includes('Solve 2x + 5 = 15'));
});

test('humanizeMathForSpeech converts LaTeX and math symbols into spoken English', () => {
  assert.equal(
    humanizeMathForSpeech('If $x^2 + 3 = 12$, then $\\sqrt{9} = 3$.'),
    'If x squared plus 3 equals 12, then the square root of 9 equals 3.'
  );
  assert.equal(
    humanizeMathForSpeech('\\frac{3}{4} × 8 ÷ 2 = 3'),
    '3 over 4 times 8 divided by 2 equals 3'
  );
  assert.equal(
    humanizeMathForSpeech('π ≈ 3.14 and x ≠ 0'),
    'pi is approximately 3.14 and x is not equal to 0'
  );
});
