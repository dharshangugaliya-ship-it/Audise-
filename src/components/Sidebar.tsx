import React, { useState } from 'react';
import {
  FileText,
  Inbox,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation, LocalNote, QueuedPrompt } from '../types';

type SidebarTab = 'chats' | 'notes' | 'outbox';

interface SidebarProps {
  conversations: Conversation[];
  notes: LocalNote[];
  queuedPrompts: QueuedPrompt[];
  activeConversationId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onCreateNote: (title: string, content: string) => void;
  onDeleteNote: (id: string) => void;
  onRetryQueued: (item: QueuedPrompt) => void;
  onDeleteQueued: (id: string) => void;
  canSubmitLive: boolean;
  onOpenSettings: () => void;
  onCloseMobile?: () => void;
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  notes,
  queuedPrompts,
  activeConversationId,
  searchQuery,
  onSearchChange,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onCreateNote,
  onDeleteNote,
  onRetryQueued,
  onDeleteQueued,
  canSubmitLive,
  onOpenSettings,
  onCloseMobile,
}) => {
  const [tab, setTab] = useState<SidebarTab>('chats');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [showNoteForm, setShowNoteForm] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredConversations = normalizedQuery
    ? conversations.filter(
        (c) =>
          c.title.toLowerCase().includes(normalizedQuery) ||
          c.messages.some((m) => m.content.toLowerCase().includes(normalizedQuery))
      )
    : conversations;

  const filteredNotes = normalizedQuery
    ? notes.filter(
        (n) =>
          n.title.toLowerCase().includes(normalizedQuery) ||
          n.content.toLowerCase().includes(normalizedQuery)
      )
    : notes;

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteContent.trim()) return;
    onCreateNote(noteTitle.trim() || 'Untitled note', noteContent.trim());
    setNoteTitle('');
    setNoteContent('');
    setShowNoteForm(false);
  };

  return (
    <aside
      aria-label="Workspace navigation"
      className="flex h-full w-full flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E141B]"
    >
      {/* Top sidebar actions */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4 border-b border-slate-200 dark:border-slate-800">
        <span className="font-display text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
          AUDISE
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onNewConversation();
              onCloseMobile?.();
            }}
            aria-label="New conversation"
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search local history..."
            aria-label="Search local history"
            className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121821] py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Segmented filter tabs */}
      <div className="px-3 pb-2">
        <div
          role="tablist"
          aria-label="Library sections"
          className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'chats'}
            onClick={() => setTab('chats')}
            className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'chats'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <MessageSquare className="h-3 w-3" />
            Chats
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'notes'}
            onClick={() => setTab('notes')}
            className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'notes'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="h-3 w-3" />
            Notes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'outbox'}
            onClick={() => setTab('outbox')}
            className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
              tab === 'outbox'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Inbox className="h-3 w-3" />
            Outbox{queuedPrompts.length > 0 ? ` (${queuedPrompts.length})` : ''}
          </button>
        </div>
      </div>

      {/* Scrollable section body */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {tab === 'chats' && (
          <>
            {filteredConversations.length === 0 ? (
              <div className="px-2 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                {normalizedQuery
                  ? 'No local conversations match your search.'
                  : 'No saved conversations yet. Start a new conversation or paste a ChatGPT response.'}
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                const sourceLabel = conv.isSample
                  ? 'Sample'
                  : conv.source === 'manual-import'
                  ? 'Captured'
                  : 'ChatGPT';
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-start gap-1 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onCloseMobile?.();
                      }}
                      className="flex-1 min-w-0 px-2.5 py-2.5 text-left"
                    >
                      <div
                        className={`truncate text-xs font-medium ${
                          isActive
                            ? 'text-blue-700 dark:text-blue-300'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {conv.title}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>{sourceLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDate(conv.updatedAt)}</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(conv.id)}
                      aria-label={`Delete conversation "${conv.title}"`}
                      className="mt-2 mr-1.5 p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 opacity-60 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </>
        )}

        {tab === 'notes' && (
          <div className="space-y-2">
            {!showNoteForm ? (
              <button
                type="button"
                onClick={() => setShowNoteForm(true)}
                className="w-full rounded-md border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
              >
                + Add local note
              </button>
            ) : (
              <form onSubmit={handleSaveNote} className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121821] p-2.5">
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note title"
                  aria-label="Note title"
                  className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F14] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
                <textarea
                  rows={3}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Saved offline on this device..."
                  aria-label="Note content"
                  className="w-full resize-none rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F14] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNoteForm(false);
                      setNoteTitle('');
                      setNoteContent('');
                    }}
                    className="px-2.5 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Save note
                  </button>
                </div>
              </form>
            )}

            {filteredNotes.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No local notes saved yet.
              </p>
            ) : (
              filteredNotes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-100 break-words">
                      {note.title}
                    </h4>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      aria-label={`Delete note "${note.title}"`}
                      className="p-0.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap break-words">
                    {note.content}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'outbox' && (
          <div className="space-y-2">
            {queuedPrompts.length === 0 ? (
              <div className="px-2 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Your offline outbox is empty. Questions written while offline or disconnected are preserved here safely.
              </div>
            ) : (
              queuedPrompts.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-2.5 space-y-2"
                >
                  <p className="text-xs text-slate-800 dark:text-slate-100 line-clamp-3">
                    {item.prompt}
                  </p>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {item.status === 'failed' ? 'Failed' : 'Queued'} · {formatShortDate(item.createdAt)}
                  </div>
                  {item.error && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">{item.error}</p>
                  )}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onDeleteQueued(item.id)}
                      aria-label="Remove queued prompt"
                      className="text-[11px] text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => onRetryQueued(item)}
                      disabled={!canSubmitLive}
                      className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-700 disabled:opacity-40"
                    >
                      Send now
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Bottom Settings button */}
      <div className="border-t border-slate-200 dark:border-slate-800 p-3">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile?.();
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
        >
          <Settings className="h-4 w-4 shrink-0" />
          Settings & Backup
        </button>
      </div>
    </aside>
  );
};
