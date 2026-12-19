import React, { useRef, useState } from 'react';
import {
  ClipboardPaste,
  Inbox,
  Mic,
  MicOff,
  Paperclip,
  Send,
  X,
} from 'lucide-react';
import type { ContextAttachment } from '../types';
import type { ConnectivityEvaluation } from '../utils/connectivity';
import { getContextKindLabel } from '../utils/contextBuilder';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface ComposerProps {
  connectivity: ConnectivityEvaluation;
  attachedContext: ContextAttachment | null;
  isSubmitting: boolean;
  compact?: boolean;
  onClearContext: () => void;
  onOpenContextDrawer: () => void;
  onOpenCaptureModal: () => void;
  onSubmit: (prompt: string) => void;
}

export const Composer: React.FC<ComposerProps> = ({
  connectivity,
  attachedContext,
  isSubmitting,
  compact = false,
  onClearContext,
  onOpenContextDrawer,
  onOpenCaptureModal,
  onSubmit,
}) => {
  const [text, setText] = useState('');
  const [dictating, setDictating] = useState(false);
  const [dictationNote, setDictationNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const handleToggleDictation = () => {
    setDictationNote(null);
    if (dictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setDictating(false);
      return;
    }

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setDictationNote(
        'Voice dictation is not supported in this browser. Type your question or use Windows dictation (Win + H).'
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = navigator.language || 'en-US';
      rec.onresult = (ev) => {
        const transcript = Array.from(ev.results)
          .map((res) => res[0]?.transcript ?? '')
          .join(' ')
          .trim();
        if (transcript) {
          setText((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };
      rec.onerror = (ev) => {
        setDictating(false);
        setDictationNote(`Dictation stopped: ${ev.error}.`);
      };
      rec.onend = () => setDictating(false);
      recognitionRef.current = rec;
      rec.start();
      setDictating(true);
    } catch {
      setDictating(false);
      setDictationNote('Unable to start microphone dictation in this context.');
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || isSubmitting) return;
    onSubmit(clean);
    setText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleFormSubmit(e);
    }
  };

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E141B]">
      <div className={`mx-auto px-4 py-3 ${compact ? 'max-w-full' : 'max-w-4xl'}`}>
        {attachedContext && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-md border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-3 py-1.5 text-xs text-blue-900 dark:text-blue-200">
            <span className="truncate">
              Context attached: {getContextKindLabel(attachedContext.kind)} — {attachedContext.label}
            </span>
            <button
              type="button"
              onClick={onClearContext}
              aria-label="Remove attached context"
              className="p-0.5 rounded hover:bg-blue-100 dark:hover:bg-blue-900/50 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {dictationNote && (
          <p className="mb-2 text-xs text-amber-700 dark:text-amber-300">{dictationNote}</p>
        )}

        <form onSubmit={handleFormSubmit} className="flex flex-col gap-2">
          <div className="flex items-end gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121821] px-3 py-2 focus-within:border-blue-600 dark:focus-within:border-blue-500 transition-colors">
            <label htmlFor="audise-prompt-input" className="sr-only">
              Ask ChatGPT or queue a question for later
            </label>
            <textarea
              id="audise-prompt-input"
              rows={compact ? 2 : 1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                connectivity.canSubmitLive
                  ? 'Ask ChatGPT...'
                  : 'Write a question to save in your outbox...'
              }
              className="flex-1 resize-none bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none max-h-36"
            />
            <button
              type="button"
              onClick={handleToggleDictation}
              aria-label={dictating ? 'Stop voice dictation' : 'Start voice dictation'}
              aria-pressed={dictating}
              className={`p-1.5 rounded-md transition-colors shrink-0 ${
                dictating
                  ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {dictating ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              type="submit"
              disabled={!text.trim() || isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              {connectivity.canSubmitLive ? (
                <>
                  <Send className="h-3.5 w-3.5" />
                  {isSubmitting ? 'Sending...' : 'Send'}
                </>
              ) : (
                <>
                  <Inbox className="h-3.5 w-3.5" />
                  Queue
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenContextDrawer}
                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
              >
                <Paperclip className="h-3.5 w-3.5" />
                Attach context
              </button>
              <button
                type="button"
                onClick={onOpenCaptureModal}
                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                Paste ChatGPT response
              </button>
            </div>
            <span className="truncate max-w-sm">
              {connectivity.canSubmitLive
                ? 'Sending via authenticated ChatGPT extension'
                : `${connectivity.label} · Saved locally without fabricating replies`}
            </span>
          </div>
        </form>
      </div>
    </div>
  );
};
