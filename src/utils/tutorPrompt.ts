export type ExplanationStyle = 'math-tutor' | 'friendly' | 'direct';

export interface ExplanationStyleOption {
  id: ExplanationStyle;
  label: string;
  shortHint: string;
}

export const EXPLANATION_STYLES: ExplanationStyleOption[] = [
  {
    id: 'math-tutor',
    label: 'Math solver (friendly)',
    shortHint: 'Step-by-step reasoning explained in plain, everyday words.',
  },
  {
    id: 'friendly',
    label: 'Friendly explanation',
    shortHint: 'Warm, conversational explanation like a helpful person beside you.',
  },
  {
    id: 'direct',
    label: 'Send as typed',
    shortHint: 'Forwards your exact question with no added instructions.',
  },
];

/**
 * Wraps a user's question so ChatGPT replies in a warm, natural, human-friendly
 * explanation style that also sounds great when read aloud.
 */
export function buildStyledPrompt(
  rawQuestion: string,
  style: ExplanationStyle
): string {
  const question = rawQuestion.trim();
  if (!question) return '';

  if (style === 'direct') {
    return question;
  }

  if (style === 'math-tutor') {
    return [
      'Please act like a warm, patient human math tutor talking directly to a friend.',
      'Solve and fully explain this question in plain, conversational English.',
      'Do not just list dry equations or robotic steps: explain the intuition and why each step makes sense, write out math symbols smoothly in words where helpful so it sounds natural when read aloud, avoid raw LaTeX formatting (no backslashes or dollar signs), and end with a clear, encouraging summary of the final answer.',
      '',
      `Question: ${question}`,
    ].join('\n');
  }

  return [
    'Please answer this like a friendly, thoughtful human explaining it out loud to a friend.',
    'Use clear everyday language, simple examples or analogies where helpful, and natural conversational flow rather than stiff textbook phrasing or robotic bullet dumps.',
    'Avoid raw formatting symbols so it sounds smooth and natural when spoken.',
    '',
    `Question: ${question}`,
  ].join('\n');
}

/**
 * Converts common math symbols, operators, and LaTeX fragments into natural
 * spoken English so TTS reads equations like a human rather than spelling symbols.
 * Never mutates the original displayed/stored response text.
 */
export function humanizeMathForSpeech(input: string): string {
  let out = input;

  // Common LaTeX commands before stripping braces
  out = out.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1 over $2');
  out = out.replace(/\\sqrt\s*\{([^{}]+)\}/g, 'the square root of $1');
  out = out.replace(/\\(?:times|cdot)/g, ' times ');
  out = out.replace(/\\div/g, ' divided by ');
  out = out.replace(/\\pm/g, ' plus or minus ');
  out = out.replace(/\\pi\b/g, ' pi ');
  out = out.replace(/\\theta\b/g, ' theta ');
  out = out.replace(/\\alpha\b/g, ' alpha ');
  out = out.replace(/\\beta\b/g, ' beta ');
  out = out.replace(/\\neq|\\ne\b/g, ' is not equal to ');
  out = out.replace(/\\leq|\\le\b/g, ' is less than or equal to ');
  out = out.replace(/\\geq|\\ge\b/g, ' is greater than or equal to ');
  out = out.replace(/\\approx/g, ' is approximately ');
  out = out.replace(/\\infty/g, ' infinity ');
  out = out.replace(/\\(?:left|right)\b/g, '');
  out = out.replace(/\\(?:text|mathrm|mathbf)\s*\{([^{}]+)\}/g, '$1');
  // Strip LaTeX math delimiters
  out = out.replace(/\\\[|\\\]|\\\(|\\\)/g, ' ');
  out = out.replace(/\$\$([^$]+)\$\$/g, '$1');
  out = out.replace(/\$([^$\n]+)\$/g, '$1');

  // Function-style sqrt(x)
  out = out.replace(/\bsqrt\s*\(([^)]+)\)/gi, 'the square root of $1');
  out = out.replace(/√\s*\(([^)]+)\)/g, 'the square root of $1');
  out = out.replace(/√\s*([A-Za-z0-9]+)/g, 'the square root of $1');

  // Exponents: x^2, x^3, (x+1)^2, 10^5
  out = out.replace(/([A-Za-z0-9)])\s*\^\s*\{?2\}?(?![0-9])/g, '$1 squared');
  out = out.replace(/([A-Za-z0-9)])\s*\^\s*\{?3\}?(?![0-9])/g, '$1 cubed');
  out = out.replace(/([A-Za-z0-9)])\s*\^\s*\{([^{}]+)\}/g, '$1 to the power of $2');
  out = out.replace(/([A-Za-z0-9)])\s*\^\s*([A-Za-z0-9]+)/g, '$1 to the power of $2');

  // Unicode superscripts
  out = out.replace(/²/g, ' squared');
  out = out.replace(/³/g, ' cubed');

  // Unicode math symbols
  out = out.replace(/×/g, ' times ');
  out = out.replace(/÷/g, ' divided by ');
  out = out.replace(/±/g, ' plus or minus ');
  out = out.replace(/≠/g, ' is not equal to ');
  out = out.replace(/≤/g, ' is less than or equal to ');
  out = out.replace(/≥/g, ' is greater than or equal to ');
  out = out.replace(/≈/g, ' is approximately ');
  out = out.replace(/∞/g, ' infinity ');
  out = out.replace(/π/g, ' pi ');
  out = out.replace(/→|=>/g, ' gives ');

  // ASCII multiplication/equals inside obvious math expressions
  out = out.replace(/(\d|[A-Za-z])\s*\*\s*(\d|[A-Za-z])/g, '$1 times $2');
  out = out.replace(/(\d|[A-Za-z)])\s*=\s*(-?\d|[A-Za-z(])/g, '$1 equals $2');
  out = out.replace(/(\d|[A-Za-z)])\s*\+\s*(-?\d|[A-Za-z(])/g, '$1 plus $2');

  // Clean stray braces/backslashes left from partial LaTeX
  out = out.replace(/[{}]/g, '');

  return out.replace(/\s+/g, ' ').trim();
}
