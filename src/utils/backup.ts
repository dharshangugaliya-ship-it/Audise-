import type {
  AppSettings,
  Conversation,
  LocalNote,
  QueuedPrompt,
  ReadingProgress,
} from '../types';
import { DEFAULT_SETTINGS } from '../types';

export const BACKUP_SCHEMA_VERSION = 1;

export interface AudiseBackupPayload {
  app: 'AUDISE';
  schemaVersion: number;
  exportedAt: string;
  conversations: Conversation[];
  notes: LocalNote[];
  readingProgress: ReadingProgress[];
  queuedPrompts: QueuedPrompt[];
  settings: AppSettings;
}

export function createBackupPayload(data: {
  conversations: Conversation[];
  notes: LocalNote[];
  readingProgress: ReadingProgress[];
  queuedPrompts: QueuedPrompt[];
  settings: AppSettings;
}): AudiseBackupPayload {
  return {
    app: 'AUDISE',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    conversations: data.conversations,
    notes: data.notes,
    readingProgress: data.readingProgress,
    queuedPrompts: data.queuedPrompts,
    settings: data.settings,
  };
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: AudiseBackupPayload;
}

/**
 * Validates and normalizes an imported JSON backup file safely before writing
 * anything into IndexedDB.
 */
export function validateBackupPayload(rawJson: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'File is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Backup file structure is invalid.' };
  }

  const obj = parsed as Partial<AudiseBackupPayload>;
  if (obj.app !== 'AUDISE') {
    return { valid: false, error: 'This file is not an AUDISE backup.' };
  }
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion > BACKUP_SCHEMA_VERSION) {
    return { valid: false, error: 'Unsupported backup schema version.' };
  }
  if (!Array.isArray(obj.conversations)) {
    return { valid: false, error: 'Backup is missing conversations array.' };
  }

  const validConversations = obj.conversations.filter(
    (c): c is Conversation =>
      Boolean(c && typeof c.id === 'string' && typeof c.title === 'string' && Array.isArray(c.messages))
  );

  const validNotes = Array.isArray(obj.notes)
    ? obj.notes.filter((n): n is LocalNote => Boolean(n && typeof n.id === 'string' && typeof n.title === 'string'))
    : [];

  const validProgress = Array.isArray(obj.readingProgress)
    ? obj.readingProgress.filter(
        (p): p is ReadingProgress =>
          Boolean(p && typeof p.conversationId === 'string' && typeof p.messageId === 'string')
      )
    : [];

  const validQueue = Array.isArray(obj.queuedPrompts)
    ? obj.queuedPrompts.filter((q): q is QueuedPrompt => Boolean(q && typeof q.id === 'string' && typeof q.prompt === 'string'))
    : [];

  const mergedSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(obj.settings && typeof obj.settings === 'object' ? obj.settings : {}),
  };

  return {
    valid: true,
    payload: {
      app: 'AUDISE',
      schemaVersion: obj.schemaVersion,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      conversations: validConversations,
      notes: validNotes,
      readingProgress: validProgress,
      queuedPrompts: validQueue,
      settings: mergedSettings,
    },
  };
}
