import React, { useState } from 'react';
import { X } from 'lucide-react';

interface CaptureResponseModalProps {
  open: boolean;
  hasActiveConversation: boolean;
  onClose: () => void;
  onSave: (payload: { question: string; response: string; startNew: boolean }) => void;
}

export const CaptureResponseModal: React.FC<CaptureResponseModalProps> = ({
  open,
  hasActiveConversation,
  onClose,
  onSave,
}) => {
  const [question, setQuestion] = useState('');
  const [response, setResponse] = useState('');
  const [startNew, setStartNew] = useState(!hasActiveConversation);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!response.trim()) {
      setError('Paste the response text you copied from ChatGPT.');
      return;
    }
    onSave({
      question: question.trim(),
      response: response.trim(),
      startNew,
    });
    setQuestion('');
    setResponse('');
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="capture-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E141B] shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div>
            <h2 id="capture-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Capture real ChatGPT response
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Paste verbatim text from ChatGPT to save offline and listen in Reading Mode.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close capture modal"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {hasActiveConversation && (
            <div className="flex items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="capture-target"
                  checked={!startNew}
                  onChange={() => setStartNew(false)}
                />
                Append to current conversation
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="capture-target"
                  checked={startNew}
                  onChange={() => setStartNew(true)}
                />
                Start new conversation
              </label>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="capture-question" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Original question (optional)
            </label>
            <input
              id="capture-question"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="What did you ask ChatGPT?"
              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="capture-response" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Complete response (Markdown supported)
            </label>
            <textarea
              id="capture-response"
              rows={8}
              value={response}
              onChange={(e) => {
                setResponse(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Paste the complete response from ChatGPT..."
              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#121821] p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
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
              Save &amp; read
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
