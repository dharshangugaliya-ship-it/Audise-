import type { ContextAttachment } from '../types';

const KIND_LABELS: Record<ContextAttachment['kind'], string> = {
  'selected-text': 'Selected text',
  clipboard: 'Clipboard excerpt',
  'code-error': 'Programming error',
  document: 'Document excerpt',
};

export function getContextKindLabel(kind: ContextAttachment['kind']): string {
  return KIND_LABELS[kind];
}

/**
 * Formats an explicit user-supplied context attachment together with the user prompt.
 * Guarantees transparency: what the preview shows is literally what gets sent.
 */
export function buildPromptWithContext(
  prompt: string,
  context?: ContextAttachment
): string {
  const cleanPrompt = prompt.trim();
  if (!context || !context.content.trim()) {
    return cleanPrompt;
  }

  const label = context.label.trim() || getContextKindLabel(context.kind);
  const sourceLine = context.sourceName ? `Source: ${context.sourceName}\n` : '';
  const body = context.content.trim();
  const block = context.kind === 'code-error' ? `\`\`\`\n${body}\n\`\`\`` : body;

  return `${cleanPrompt}\n\n---\nContext (${label}):\n${sourceLine}${block}`;
}

/**
 * Truncates preview strings safely for UI inspection while keeping full count visible.
 */
export function summarizeContextStats(content: string): {
  chars: number;
  lines: number;
  words: number;
} {
  const trimmed = content.trim();
  if (!trimmed) return { chars: 0, lines: 0, words: 0 };
  return {
    chars: trimmed.length,
    lines: trimmed.split(/\r?\n/).length,
    words: trimmed.split(/\s+/).length,
  };
}
