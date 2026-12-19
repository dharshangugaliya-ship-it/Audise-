import React, { useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import type { ConnectivityEvaluation } from '../utils/connectivity';

interface SplitCompanionPaneProps {
  connectivity: ConnectivityEvaluation;
  onRefreshStatus: () => void;
  onOpenChatGPT: () => void;
  onCaptureResponse: (payload: { question: string; response: string }) => void;
}

/**
 * Honest Split Mode companion pane.
 * Browsers block embedding https://chatgpt.com inside third-party iframes via CSP/X-Frame-Options.
 * Rather than simulating a fake ChatGPT website, this pane provides real extension-based tab
 * focus, Windows Snap side-by-side guidance, and direct verbatim response capture.
 */
export const SplitCompanionPane: React.FC<SplitCompanionPaneProps> = ({
  connectivity,
  onRefreshStatus,
  onOpenChatGPT,
  onCaptureResponse,
}) => {
  const [question, setQuestion] = useState('');
  const [response, setResponse] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!response.trim()) return;
    onCaptureResponse({ question: question.trim(), response: response.trim() });
    setQuestion('');
    setResponse('');
    setSavedNotice('Saved to your active conversation and ready for speech playback.');
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  return (
    <section
      aria-label="ChatGPT companion pane"
      className="flex h-full flex-col overflow-y-auto border-l border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0D1219] p-5"
    >
      <div className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-50">
            ChatGPT companion
          </h2>
          <button
            type="button"
            onClick={onRefreshStatus}
            aria-label="Recheck ChatGPT connection"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3 w-3" />
            Recheck
          </button>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {connectivity.label} — {connectivity.actionHint}
        </p>
      </div>

      <div className="py-4 space-y-3 border-b border-slate-200 dark:border-slate-800">
        <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          Why ChatGPT is not embedded inside this frame
        </h3>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          ChatGPT blocks third-party sites from embedding its interface directly for your account security. AUDISE never builds a fake copy of ChatGPT. Instead, keep the real ChatGPT window snapped beside AUDISE (<kbd className="rounded border border-slate-300 dark:border-slate-700 px-1 py-0.5 font-mono text-[10px]">Win + Left/Right</kbd>) or connect the Chrome/Edge extension.
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={onOpenChatGPT}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Focus real ChatGPT tab
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="pt-4 flex-1 flex flex-col gap-3">
        <div>
          <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Quick verbatim capture
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Copy a reply from your open ChatGPT window and drop it here to highlight sentences and listen offline.
          </p>
        </div>

        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Original question (optional)"
          aria-label="Original question"
          className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
        />
        <textarea
          rows={8}
          value={response}
          onChange={(e) => setResponse(e.target.value)}
          placeholder="Paste complete ChatGPT response here..."
          aria-label="Complete ChatGPT response"
          className="w-full flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
        />

        {savedNotice && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400">{savedNotice}</p>
        )}

        <button
          type="submit"
          disabled={!response.trim()}
          className="self-start rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
        >
          Capture &amp; load in reader
        </button>
      </form>
    </section>
  );
};
