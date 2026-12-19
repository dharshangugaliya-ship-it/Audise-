/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  Menu,
  MessageCircleQuestion,
  Moon,
  RefreshCw,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  ChatMessage,
  ContextAttachment,
  Conversation,
  DisplayMode,
  LocalNote,
  ProviderConnectionState,
  QueuedPrompt,
  ReadingProgress,
} from './types';
import { DEFAULT_SETTINGS } from './types';
import {
  clearAllHistory,
  deleteConversation,
  deleteNote,
  deleteQueuedPrompt,
  importBackupIntoDb,
  loadWorkspaceData,
  restoreSampleConversations,
  saveConversation,
  saveNote,
  saveQueuedPrompt,
  saveReadingProgress,
  saveSettings,
} from './db/indexedDb';
import { getActiveProvider } from './providers/registry';
import { useOnlineStatus, usePWAInstall, usePWAUpdate } from './hooks/usePWA';
import { useSpeechEngine } from './hooks/useSpeechEngine';
import { segmentResponseForReading } from './utils/sentences';
import { deriveConversationTitle, evaluateConnectivity } from './utils/connectivity';
import { createBackupPayload, validateBackupPayload } from './utils/backup';
import { buildPromptWithContext } from './utils/contextBuilder';
import { Sidebar } from './components/Sidebar';
import { MarkdownSentenceView } from './components/MarkdownSentenceView';
import { SpeechDock } from './components/SpeechDock';
import { Composer } from './components/Composer';
import { ContextDrawer } from './components/ContextDrawer';
import { CaptureResponseModal } from './components/CaptureResponseModal';
import { SplitCompanionPane } from './components/SplitCompanionPane';
import { SettingsModal } from './components/SettingsModal';
import { QuickAskModal } from './components/QuickAskModal';
import { PWAInstallButton } from './components/PWAInstallButton';

export default function App() {
  const provider = useMemo(() => getActiveProvider(), []);
  const browserOnline = useOnlineStatus();
  const pwaInstall = usePWAInstall();
  const pwaUpdate = usePWAUpdate();

  const [loading, setLoading] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notes, setNotes] = useState<LocalNote[]>([]);
  const [queuedPrompts, setQueuedPrompts] = useState<QueuedPrompt[]>([]);
  const [readingProgressMap, setReadingProgressMap] = useState<Record<string, ReadingProgress>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [storagePersisted, setStoragePersisted] = useState(false);

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('reading');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [contextDrawerOpen, setContextDrawerOpen] = useState(false);
  const [captureModalOpen, setCaptureModalOpen] = useState(false);
  const [quickAskOpen, setQuickAskOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [attachedContext, setAttachedContext] = useState<ContextAttachment | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Split mode adjustable pane ratio (percent for reader side)
  const [splitPercent, setSplitPercent] = useState(58);
  const draggingSplitRef = useRef(false);

  const [providerState, setProviderState] = useState<ProviderConnectionState>({
    code: browserOnline ? 'extension_missing' : 'offline',
    providerName: 'ChatGPT',
    lastCheckedAt: new Date().toISOString(),
    detail: 'Checking browser extension connection...',
  });

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3600);
  }, []);

  // Load persisted IndexedDB data on mount
  useEffect(() => {
    let active = true;
    loadWorkspaceData()
      .then((data) => {
        if (!active) return;
        setConversations(data.conversations);
        setNotes(data.notes);
        setQueuedPrompts(data.queuedPrompts);
        setReadingProgressMap(data.readingProgress);
        setSettings(data.settings);
        setDisplayMode(data.settings.defaultDisplayMode);
        setStoragePersisted(data.storagePersisted);
        setActiveConversationId(data.conversations[0]?.id ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
        showToast('Could not access IndexedDB. Changes may not persist offline.');
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  // Apply theme preference to <html> class for Tailwind v4 @custom-variant dark
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark =
        settings.theme === 'dark' || (settings.theme === 'system' && systemDark);
      root.classList.toggle('dark', shouldBeDark);
    };
    apply();
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme]);

  const refreshProviderStatus = useCallback(async () => {
    const next = await provider.checkStatus();
    setProviderState(next);
  }, [provider]);

  useEffect(() => {
    refreshProviderStatus();
  }, [browserOnline, refreshProviderStatus]);

  useEffect(() => {
    const onFocus = () => {
      refreshProviderStatus();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshProviderStatus();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshProviderStatus]);

  const connectivity = useMemo(
    () => evaluateConnectivity(browserOnline, providerState),
    [browserOnline, providerState]
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  // Focus on the latest assistant message for synchronized Reading Mode
  const activeAssistantMessage = useMemo(() => {
    if (!activeConversation) return null;
    for (let i = activeConversation.messages.length - 1; i >= 0; i--) {
      if (activeConversation.messages[i].role === 'assistant') {
        return activeConversation.messages[i];
      }
    }
    return null;
  }, [activeConversation]);

  const readingSegments = useMemo(() => {
    if (streamingText !== null) {
      return segmentResponseForReading('streaming', streamingText);
    }
    if (!activeAssistantMessage) return [];
    return segmentResponseForReading(activeAssistantMessage.id, activeAssistantMessage.content);
  }, [activeAssistantMessage, streamingText]);

  const initialSentenceIndex = useMemo(() => {
    if (!activeConversation || !activeAssistantMessage) return 0;
    const saved = readingProgressMap[activeConversation.id];
    if (saved && saved.messageId === activeAssistantMessage.id) {
      return saved.sentenceIndex;
    }
    return 0;
  }, [activeConversation, activeAssistantMessage, readingProgressMap]);

  const handleProgressPersist = useCallback(
    (sentenceIndex: number) => {
      if (!activeConversation || !activeAssistantMessage) return;
      const progress: ReadingProgress = {
        conversationId: activeConversation.id,
        messageId: activeAssistantMessage.id,
        sentenceIndex,
        updatedAt: new Date().toISOString(),
      };
      setReadingProgressMap((prev) => ({
        ...prev,
        [activeConversation.id]: progress,
      }));
      saveReadingProgress(progress).catch(() => {});
    },
    [activeConversation, activeAssistantMessage]
  );

  const speech = useSpeechEngine({
    segments: readingSegments,
    voiceURI: settings.voiceURI,
    rate: settings.speechRate,
    skipCodeBlocks: settings.skipCodeBlocks,
    initialSentenceIndex,
    isOnline: browserOnline,
    onProgressChange: handleProgressPersist,
  });

  // Stop speech when switching conversations
  useEffect(() => {
    speech.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConversationId]);

  // Keyboard shortcuts for fast desktop reading flow
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextDrawerOpen(false);
        setCaptureModalOpen(false);
        setQuickAskOpen(false);
        setSettingsOpen(false);
        setMobileSidebarOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.code === 'Space' && readingSegments.length > 0) {
        e.preventDefault();
        if (speech.isSpeaking && !speech.isPaused) {
          speech.pause();
        } else {
          speech.playOrResume();
        }
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        speech.nextSentence();
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        speech.prevSentence();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readingSegments.length, speech]);

  // Split pane drag handlers
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingSplitRef.current) return;
      const next = (e.clientX / window.innerWidth) * 100;
      setSplitPercent(Math.max(40, Math.min(72, Math.round(next))));
    };
    const onUp = () => {
      draggingSplitRef.current = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleUpdateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const handleToggleTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    handleUpdateSettings({ theme: isCurrentlyDark ? 'light' : 'dark' });
  };

  const handleNewConversation = () => {
    speech.stop();
    setActiveConversationId(null);
    setAttachedContext(null);
  };

  const handleDeleteConversation = async (id: string) => {
    await deleteConversation(id);
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeConversationId === id) {
        setActiveConversationId(next[0]?.id ?? null);
      }
      return next;
    });
    showToast('Conversation removed from local storage.');
  };

  const handleCreateNote = async (title: string, content: string) => {
    const now = new Date().toISOString();
    const note: LocalNote = {
      id: `note-${Date.now()}`,
      title,
      content,
      linkedConversationId: activeConversationId ?? undefined,
      createdAt: now,
      updatedAt: now,
    };
    await saveNote(note);
    setNotes((prev) => [note, ...prev]);
    showToast('Local note saved offline.');
  };

  const handleDeleteNote = async (id: string) => {
    await deleteNote(id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleDeleteQueued = async (id: string) => {
    await deleteQueuedPrompt(id);
    setQueuedPrompts((prev) => prev.filter((q) => q.id !== id));
  };

  const handleSendOrQueue = async (
    rawPrompt: string,
    overrideContext?: ContextAttachment,
    fromQueueId?: string,
    outboundPromptOverride?: string
  ) => {
    const contextToUse = overrideContext ?? attachedContext ?? undefined;
    const now = new Date().toISOString();

    if (!connectivity.canSubmitLive) {
      const queued: QueuedPrompt = {
        id: fromQueueId ?? `q-${Date.now()}`,
        conversationId: activeConversationId ?? undefined,
        prompt: rawPrompt,
        context: contextToUse,
        createdAt: now,
        status: 'queued',
        error: connectivity.label,
      };
      await saveQueuedPrompt(queued);
      setQueuedPrompts((prev) =>
        fromQueueId ? prev.map((q) => (q.id === fromQueueId ? queued : q)) : [...prev, queued]
      );
      setAttachedContext(null);
      showToast('Saved to offline outbox. No reply was fabricated.');
      return;
    }

    setIsSubmitting(true);
    setStreamingText('');
    const formattedPrompt = buildPromptWithContext(
      outboundPromptOverride ?? rawPrompt,
      contextToUse
    );

    try {
      const result = await provider.sendPrompt({
        requestId: `req-${Date.now()}`,
        prompt: formattedPrompt,
        externalConversationId: activeConversation?.externalConversationId,
        onStreamUpdate: (partial) => setStreamingText(partial),
      });

      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        content: rawPrompt,
        createdAt: now,
        source: 'chatgpt-extension',
        context: contextToUse,
      };
      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now() + 1}`,
        role: 'assistant',
        content: result.responseText,
        createdAt: new Date().toISOString(),
        source: 'chatgpt-extension',
        incomplete: result.incomplete,
      };

      const targetConv: Conversation = activeConversation
        ? {
            ...activeConversation,
            updatedAt: assistantMsg.createdAt,
            externalConversationId:
              result.externalConversationId ?? activeConversation.externalConversationId,
            messages: [...activeConversation.messages, userMsg, assistantMsg],
          }
        : {
            id: `conv-${Date.now()}`,
            title: deriveConversationTitle(rawPrompt),
            createdAt: now,
            updatedAt: assistantMsg.createdAt,
            source: 'chatgpt-extension',
            externalConversationId: result.externalConversationId,
            messages: [userMsg, assistantMsg],
          };

      await saveConversation(targetConv);
      setConversations((prev) => [targetConv, ...prev.filter((c) => c.id !== targetConv.id)]);
      setActiveConversationId(targetConv.id);
      setAttachedContext(null);
      if (fromQueueId) {
        await deleteQueuedPrompt(fromQueueId);
        setQueuedPrompts((prev) => prev.filter((q) => q.id !== fromQueueId));
      }
      if (result.warning) showToast(result.warning);
      if (settings.autoRead) {
        window.setTimeout(() => speech.speakFromIndex(0), 120);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Request failed.';
      const failed: QueuedPrompt = {
        id: fromQueueId ?? `q-${Date.now()}`,
        conversationId: activeConversationId ?? undefined,
        prompt: rawPrompt,
        context: contextToUse,
        createdAt: now,
        status: 'failed',
        error: message,
      };
      await saveQueuedPrompt(failed);
      setQueuedPrompts((prev) =>
        fromQueueId ? prev.map((q) => (q.id === fromQueueId ? failed : q)) : [...prev, failed]
      );
      showToast(`Preserved in outbox: ${message}`);
    } finally {
      setIsSubmitting(false);
      setStreamingText(null);
      refreshProviderStatus();
    }
  };

  const handleCaptureResponse = async ({
    question,
    response,
    startNew = false,
  }: {
    question: string;
    response: string;
    startNew?: boolean;
  }) => {
    const now = new Date().toISOString();
    const messagesToAdd: ChatMessage[] = [];
    if (question) {
      messagesToAdd.push({
        id: `msg-u-${Date.now()}`,
        role: 'user',
        content: question,
        createdAt: now,
        source: 'manual-import',
      });
    }
    messagesToAdd.push({
      id: `msg-a-${Date.now() + 1}`,
      role: 'assistant',
      content: response,
      createdAt: now,
      source: 'manual-import',
    });

    const target: Conversation =
      !startNew && activeConversation
        ? {
            ...activeConversation,
            updatedAt: now,
            messages: [...activeConversation.messages, ...messagesToAdd],
          }
        : {
            id: `conv-${Date.now()}`,
            title: deriveConversationTitle(question || response.slice(0, 60)),
            createdAt: now,
            updatedAt: now,
            source: 'manual-import',
            messages: messagesToAdd,
          };

    await saveConversation(target);
    setConversations((prev) => [target, ...prev.filter((c) => c.id !== target.id)]);
    setActiveConversationId(target.id);
    showToast('Captured response saved locally in IndexedDB.');
    if (settings.autoRead) {
      window.setTimeout(() => speech.speakFromIndex(0), 150);
    }
  };

  const handleOpenChatGPT = async () => {
    const focused = await provider.openProviderTab?.();
    if (!focused) {
      const link = document.createElement('a');
      link.href = 'https://chatgpt.com/';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Opened ChatGPT in a new tab. Copy the reply back here to listen offline.');
    }
  };

  const handleExportBackup = () => {
    const payload = createBackupPayload({
      conversations,
      notes,
      readingProgress: Object.values(readingProgressMap),
      queuedPrompts,
      settings,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audise-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSON backup exported.');
  };

  const handleImportBackup = async (rawJson: string): Promise<{ ok: boolean; message: string }> => {
    const result = validateBackupPayload(rawJson);
    if (!result.valid || !result.payload) {
      return { ok: false, message: result.error ?? 'Backup could not be imported.' };
    }
    await importBackupIntoDb(result.payload);
    const refreshed = await loadWorkspaceData();
    setConversations(refreshed.conversations);
    setNotes(refreshed.notes);
    setQueuedPrompts(refreshed.queuedPrompts);
    setReadingProgressMap(refreshed.readingProgress);
    setSettings(refreshed.settings);
    setActiveConversationId(refreshed.conversations[0]?.id ?? null);
    return {
      ok: true,
      message: `Imported ${result.payload.conversations.length} conversation${
        result.payload.conversations.length === 1 ? '' : 's'
      } and ${result.payload.notes.length} note${result.payload.notes.length === 1 ? '' : 's'}.`,
    };
  };

  const handleRestoreSamples = async () => {
    const restored = await restoreSampleConversations();
    setConversations((prev) => {
      const ids = new Set(restored.conversations.map((c) => c.id));
      return [...restored.conversations, ...prev.filter((c) => !ids.has(c.id))];
    });
    setNotes((prev) => {
      const ids = new Set(restored.notes.map((n) => n.id));
      return [...restored.notes, ...prev.filter((n) => !ids.has(n.id))];
    });
    setActiveConversationId((prev) => prev ?? restored.conversations[0]?.id ?? null);
  };

  const handleClearHistory = async () => {
    speech.stop();
    await clearAllHistory();
    setConversations([]);
    setReadingProgressMap({});
    setQueuedPrompts([]);
    setActiveConversationId(null);
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      showToast('Clipboard copy failed.');
    }
  };

  const isCompact = displayMode === 'compact';
  const isSplit = displayMode === 'split';

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F8F9FA] dark:bg-[#0B0F14] text-[#0F172A] dark:text-[#F1F5F9]">
      {/* Desktop sidebar */}
      {sidebarOpen && !isCompact && (
        <div className="hidden md:block w-[264px] shrink-0 h-full">
          <Sidebar
            conversations={conversations}
            notes={notes}
            queuedPrompts={queuedPrompts}
            activeConversationId={activeConversationId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectConversation={setActiveConversationId}
            onNewConversation={handleNewConversation}
            onDeleteConversation={handleDeleteConversation}
            onCreateNote={handleCreateNote}
            onDeleteNote={handleDeleteNote}
            onRetryQueued={(item) => handleSendOrQueue(item.prompt, item.context, item.id)}
            onDeleteQueued={handleDeleteQueued}
            canSubmitLive={connectivity.canSubmitLive}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </div>
      )}

      {/* Mobile slide-over sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="w-[280px] max-w-[85vw] h-full shadow-2xl">
            <Sidebar
              conversations={conversations}
              notes={notes}
              queuedPrompts={queuedPrompts}
              activeConversationId={activeConversationId}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectConversation={setActiveConversationId}
              onNewConversation={handleNewConversation}
              onDeleteConversation={handleDeleteConversation}
              onCreateNote={handleCreateNote}
              onDeleteNote={handleDeleteNote}
              onRetryQueued={(item) => handleSendOrQueue(item.prompt, item.context, item.id)}
              onDeleteQueued={handleDeleteQueued}
              canSubmitLive={connectivity.canSubmitLive}
              onOpenSettings={() => setSettingsOpen(true)}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
          </div>
          <button
            type="button"
            aria-label="Close sidebar overlay"
            onClick={() => setMobileSidebarOpen(false)}
            className="flex-1 bg-slate-950/40"
          />
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex flex-1 min-w-0 flex-col h-full">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E141B] px-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open workspace menu"
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            {!isCompact && (
              <button
                type="button"
                onClick={() => setSidebarOpen((s) => !s)}
                aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
                className="hidden md:inline-flex p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <Menu className="h-4 w-4" />
              </button>
            )}
            <h1 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
              {activeConversation ? activeConversation.title : 'AUDISE'}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Honest connectivity label */}
            <button
              type="button"
              onClick={refreshProviderStatus}
              title={connectivity.actionHint}
              className="hidden lg:inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
            >
              {connectivity.isOffline ? (
                <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              ) : connectivity.canSubmitLive ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Wifi className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span>{connectivity.label}</span>
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle light or dark theme"
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <Sun className="h-4 w-4 hidden dark:block" />
              <Moon className="h-4 w-4 block dark:hidden" />
            </button>

            <PWAInstallButton
              isInstallable={pwaInstall.isInstallable}
              isInstalled={pwaInstall.isInstalled}
              isIOS={pwaInstall.isIOS}
              onInstall={pwaInstall.install}
            />
          </div>
        </header>

        {/* Sub-toolbar for Display Modes (keeps top bar clean) */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-[#F8F9FA] dark:bg-[#0B0F14] px-4 py-2">
          <div
            role="tablist"
            aria-label="Display mode"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5"
          >
            {(['reading', 'compact', 'split'] as DisplayMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={displayMode === mode}
                onClick={() => setDisplayMode(mode)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  displayMode === mode
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            {isCompact && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
              >
                Settings
              </button>
            )}
            <span className="hidden sm:inline whitespace-nowrap">
              Space to play/pause · Click any sentence to jump
            </span>
          </div>
        </div>

        {/* Non-interrupting update banner */}
        {pwaUpdate.needRefresh && (
          <div className="flex items-center justify-between gap-3 border-b border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/40 px-4 py-2 text-xs text-blue-900 dark:text-blue-200">
            <span>A newer version of AUDISE is ready. Your local conversations stay intact.</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (!speech.isSpeaking) {
                    pwaUpdate.applyUpdate();
                  } else {
                    speech.stop();
                    pwaUpdate.applyUpdate();
                  }
                }}
                className="inline-flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 font-medium text-white hover:bg-blue-700"
              >
                <RefreshCw className="h-3 w-3" />
                Update now
              </button>
              <button
                type="button"
                onClick={pwaUpdate.dismissUpdate}
                aria-label="Later"
                className="p-1 rounded hover:bg-blue-100 dark:hover:bg-blue-900/60"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Offline / Toast notices */}
        {connectivity.isOffline && (
          <div className="flex items-center gap-2 border-b border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/35 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>
              Offline mode — Saved conversations, notes, search, and local speech remain active. New questions are queued safely.
            </span>
          </div>
        )}

        {/* Central workspace viewport */}
        <div
          className={`flex flex-1 min-h-0 overflow-hidden relative ${
            isSplit ? 'flex-col lg:flex-row' : 'flex-row'
          }`}
        >
          {/* Reader pane */}
          <main
            className={`flex min-w-0 flex-col overflow-hidden ${
              isSplit ? 'flex-[1_1_55%] lg:h-full' : 'flex-1 h-full'
            }`}
            style={isSplit ? { flexBasis: `${splitPercent}%` } : undefined}
          >
            <div className="flex-1 overflow-y-auto px-5 py-8 md:px-10">
              <div
                className={`mx-auto ${
                  isCompact ? 'max-w-lg' : 'max-w-[70ch]'
                }`}
              >
                {loading ? (
                  <div className="space-y-4 animate-pulse">
                    <div className="h-7 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-4 w-11/12 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
                  </div>
                ) : !activeConversation && streamingText === null ? (
                  <div className="py-12 space-y-6">
                    <div className="space-y-2">
                      <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                        Intelligence beside your workspace.
                      </h2>
                      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        AUDISE pairs with your authenticated ChatGPT session via a lightweight browser extension, saves every response locally in IndexedDB, and reads it aloud offline with synchronized sentence highlighting.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setCaptureModalOpen(true)}
                        className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
                      >
                        <ClipboardPaste className="h-3.5 w-3.5" />
                        Capture ChatGPT response
                      </button>
                      <button
                        type="button"
                        onClick={() => setContextDrawerOpen(true)}
                        className="inline-flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        Supply context text
                      </button>
                      {conversations.length === 0 && (
                        <button
                          type="button"
                          onClick={handleRestoreSamples}
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Restore sample entries
                        </button>
                      )}
                    </div>

                    <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs text-slate-600 dark:text-slate-400">
                      <div className="space-y-1">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          Current connection
                        </div>
                        <p>{connectivity.actionHint}</p>
                      </div>
                      <div className="space-y-1">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          Local voices ready
                        </div>
                        <p>
                          {speech.localVoicesCount > 0
                            ? `${speech.localVoicesCount} offline-capable voice${
                                speech.localVoicesCount === 1 ? '' : 's'
                              } detected on this device.`
                            : 'Open Settings to inspect available browser and Windows speech voices.'}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {/* Render conversation thread */}
                    {activeConversation?.messages.map((msg) => {
                      const isPrimaryReaderMessage =
                        activeAssistantMessage?.id === msg.id && streamingText === null;

                      if (msg.role === 'user') {
                        return (
                          <div
                            key={msg.id}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] px-4 py-3.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                              <span>Your question</span>
                              <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <p className="mt-1.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                              {msg.content}
                            </p>
                            {msg.context && (
                              <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                                Context: {msg.context.label}
                                {msg.context.sourceName ? ` · ${msg.context.sourceName}` : ''}
                              </div>
                            )}
                          </div>
                        );
                      }

                      return (
                        <article key={msg.id} className="space-y-3">
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {msg.source === 'sample'
                                  ? 'Sample reading entry'
                                  : msg.source === 'manual-import'
                                  ? 'Captured ChatGPT response'
                                  : 'ChatGPT response'}
                              </span>
                              {msg.incomplete && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-amber-700 dark:text-amber-300">
                                    May be incomplete
                                  </span>
                                </>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(msg)}
                                aria-label="Copy response"
                                className="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
                              >
                                <Copy className="h-3.5 w-3.5" />
                                {copiedId === msg.id ? 'Copied' : 'Copy'}
                              </button>
                              <button
                                type="button"
                                onClick={handleExportBackup}
                                aria-label="Export backup"
                                className="hidden sm:inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Export
                              </button>
                            </div>
                          </div>

                          {isPrimaryReaderMessage ? (
                            <MarkdownSentenceView
                              segments={readingSegments}
                              activeIndex={speech.currentIndex}
                              isSpeaking={speech.isSpeaking && !speech.isPaused}
                              skipCodeBlocks={settings.skipCodeBlocks}
                              onSentenceClick={(idx) => speech.jumpToSentence(idx, true)}
                            />
                          ) : (
                            <MarkdownSentenceView
                              segments={segmentResponseForReading(msg.id, msg.content)}
                              activeIndex={-1}
                              isSpeaking={false}
                              skipCodeBlocks={settings.skipCodeBlocks}
                              autoScroll={false}
                              onSentenceClick={() => {}}
                            />
                          )}
                        </article>
                      );
                    })}

                    {streamingText !== null && (
                      <article className="space-y-3">
                        <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
                          Receiving live response from ChatGPT...
                        </div>
                        <MarkdownSentenceView
                          segments={readingSegments}
                          activeIndex={-1}
                          isSpeaking={false}
                          skipCodeBlocks={settings.skipCodeBlocks}
                          autoScroll={false}
                          onSentenceClick={() => {}}
                        />
                      </article>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom docked Speech Controls + Composer */}
            <SpeechDock
              totalSegments={readingSegments.length}
              currentIndex={speech.currentIndex}
              isSpeaking={speech.isSpeaking}
              isPaused={speech.isPaused}
              rate={settings.speechRate}
              skipCodeBlocks={settings.skipCodeBlocks}
              selectedVoice={speech.selectedVoiceOption}
              error={speech.error}
              compact={isCompact}
              onPlayOrResume={speech.playOrResume}
              onPause={speech.pause}
              onStop={speech.stop}
              onReplay={speech.replay}
              onPrev={speech.prevSentence}
              onNext={speech.nextSentence}
              onRateChange={(r) => handleUpdateSettings({ speechRate: r })}
              onToggleSkipCode={() =>
                handleUpdateSettings({ skipCodeBlocks: !settings.skipCodeBlocks })
              }
              onClearError={speech.clearError}
            />

            <Composer
              connectivity={connectivity}
              attachedContext={attachedContext}
              isSubmitting={isSubmitting}
              compact={isCompact}
              onClearContext={() => setAttachedContext(null)}
              onOpenContextDrawer={() => setContextDrawerOpen(true)}
              onOpenCaptureModal={() => setCaptureModalOpen(true)}
              onSubmit={(prompt) => handleSendOrQueue(prompt)}
            />
          </main>

          {/* Draggable divider & honest Split Mode companion pane */}
          {isSplit && (
            <>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize split panes"
                onPointerDown={() => {
                  draggingSplitRef.current = true;
                }}
                className="hidden lg:block w-1.5 cursor-col-resize bg-transparent hover:bg-blue-500/30 transition-colors shrink-0"
              />
              <div className="flex-1 min-w-0 lg:min-w-[280px] lg:h-full overflow-y-auto border-t lg:border-t-0 border-slate-200 dark:border-slate-800">
                <SplitCompanionPane
                  connectivity={connectivity}
                  providerDetail={providerState.detail}
                  extensionVersion={providerState.extensionVersion}
                  onRefreshStatus={refreshProviderStatus}
                  onOpenChatGPT={handleOpenChatGPT}
                  onCaptureResponse={({ question, response }) =>
                    handleCaptureResponse({ question, response, startNew: false })
                  }
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Transient non-blocking toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 right-4 z-50 max-w-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-100 px-4 py-2.5 text-xs font-medium text-white dark:text-slate-900 shadow-lg"
        >
          {toast}
        </div>
      )}

      {/* Floating Quick Ask & Math Solver shortcut symbol */}
      <button
        type="button"
        onClick={() => setQuickAskOpen(true)}
        aria-label="Open Quick Ask and Math Solver"
        title="Quick Ask & Math Solver"
        className={`fixed z-30 bottom-[180px] sm:bottom-[168px] ${
          isSplit ? 'right-5 lg:right-[calc(42%+20px)]' : 'right-5'
        } inline-flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700 hover:scale-105 active:scale-95 transition-all duration-150`}
      >
        <MessageCircleQuestion className="h-5 w-5" />
      </button>

      {/* Drawers & Modals */}
      <QuickAskModal
        open={quickAskOpen}
        connectivity={connectivity}
        isSubmitting={isSubmitting}
        onClose={() => setQuickAskOpen(false)}
        onOpenChatGPT={handleOpenChatGPT}
        onSubmitPrompt={(rawQuestion, styledPrompt) => {
          handleSendOrQueue(rawQuestion, undefined, undefined, styledPrompt);
        }}
      />

      <ContextDrawer
        open={contextDrawerOpen}
        currentContext={attachedContext}
        onClose={() => setContextDrawerOpen(false)}
        onAttach={setAttachedContext}
      />

      <CaptureResponseModal
        open={captureModalOpen}
        hasActiveConversation={Boolean(activeConversation)}
        onClose={() => setCaptureModalOpen(false)}
        onSave={handleCaptureResponse}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        voices={speech.voices}
        localVoicesCount={speech.localVoicesCount}
        storagePersisted={storagePersisted}
        pwaInstallable={pwaInstall.isInstallable}
        pwaInstalled={pwaInstall.isInstalled}
        pwaUpdateAvailable={pwaUpdate.needRefresh}
        isIOS={pwaInstall.isIOS}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onInstallPWA={pwaInstall.install}
        onApplyUpdate={() => pwaUpdate.applyUpdate()}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onRestoreSamples={handleRestoreSamples}
        onClearHistory={handleClearHistory}
      />
    </div>
  );
}
