import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppSettings, DisplayMode, ThemePreference } from '../types';
import type { VoiceOption } from '../hooks/useSpeechEngine';
import { formatBytes, getStorageEstimate, type StorageEstimateInfo } from '../db/indexedDb';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  voices: VoiceOption[];
  localVoicesCount: number;
  storagePersisted: boolean;
  pwaInstallable: boolean;
  pwaInstalled: boolean;
  pwaUpdateAvailable: boolean;
  isIOS: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onInstallPWA: () => void;
  onApplyUpdate: () => void;
  onExportBackup: () => void;
  onImportBackup: (json: string) => Promise<{ ok: boolean; message: string }>;
  onRestoreSamples: () => Promise<void>;
  onClearHistory: () => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  voices,
  localVoicesCount,
  storagePersisted,
  pwaInstallable,
  pwaInstalled,
  pwaUpdateAvailable,
  isIOS,
  onClose,
  onUpdateSettings,
  onInstallPWA,
  onApplyUpdate,
  onExportBackup,
  onImportBackup,
  onRestoreSamples,
  onClearHistory,
}) => {
  const [estimate, setEstimate] = useState<StorageEstimateInfo | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    getStorageEstimate().then(setEstimate);
    setStatusMsg(null);
    setConfirmClear(false);
  }, [open]);

  if (!open) return null;

  const localVoices = voices.filter((v) => v.localService);
  const networkVoices = voices.filter((v) => !v.localService);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = await onImportBackup(text);
    setStatusMsg(result.message);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E141B] shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h2 id="settings-modal-title" className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7 text-sm">
          {statusMsg && (
            <div className="rounded-md border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/30 px-3.5 py-2.5 text-xs text-blue-900 dark:text-blue-200">
              {statusMsg}
            </div>
          )}

          {/* Appearance & Display */}
          <section className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Appearance &amp; Workspace
            </h3>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Theme</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Matches your Windows setting or locks light/dark mode.
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
                {(['system', 'light', 'dark'] as ThemePreference[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: opt })}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                      settings.theme === opt
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Default display mode</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Chosen view when launching AUDISE.
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
                {(['reading', 'compact', 'split'] as DisplayMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSettings({ defaultDisplayMode: mode })}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                      settings.defaultDisplayMode === mode
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* Voice & Reading */}
          <section className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Voice &amp; Reading
            </h3>
            <div className="space-y-1.5">
              <label htmlFor="settings-voice" className="block font-medium text-slate-900 dark:text-slate-100">
                Speech voice
              </label>
              <select
                id="settings-voice"
                value={settings.voiceURI}
                onChange={(e) => onUpdateSettings({ voiceURI: e.target.value })}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">Automatic (prefers local offline voice)</option>
                {localVoices.length > 0 && (
                  <optgroup label={`Local — Works Offline (${localVoices.length})`}>
                    {localVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </optgroup>
                )}
                {networkVoices.length > 0 && (
                  <optgroup label={`Online — Requires Internet (${networkVoices.length})`}>
                    {networkVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {localVoicesCount > 0
                  ? `${localVoicesCount} local offline-ready voice${localVoicesCount === 1 ? '' : 's'} detected in this browser.`
                  : 'No local offline voice was detected in this browser. On Windows 10, Microsoft Edge and Chrome expose system voices like David, Zira, or Mark.'}
              </p>
            </div>

            <div className="flex items-center justify-between gap-4">
              <label htmlFor="settings-rate" className="font-medium text-slate-900 dark:text-slate-100">
                Speech speed ({settings.speechRate.toFixed(2)}×)
              </label>
              <input
                id="settings-rate"
                type="range"
                min={0.75}
                max={2}
                step={0.05}
                value={settings.speechRate}
                onChange={(e) => onUpdateSettings({ speechRate: Number(e.target.value) })}
                className="w-44 accent-blue-600"
              />
            </div>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Auto-read completed responses</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Start local speech automatically when a new response arrives.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoRead}
                onChange={(e) => onUpdateSettings({ autoRead: e.target.checked })}
                className="h-4 w-4 accent-blue-600"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Skip code blocks during reading</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Jumps cleanly over fenced code snippets while keeping them visible.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.skipCodeBlocks}
                onChange={(e) => onUpdateSettings({ skipCodeBlocks: e.target.checked })}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
          </section>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* Local Storage & Backup */}
          <section className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Local Storage &amp; Backup
            </h3>
            <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              <span>IndexedDB persistence: {storagePersisted ? 'Granted' : 'Standard browser storage'}</span>
              {estimate?.supported && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>
                    Used {formatBytes(estimate.usageBytes)} of {formatBytes(estimate.quotaBytes)}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON backup
              </button>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                Import backup
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={async () => {
                  await onRestoreSamples();
                  setStatusMsg('Sample offline reading entries restored.');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restore samples
              </button>
            </div>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear local conversation history
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-800 dark:text-red-200">
                <span>This deletes saved conversations, reading progress, and queued prompts from this browser.</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearHistory();
                      setConfirmClear(false);
                      setStatusMsg('Local conversation history cleared.');
                    }}
                    className="rounded bg-red-600 px-3 py-1 font-medium text-white hover:bg-red-700"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded px-2.5 py-1 hover:bg-red-100 dark:hover:bg-red-900/50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* Desktop Installation & Updates */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Installation &amp; Updates
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              {pwaInstalled ? (
                <span>Running as an installed standalone application.</span>
              ) : pwaInstallable ? (
                <button
                  type="button"
                  onClick={onInstallPWA}
                  className="rounded-md bg-blue-600 px-3.5 py-2 font-medium text-white hover:bg-blue-700"
                >
                  Install AUDISE on this device
                </button>
              ) : isIOS ? (
                <span>In Safari, tap Share and choose Add to Home Screen.</span>
              ) : (
                <span>Open in Chrome or Edge on Windows 10 and choose Install AUDISE from the address bar icon.</span>
              )}

              <a
                href="./audise-extension.zip"
                download="audise-extension.zip"
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 py-2 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download ChatGPT extension (.zip)
              </a>

              {pwaUpdateAvailable && (
                <button
                  type="button"
                  onClick={onApplyUpdate}
                  className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/40 px-3 py-2 font-medium text-blue-700 dark:text-blue-300"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Apply available update
                </button>
              )}
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Platform honesty note: As a pure Progressive Web App, AUDISE cannot register Windows-wide global hotkeys, run in the system tray, or float always-on-top over other desktop apps. Future native Windows helpers and approved Stage 3 agent tools are kept separate from this lightweight core.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
