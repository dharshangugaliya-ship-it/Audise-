import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Inbox, Send, X } from 'lucide-react';
import type { ConnectivityEvaluation } from '../utils/connectivity';
import {
  buildStyledPrompt,
  EXPLANATION_STYLES,
  type ExplanationStyle,
} from '../utils/tutorPrompt';

interface QuickAskModalProps {
  open: boolean;
  connectivity: ConnectivityEvaluation;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmitPrompt: (rawQuestion: string, styledPrompt: string, style: ExplanationStyle) => void;
  onOpenChatGPT: () => void;
}

export const QuickAskModal: React.FC<QuickAskModalProps> = ({
  open,
  connectivity,
  isSubmitting,
  onClose,
  onSubmitPrompt,
  onOpenChatGPT,
}) => {
  const [question, setQuestion] = useState('');
  const [style, setStyle] = useState<ExplanationStyle>('math-tutor');
  const [showPreview, setShowPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const styledPrompt = buildStyledPrompt(question, style);
  const activeOption = EXPLANATION_STYLES.find((s) => s.id === style) ?? EXPLANATION_STYLES[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || isSubmitting) return;
    onSubmitPrompt(question.trim(), styledPrompt, style);
    setQuestion('');
    onClose();
  };

  const handleCopyAndOpen = async () => {
    if (!styledPrompt) return;
    try {
      await navigator.clipboard.writeText(styledPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
    onOpenChatGPT();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-ask-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E141B] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div>
            <h2
              id="quick-ask-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-50"
            >
              Quick Ask &amp; Math Solver
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {connectivity.canSubmitLive
                ? 'Sends directly to your connected ChatGPT tab and explains it warmly.'
                : `${connectivity.label} · Queue it locally or copy straight to ChatGPT.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Ask"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Style switcher */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
              {EXPLANATION_STYLES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStyle(opt.id)}
                  className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
                    style === opt.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.id === 'math-tutor'
                    ? 'Math solver'
                    : opt.id === 'friendly'
                    ? 'Friendly'
                    : 'As typed'}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeOption.shortHint}
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quick-ask-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Type your math problem or question
            </label>
            <textarea
              id="quick-ask-input"
              rows={4}
              autoFocus
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="e.g., Solve 3x + 7 = 22 and explain why each step works..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#121821] p-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* Transparent prompt preview toggle */}
          {question.trim() && style !== 'direct' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowPreview((p) => !p)}
                className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                {showPreview ? 'Hide' : 'Preview'} exact prompt sent to ChatGPT
              </button>
              {showPreview && (
                <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F14] p-2.5 text-[11px] text-slate-600 dark:text-slate-300 font-sans leading-relaxed">
                  {styledPrompt}
                </pre>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleCopyAndOpen}
              disabled={!question.trim()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy & open ChatGPT'}
              <ExternalLink className="h-3 w-3 opacity-70" />
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!question.trim() || isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
              >
                {connectivity.canSubmitLive ? (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    Ask &amp; explain
                  </>
                ) : (
                  <>
                    <Inbox className="h-3.5 w-3.5" />
                    Queue question
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
