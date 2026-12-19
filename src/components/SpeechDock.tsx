import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { VoiceOption } from '../hooks/useSpeechEngine';
import { computeReadingProgress } from '../utils/sentences';

interface SpeechDockProps {
  totalSegments: number;
  currentIndex: number;
  isSpeaking: boolean;
  isPaused: boolean;
  rate: number;
  skipCodeBlocks: boolean;
  selectedVoice: VoiceOption | null;
  error: string | null;
  compact?: boolean;
  onPlayOrResume: () => void;
  onPause: () => void;
  onStop: () => void;
  onReplay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRateChange: (rate: number) => void;
  onToggleSkipCode: () => void;
  onClearError: () => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2];

export const SpeechDock: React.FC<SpeechDockProps> = ({
  totalSegments,
  currentIndex,
  isSpeaking,
  isPaused,
  rate,
  skipCodeBlocks,
  selectedVoice,
  error,
  compact = false,
  onPlayOrResume,
  onPause,
  onStop,
  onReplay,
  onPrev,
  onNext,
  onRateChange,
  onToggleSkipCode,
  onClearError,
}) => {
  const progress = computeReadingProgress(currentIndex, totalSegments);
  const disabled = totalSegments === 0;
  const activePlaying = isSpeaking && !isPaused;

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#121821]/95 backdrop-blur-sm">
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border-b border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-2 text-xs text-amber-900 dark:text-amber-200"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Dismiss speech warning"
            className="p-1 rounded hover:bg-amber-100 dark:hover:bg-amber-900/50 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Subtle reading progress rail */}
      <div className="h-1 w-full bg-slate-100 dark:bg-slate-800/80 overflow-hidden">
        <div
          className="h-full bg-blue-600 dark:bg-blue-500 transition-[width] duration-200"
          style={{ width: `${disabled ? 0 : progress}%` }}
        />
      </div>

      <div
        className={`mx-auto flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 ${
          compact ? 'max-w-full' : 'max-w-5xl'
        }`}
      >
        {/* Transport controls */}
        <div className="flex items-center gap-0.5 sm:gap-1.5">
          <button
            type="button"
            onClick={onPrev}
            disabled={disabled || currentIndex <= 0}
            aria-label="Previous sentence"
            className="p-1.5 sm:p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
          >
            <SkipBack className="h-4 w-4" />
          </button>

          {activePlaying ? (
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause reading"
              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              <Pause className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlayOrResume}
              disabled={disabled}
              aria-label={isPaused ? 'Resume reading' : 'Read response aloud'}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-35 transition-colors"
            >
              <Play className="h-4 w-4 ml-0.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onNext}
            disabled={disabled || currentIndex >= totalSegments - 1}
            aria-label="Next sentence"
            className="p-1.5 sm:p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
          >
            <SkipForward className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onStop}
            disabled={!isSpeaking && !isPaused}
            aria-label="Stop reading"
            className="p-1.5 sm:p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
          >
            <Square className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onReplay}
            disabled={disabled}
            aria-label="Replay from start"
            className="hidden sm:inline-flex p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        {/* Reading progress & voice metadata */}
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            {disabled ? '0 / 0' : `${Math.min(currentIndex + 1, totalSegments)} / ${totalSegments}`}
            <span className="hidden sm:inline"> sentences</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>{disabled ? '0%' : `${progress}%`}</span>
          {!compact && selectedVoice && (
            <>
              <span aria-hidden="true" className="hidden md:inline">·</span>
              <span className="hidden md:inline-flex items-center gap-1.5 max-w-[200px] truncate">
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{selectedVoice.name}</span>
                <span className="text-slate-400 dark:text-slate-500 shrink-0">
                  ({selectedVoice.localService ? 'Local' : 'Online'})
                </span>
              </span>
            </>
          )}
        </div>

        {/* Speed & code-skip controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {!compact && (
            <button
              type="button"
              onClick={onToggleSkipCode}
              aria-pressed={skipCodeBlocks}
              className={`hidden sm:inline-flex rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                skipCodeBlocks
                  ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              Skip code
            </button>
          )}

          <label className="sr-only" htmlFor="audise-speech-speed">
            Speech speed
          </label>
          <select
            id="audise-speech-speed"
            value={rate}
            onChange={(e) => onRateChange(Number(e.target.value))}
            className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F14] px-1.5 sm:px-2 py-1 sm:py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums"
          >
            {SPEED_OPTIONS.map((spd) => (
              <option key={spd} value={spd}>
                {spd.toFixed(spd % 1 === 0 ? 1 : 2)}×
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};
