export interface InlineToken {
  type: 'text' | 'bold' | 'italic' | 'code' | 'link';
  content: string;
  href?: string;
}

/**
 * Validates URLs strictly to http/https/mailto so untrusted AI responses
 * cannot inject javascript: or data: links.
 */
export function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

/**
 * Parses inline markdown into safe React-renderable tokens without HTML injection.
 */
export function parseInlineMarkdown(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\((?:[^()]|\([^()]*\))+\)|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', content: text.slice(lastIndex, match.index) });
    }

    const raw = match[0];
    if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ type: 'code', content: raw.slice(1, -1) });
    } else if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ type: 'bold', content: raw.slice(2, -2) });
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push({ type: 'italic', content: raw.slice(1, -1) });
    } else if (raw.startsWith('[')) {
      const linkMatch = raw.match(/^\[([^\]]+)\]\(((?:[^()]|\([^()]*\))+)\)$/);
      if (linkMatch && isSafeUrl(linkMatch[2])) {
        tokens.push({ type: 'link', content: linkMatch[1], href: linkMatch[2].trim() });
      } else {
        tokens.push({ type: 'text', content: raw });
      }
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', content: text.slice(lastIndex) });
  }

  return tokens;
}

export interface HeadingInfo {
  level: 1 | 2 | 3 | 4;
  text: string;
}

export function extractHeading(line: string): HeadingInfo | null {
  const m = line.match(/^(#{1,4})\s+(.+)$/);
  if (!m) return null;
  return {
    level: m[1].length as 1 | 2 | 3 | 4,
    text: m[2].trim(),
  };
}
