import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SentenceSegment } from '../types';
import { findAdjacentSentenceIndex } from '../utils/sentences';

export interface VoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  isDefault: boolean;
}

interface UseSpeechEngineOptions {
  segments: SentenceSegment[];
  voiceURI: string;
  rate: number;
  skipCodeBlocks: boolean;
  initialSentenceIndex?: number;
  isOnline: boolean;
  onProgressChange?: (sentenceIndex: number) => void;
}

export function useSpeechEngine({
  segments,
  voiceURI,
  rate,
  skipCodeBlocks,
  initialSentenceIndex = 0,
  isOnline,
  onProgressChange,
}: UseSpeechEngineOptions) {
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [supported, setSupported] = useState<boolean>(
    typeof window !== 'undefined' && 'speechSynthesis' in window
  );
  const [currentIndex, setCurrentIndex] = useState<number>(initialSentenceIndex);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runTokenRef = useRef(0);
  const segmentsRef = useRef(segments);
  const rateRef = useRef(rate);
  const skipCodeRef = useRef(skipCodeBlocks);
  const voiceURIRef = useRef(voiceURI);
  const onProgressRef = useRef(onProgressChange);

  segmentsRef.current = segments;
  rateRef.current = rate;
  skipCodeRef.current = skipCodeBlocks;
  voiceURIRef.current = voiceURI;
  onProgressRef.current = onProgressChange;

  const loadVoices = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSupported(false);
      return;
    }
    setSupported(true);
    const list = window.speechSynthesis.getVoices();
    const mapped: VoiceOption[] = list
      .map((v) => ({
        voiceURI: v.voiceURI,
        name: v.name,
        lang: v.lang,
        localService: v.localService,
        isDefault: v.default,
      }))
      .sort((a, b) => {
        // Prioritize local offline-ready voices first
        if (a.localService !== b.localService) return a.localService ? -1 : 1;
        if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
    setVoices(mapped);
  }, []);

  useEffect(() => {
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      };
    }
    return undefined;
  }, [loadVoices]);

  const selectedVoiceOption = useMemo(() => {
    if (!voices.length) return null;
    if (voiceURI) {
      const match = voices.find((v) => v.voiceURI === voiceURI);
      if (match) return match;
    }
    // Default to first local voice when available
    return voices.find((v) => v.localService) ?? voices[0];
  }, [voices, voiceURI]);

  const localVoicesCount = useMemo(
    () => voices.filter((v) => v.localService).length,
    [voices]
  );

  const stop = useCallback(() => {
    runTokenRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
  }, []);

  // Stop speech when switching away from active message or unmounting
  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (initialSentenceIndex >= 0 && initialSentenceIndex < segments.length) {
      setCurrentIndex(initialSentenceIndex);
    } else {
      setCurrentIndex(0);
    }
  }, [initialSentenceIndex, segments.length]);

  const speakFromIndex = useCallback(
    (startIndex: number) => {
      setError(null);
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setError('Speech synthesis is not supported in this browser.');
        return;
      }

      const list = segmentsRef.current;
      if (list.length === 0) {
        setError('No response text is available to read yet.');
        return;
      }

      let target = Math.max(0, Math.min(startIndex, list.length - 1));
      if (skipCodeRef.current && list[target]?.isCodeBlock) {
        const next = findAdjacentSentenceIndex(list, target, 1, true);
        if (next === -1) {
          setError('Only code blocks remain from this position.');
          return;
        }
        target = next;
      }

      const allVoices = window.speechSynthesis.getVoices();
      const chosen =
        allVoices.find((v) => v.voiceURI === voiceURIRef.current) ??
        allVoices.find((v) => v.localService) ??
        allVoices[0] ??
        null;

      if (chosen && !chosen.localService && !isOnline) {
        setError(
          `Selected voice "${chosen.name}" requires an internet connection, and no offline voice was found on this device.`
        );
        return;
      }

      runTokenRef.current += 1;
      const token = runTokenRef.current;
      window.speechSynthesis.cancel();

      setIsSpeaking(true);
      setIsPaused(false);

      const advance = (idx: number) => {
        if (runTokenRef.current !== token) return;
        const currentList = segmentsRef.current;
        if (idx < 0 || idx >= currentList.length) {
          setIsSpeaking(false);
          setIsPaused(false);
          return;
        }

        const seg = currentList[idx];
        if (skipCodeRef.current && seg.isCodeBlock) {
          const next = findAdjacentSentenceIndex(currentList, idx, 1, true);
          if (next === -1) {
            setIsSpeaking(false);
            setIsPaused(false);
            return;
          }
          advance(next);
          return;
        }

        setCurrentIndex(idx);
        onProgressRef.current?.(idx);

        const utterance = new SpeechSynthesisUtterance(seg.speechText);
        if (chosen) utterance.voice = chosen;
        utterance.rate = Math.max(0.5, Math.min(2.5, rateRef.current));

        utterance.onend = () => {
          if (runTokenRef.current !== token) return;
          const next = findAdjacentSentenceIndex(
            segmentsRef.current,
            idx,
            1,
            skipCodeRef.current
          );
          if (next === -1) {
            setIsSpeaking(false);
            setIsPaused(false);
          } else {
            advance(next);
          }
        };

        utterance.onerror = (ev) => {
          if (runTokenRef.current !== token) return;
          if (ev.error === 'interrupted' || ev.error === 'canceled') return;
          setIsSpeaking(false);
          setIsPaused(false);
          setError(
            !isOnline
              ? 'Playback failed while offline. Try selecting a Local (offline-ready) voice in Settings.'
              : `Speech playback error: ${ev.error}.`
          );
        };

        window.speechSynthesis.speak(utterance);
      };

      advance(target);
    },
    [isOnline]
  );

  const playOrResume = useCallback(() => {
    if (isPaused && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setIsSpeaking(true);
      return;
    }
    speakFromIndex(currentIndex);
  }, [isPaused, speakFromIndex, currentIndex]);

  const pause = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && isSpeaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [isSpeaking]);

  const replay = useCallback(() => {
    setCurrentIndex(0);
    onProgressRef.current?.(0);
    speakFromIndex(0);
  }, [speakFromIndex]);

  const jumpToSentence = useCallback(
    (index: number, autoStart = true) => {
      if (index < 0 || index >= segmentsRef.current.length) return;
      setCurrentIndex(index);
      onProgressRef.current?.(index);
      if (autoStart) {
        speakFromIndex(index);
      }
    },
    [speakFromIndex]
  );

  const nextSentence = useCallback(() => {
    const next = findAdjacentSentenceIndex(
      segmentsRef.current,
      currentIndex,
      1,
      skipCodeRef.current
    );
    if (next === -1) return;
    setCurrentIndex(next);
    onProgressRef.current?.(next);
    if (isSpeaking && !isPaused) {
      speakFromIndex(next);
    }
  }, [currentIndex, isSpeaking, isPaused, speakFromIndex]);

  const prevSentence = useCallback(() => {
    const prev = findAdjacentSentenceIndex(
      segmentsRef.current,
      currentIndex,
      -1,
      skipCodeRef.current
    );
    if (prev === -1) return;
    setCurrentIndex(prev);
    onProgressRef.current?.(prev);
    if (isSpeaking && !isPaused) {
      speakFromIndex(prev);
    }
  }, [currentIndex, isSpeaking, isPaused, speakFromIndex]);

  return {
    supported,
    voices,
    localVoicesCount,
    selectedVoiceOption,
    currentIndex,
    isSpeaking,
    isPaused,
    error,
    clearError: () => setError(null),
    playOrResume,
    pause,
    stop,
    replay,
    jumpToSentence,
    nextSentence,
    prevSentence,
    speakFromIndex,
  };
}
