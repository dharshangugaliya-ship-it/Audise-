import React, { useState } from 'react';
import { Clipboard, Upload, X } from 'lucide-react';
import type { ContextAttachment } from '../types';
import { getContextKindLabel, summarizeContextStats } from '../utils/contextBuilder';

interface ContextDrawerProps {
  open: boolean;
  currentContext: ContextAttachment | null;
  onClose: () => void;
  onAttach: (ctx: ContextAttachment) => void;
}

export const ContextDrawer: React.FC<ContextDrawerProps> = ({
  open,
  currentContext,
  onClose,
  onAttach,
}) => {
  const [kind, setKind] = useState<ContextAttachment['kind']>(
    currentContext?.kind ?? 'selected-text'
  );
  const [label, setLabel] = useState(currentContext?.label ?? '');
  const [sourceName, setSourceName] = useState(currentContext?.sourceName ?? '');
  const [content, setContent] = useState(currentContext?.content ?? '');
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  const stats = summarizeContextStats(content);

  const handleReadClipboard = async () => {
    setFeedback(null);
    if (!navigator.clipboard?.readText) {
      setFeedback('Clipboard permission is unavailable in this browser. Paste manually below.');
      return;
    }
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setFeedback('Clipboard appears to be empty.');
        return;
      }
      setKind('clipboard');
      if (!label.trim()) setLabel('Clipboard excerpt');
      setContent(clip);
    } catch {
      setFeedback('Clipboard access was denied. You can paste text directly into the box below.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.pdf')) {
      setFeedback(
        'Direct binary PDF parsing is not bundled in this lightweight offline build. Copy the relevant PDF passage and paste it below so you stay in control of what is sent.'
      );
      return;
    }
    if (file.size > 1_000_000) {
      setFeedback('Please choose a text file under 1 MB so your prompt stays focused.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setKind('document');
      setSourceName(file.name);
      setLabel(file.name);
      setContent(text.slice(0, 20000));
    };
    reader.readAsText(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      setFeedback('Paste or load some text before attaching context.');
      return;
    }
    onAttach({
      kind,
      label: label.trim() || getContextKindLabel(kind),
      sourceName: sourceName.trim() || undefined,
      content: content.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="context-drawer-title"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E141B] shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div>
            <h2 id="context-drawer-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Supply workspace context
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              AUDISE never reads your screen or clipboard without your action.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close context panel"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
            {(['selected-text', 'clipboard', 'code-error', 'document'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setKind(opt)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  kind === opt
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {getContextKindLabel(opt)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleReadClipboard}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Clipboard className="h-3.5 w-3.5" />
              Read clipboard once
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
              <Upload className="h-3.5 w-3.5" />
              Load .txt / .md
              <input
                type="file"
                accept=".txt,.md,.json,.csv,.log,.pdf"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          {feedback && (
            <p className="rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              {feedback}
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="context-label" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Label
            </label>
            <input
              id="context-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g., Terminal error or Contract excerpt"
              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 flex-1 flex flex-col">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="context-content" className="font-medium text-slate-700 dark:text-slate-300">
                Exact content that will be sent
              </label>
              <span className="text-slate-400 tabular-nums">
                {stats.words} words · {stats.lines} lines
              </span>
            </div>
            <textarea
              id="context-content"
              rows={9}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste selected text, error output, or document passage here..."
              className="w-full flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#121821] p-3 text-xs font-mono leading-relaxed text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              Attach to prompt
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
