import type { SentenceSegment } from '../types';
import { humanizeMathForSpeech } from './tutorPrompt';

/**
 * Strips markdown formatting markers and humanizes math notation solely for
 * spoken TTS output. Never mutates the original stored response text.
 */
export function cleanTextForSpeech(input: string): string {
  const stripped = input
    // Inline code backticks: keep inner identifier readable
    .replace(/`([^`]+)`/g, '$1')
    // Links: [label](url) -> label
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:)[^)]+\)/g, '$1')
    // Bold / italic markers
    .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/___([^_]+)___/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(^|\s)_([^_]+)_(?=\s|$|[.,!?;:])/g, '$1$2')
    // Heading prefixes and blockquote carets
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    // List bullet symbols
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    // Collapse excess whitespace
    .replace(/\s+/g, ' ')
    .trim();

  return humanizeMathForSpeech(stripped);
}

const ABBREVIATIONS = new Set([
  'mr.', 'mrs.', 'ms.', 'dr.', 'prof.', 'sr.', 'jr.', 'st.',
  'e.g.', 'i.e.', 'etc.', 'vs.', 'approx.', 'fig.', 'no.', 'v.'
]);

/**
 * Splits a single prose paragraph into readable sentences while avoiding
 * false breaks on common abbreviations, decimal numbers, and version strings.
 */
export function splitParagraphIntoSentences(paragraph: string): string[] {
  const trimmed = paragraph.trim();
  if (!trimmed) return [];

  const result: string[] = [];
  let current = '';

  const tokens = trimmed.split(/(\s+)/);
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    current += token;

    if (/^\s+$/.test(token)) continue;

    const cleanToken = token.replace(/["')\]*]+$/, '');
    const lowerToken = cleanToken.toLowerCase();
    const endsSentence = /[.!?]$/.test(cleanToken);

    if (!endsSentence) continue;
    if (ABBREVIATIONS.has(lowerToken)) continue;
    // Skip single-letter initials like "A." or version numbers like "v2."
    if (/^[A-Za-z]\.$/.test(cleanToken)) continue;
    if (/^\d+\.$/.test(cleanToken) && i < tokens.length - 1) continue;

    // Peek at next non-whitespace token: break if end of paragraph or starts with capital/quote/number
    let nextNonSpace = '';
    for (let j = i + 1; j < tokens.length; j++) {
      if (!/^\s+$/.test(tokens[j])) {
        nextNonSpace = tokens[j];
        break;
      }
    }

    if (!nextNonSpace || /^[A-Z"'(\[`0-9]/.test(nextNonSpace)) {
      const sentence = current.trim();
      if (sentence) result.push(sentence);
      current = '';
    }
  }

  const remainder = current.trim();
  if (remainder) {
    result.push(remainder);
  }

  return result;
}

/**
 * Parses a complete markdown response into ordered SentenceSegments, keeping
 * fenced code blocks isolated so speech playback can optionally skip them.
 */
export function segmentResponseForReading(
  messageId: string,
  markdown: string
): SentenceSegment[] {
  if (!markdown || !markdown.trim()) return [];

  const segments: SentenceSegment[] = [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');

  let index = 0;
  let blockIndex = 0;
  let inCode = false;
  let codeLang = '';
  let codeLines: string[] = [];
  let proseLines: string[] = [];

  const flushProse = () => {
    const raw = proseLines.join('\n').trim();
    proseLines = [];
    if (!raw) return;

    const subLines = raw.split('\n');
    for (const line of subLines) {
      const cleanedLine = line.trim();
      if (!cleanedLine) continue;

      const isHeading = /^#{1,6}\s+/.test(cleanedLine);
      if (isHeading) {
        const speechText = cleanTextForSpeech(cleanedLine);
        segments.push({
          id: `${messageId}-s${index}`,
          index,
          blockIndex,
          text: cleanedLine,
          speechText,
          isCodeBlock: false,
        });
        index++;
        blockIndex++;
        continue;
      }

      const sentences = splitParagraphIntoSentences(cleanedLine);
      for (const s of sentences) {
        const speechText = cleanTextForSpeech(s);
        if (!speechText) continue;
        segments.push({
          id: `${messageId}-s${index}`,
          index,
          blockIndex,
          text: s,
          speechText,
          isCodeBlock: false,
        });
        index++;
      }
      blockIndex++;
    }
  };

  const flushCode = () => {
    const codeText = codeLines.join('\n').trimEnd();
    codeLines = [];
    if (codeText) {
      segments.push({
        id: `${messageId}-s${index}`,
        index,
        blockIndex,
        text: codeText,
        speechText: codeLang
          ? `${codeLang} code block.`
          : 'Code block.',
        isCodeBlock: true,
        language: codeLang || 'text',
      });
      index++;
      blockIndex++;
    }
    codeLang = '';
  };

  for (const line of lines) {
    const fenceMatch = line.match(/^```(\w+)?\s*$/);
    if (fenceMatch) {
      if (!inCode) {
        flushProse();
        inCode = true;
        codeLang = fenceMatch[1] || '';
      } else {
        flushCode();
        inCode = false;
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
    } else if (line.trim() === '') {
      flushProse();
    } else {
      proseLines.push(line);
    }
  }

  if (inCode) {
    flushCode();
  } else {
    flushProse();
  }

  return segments;
}

/**
 * Finds the next or previous speakable sentence index, honoring skipCodeBlocks.
 */
export function findAdjacentSentenceIndex(
  segments: SentenceSegment[],
  currentIndex: number,
  direction: 1 | -1,
  skipCodeBlocks: boolean
): number {
  if (segments.length === 0) return -1;
  let cursor = currentIndex + direction;
  while (cursor >= 0 && cursor < segments.length) {
    if (!skipCodeBlocks || !segments[cursor].isCodeBlock) {
      return cursor;
    }
    cursor += direction;
  }
  return -1;
}

/**
 * Computes normalized reading progress percent (0..100).
 */
export function computeReadingProgress(
  currentIndex: number,
  totalSegments: number
): number {
  if (totalSegments <= 0 || currentIndex < 0) return 0;
  return Math.min(100, Math.round(((currentIndex + 1) / totalSegments) * 100));
}
