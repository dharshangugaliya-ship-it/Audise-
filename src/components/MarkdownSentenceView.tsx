import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { SentenceSegment } from '../types';
import { extractHeading, parseInlineMarkdown } from '../utils/markdown';

interface MarkdownSentenceViewProps {
  segments: SentenceSegment[];
  activeIndex: number;
  isSpeaking: boolean;
  skipCodeBlocks: boolean;
  autoScroll?: boolean;
  onSentenceClick: (index: number) => void;
}

function renderInline(text: string): React.ReactNode {
  const tokens = parseInlineMarkdown(text);
  return tokens.map((token, idx) => {
    switch (token.type) {
      case 'bold':
        return (
          <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-50">
            {token.content}
          </strong>
        );
      case 'italic':
        return (
          <em key={idx} className="italic">
            {token.content}
          </em>
        );
      case 'code':
        return (
          <code
            key={idx}
            className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[0.875em] font-mono text-slate-800 dark:text-slate-200"
          >
            {token.content}
          </code>
        );
      case 'link':
        return (
          <a
            key={idx}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300"
          >
            {token.content}
          </a>
        );
      default:
        return <React.Fragment key={idx}>{token.content}</React.Fragment>;
    }
  });
}

const CodeBlockCard: React.FC<{
  segment: SentenceSegment;
  isActive: boolean;
  skipped: boolean;
  onSelect: () => void;
}> = ({ segment, isActive, skipped, onSelect }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(segment.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      data-sentence-index={segment.index}
      className={`my-5 rounded-lg border transition-colors ${
        isActive
          ? 'border-blue-500/60 bg-slate-900 dark:bg-[#0D131C]'
          : 'border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-[#0D131C]'
      }`}
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 text-xs text-slate-400">
        <div className="flex items-center gap-2 font-mono">
          <span>{segment.language || 'code'}</span>
          {skipped && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-sans text-slate-400">Skipped in speech</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSelect}
            className="text-slate-300 hover:text-white transition-colors px-2 py-0.5 rounded whitespace-nowrap"
          >
            Focus
          </button>
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy code block"
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors px-2 py-0.5 rounded whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed text-slate-100 font-mono">
        <code>{segment.text}</code>
      </pre>
    </div>
  );
};

export const MarkdownSentenceView: React.FC<MarkdownSentenceViewProps> = ({
  segments,
  activeIndex,
  isSpeaking,
  skipCodeBlocks,
  autoScroll = true,
  onSentenceClick,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoScroll || !isSpeaking || activeIndex < 0) return;
    const node = containerRef.current?.querySelector(
      `[data-sentence-index="${activeIndex}"]`
    );
    if (node instanceof HTMLElement) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIndex, isSpeaking, autoScroll]);

  // Group contiguous prose segments by blockIndex for crisp editorial paragraphs & lists
  const blocks: { blockIndex: number; items: SentenceSegment[] }[] = [];
  for (const seg of segments) {
    const last = blocks[blocks.length - 1];
    if (last && last.blockIndex === seg.blockIndex) {
      last.items.push(seg);
    } else {
      blocks.push({ blockIndex: seg.blockIndex, items: [seg] });
    }
  }

  const handleSpanKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSentenceClick(index);
    }
  };

  return (
    <div ref={containerRef} className="text-[16px] leading-[1.75] text-slate-800 dark:text-slate-200">
      {blocks.map((block, bIdx) => {
        const first = block.items[0];
        const prevBlock = bIdx > 0 ? blocks[bIdx - 1] : null;
        const prevIsList = prevBlock ? /^([-*+]|\d+\.)\s+/.test(prevBlock.items[0].text) : false;

        if (first.isCodeBlock) {
          return (
            <CodeBlockCard
              key={first.id}
              segment={first}
              isActive={first.index === activeIndex}
              skipped={skipCodeBlocks}
              onSelect={() => onSentenceClick(first.index)}
            />
          );
        }

        const heading = extractHeading(first.text);
        if (heading && block.items.length === 1) {
          const isActive = first.index === activeIndex;
          const Tag = heading.level === 1 ? 'h2' : heading.level === 2 ? 'h3' : 'h4';
          const sizeClass =
            heading.level === 1
              ? 'text-2xl font-semibold tracking-tight mt-6 mb-2.5'
              : heading.level === 2
              ? 'text-xl font-semibold tracking-tight mt-6 mb-2.5'
              : 'text-base font-semibold mt-5 mb-2';
          return (
            <Tag key={first.id} className={`${sizeClass} font-display text-slate-900 dark:text-slate-50`}>
              <span
                role="button"
                tabIndex={0}
                data-sentence-index={first.index}
                onClick={() => onSentenceClick(first.index)}
                onKeyDown={(e) => handleSpanKeyDown(e, first.index)}
                className={`cursor-pointer rounded-md px-1.5 -mx-1.5 py-0.5 transition-colors duration-150 ${
                  isActive
                    ? 'bg-blue-100/90 text-slate-950 dark:bg-blue-500/20 dark:text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                {renderInline(heading.text)}
              </span>
            </Tag>
          );
        }

        const isListItem = /^([-*+]|\d+\.)\s+/.test(first.text);
        const isQuote = /^>\s?/.test(first.text);

        if (isListItem) {
          return (
            <div
              key={`block-${block.blockIndex}`}
              className={`flex items-start gap-3 pl-2 ${prevIsList ? 'mt-2' : 'mt-3'}`}
            >
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
              <p className="flex-1">
                {block.items.map((seg, i) => {
                  const displayText = i === 0 ? seg.text.replace(/^([-*+]|\d+\.)\s+/, '') : seg.text;
                  const isActive = seg.index === activeIndex;
                  return (
                    <React.Fragment key={seg.id}>
                      <span
                        role="button"
                        tabIndex={0}
                        data-sentence-index={seg.index}
                        onClick={() => onSentenceClick(seg.index)}
                        onKeyDown={(e) => handleSpanKeyDown(e, seg.index)}
                        className={`cursor-pointer rounded px-0.5 py-0.5 transition-colors duration-150 box-decoration-clone ${
                          isActive
                            ? 'bg-blue-100/90 text-slate-950 dark:bg-blue-500/25 dark:text-white font-medium'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        {renderInline(displayText)}
                      </span>{' '}
                    </React.Fragment>
                  );
                })}
              </p>
            </div>
          );
        }

        if (isQuote) {
          return (
            <div
              key={`block-${block.blockIndex}`}
              className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 py-3 text-slate-700 dark:text-slate-300"
            >
              {block.items.map((seg, i) => {
                const displayText = i === 0 ? seg.text.replace(/^>\s?/, '') : seg.text;
                const isActive = seg.index === activeIndex;
                return (
                  <React.Fragment key={seg.id}>
                    <span
                      role="button"
                      tabIndex={0}
                      data-sentence-index={seg.index}
                      onClick={() => onSentenceClick(seg.index)}
                      onKeyDown={(e) => handleSpanKeyDown(e, seg.index)}
                      className={`cursor-pointer rounded px-0.5 py-0.5 transition-colors duration-150 box-decoration-clone ${
                        isActive
                          ? 'bg-blue-100/90 text-slate-950 dark:bg-blue-500/25 dark:text-white font-medium'
                          : 'hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      {renderInline(displayText)}
                    </span>{' '}
                  </React.Fragment>
                );
              })}
            </div>
          );
        }

        return (
          <p key={`block-${block.blockIndex}`} className={bIdx === 0 ? 'mt-0' : 'mt-4'}>
            {block.items.map((seg) => {
              const isActive = seg.index === activeIndex;
              return (
                <React.Fragment key={seg.id}>
                  <span
                    role="button"
                    tabIndex={0}
                    data-sentence-index={seg.index}
                    onClick={() => onSentenceClick(seg.index)}
                    onKeyDown={(e) => handleSpanKeyDown(e, seg.index)}
                    className={`cursor-pointer rounded px-0.5 py-0.5 transition-colors duration-150 box-decoration-clone ${
                      isActive
                        ? 'bg-blue-100/90 text-slate-950 dark:bg-blue-500/25 dark:text-white font-medium'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {renderInline(seg.text)}
                  </span>{' '}
                </React.Fragment>
              );
            })}
          </p>
        );
      })}
    </div>
  );
};
