import React, { useState } from 'react';
import { ClipboardPaste, Download, ExternalLink, RefreshCw } from 'lucide-react';
import type { ProviderConnectionState } from '../types';
import type { ConnectivityEvaluation } from '../utils/connectivity';

interface SplitCompanionPaneProps {
  connectivity: ConnectivityEvaluation;
  providerDetail: string;
  extensionVersion?: string;
  onRefreshStatus: () => void;
  onOpenChatGPT: () => void;
  onCaptureResponse: (payload: { question: string; response: string }) => void;
}

/**
 * Honest Split Mode companion pane.
 * Browsers block embedding https://chatgpt.com inside third-party iframes via CSP/X-Frame-Options.
 * Provides real extension diagnostics, one-click extension zip download, side-by-side Windows Snap
 * guidance, and zero-friction clipboard capture that works even when browser automation fails.
 */
export const SplitCompanionPane: React.FC<SplitCompanionPaneProps> = ({
  connectivity,
  providerDetail,
  extensionVersion,
  onRefreshStatus,
  onOpenChatGPT,
  onCaptureResponse,
}) => {
  const [question, setQuestion] = useState('');
  const [response, setResponse] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 3500);
  };

  const handlePasteFromClipboard = async () => {
    if (!navigator.clipboard?.readText) {
      flashNotice('Clipboard access is unavailable in this browser. Paste manually below.');
      return;
    }
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        flashNotice('Clipboard is empty. Copy a reply from ChatGPT first.');
        return;
      }
      setResponse(clip.trim());
      flashNotice('Pasted from clipboard — click Capture & load in reader to listen.');
    } catch {
      flashNotice('Clipboard permission denied. Paste directly into the box below (Ctrl+V).');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!response.trim()) return;
    onCaptureResponse({ question: question.trim(), response: response.trim() });
    setQuestion('');
    setResponse('');
    flashNotice('Saved to your active conversation and ready for speech playback.');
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
        <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
          {connectivity.label}
          {extensionVersion ? ` · Extension v${extensionVersion}` : ''}
        </p>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {providerDetail || connectivity.actionHint}
        </p>
      </div>

      <div className="py-4 space-y-3 border-b border-slate-200 dark:border-slate-800">
        <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          Direct actions that always work
        </h3>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          ChatGPT blocks third-party embedding for your security. Keep the real ChatGPT window snapped beside AUDISE (<kbd className="rounded border border-slate-300 dark:border-slate-700 px-1 py-0.5 font-mono text-[10px]">Win + Left/Right</kbd>), or install the updated extension zip below.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenChatGPT}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 dark:bg-slate-100 px-3 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open ChatGPT
          </button>
          <a
            href="./audise-extension.zip"
            download="audise-extension.zip"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Download extension (.zip)
          </a>
        </div>
      </div>

      <form onSubmit={handleSave} className="pt-4 flex-1 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Instant clipboard capture
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Works even without the browser extension: copy any reply from ChatGPT and pull it straight into Reading Mode.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePasteFromClipboard}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 whitespace-nowrap"
          >
            <ClipboardPaste className="h-3 w-3" />
            Paste clipboard
          </button>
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
          rows={7}
          value={response}
          onChange={(e) => setResponse(e.target.value)}
          placeholder="Paste complete ChatGPT response here..."
          aria-label="Complete ChatGPT response"
          className="w-full flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
        />

        {notice && (
          <p className="text-xs text-blue-700 dark:text-blue-300">{notice}</p>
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

// Keep type import used cleanly
export type _SplitCompanionProviderState = ProviderConnectionState;
