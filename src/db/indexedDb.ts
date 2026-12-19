import type {
  AppSettings,
  Conversation,
  LocalNote,
  QueuedPrompt,
  ReadingProgress,
} from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { SEED_CONVERSATIONS, SEED_NOTES } from '../data/seedConversations';
import type { AudiseBackupPayload } from '../utils/backup';

const DB_NAME = 'audise-db';
const DB_VERSION = 1;

const STORES = {
  conversations: 'conversations',
  notes: 'notes',
  readingProgress: 'readingProgress',
  queuedPrompts: 'queuedPrompts',
  settings: 'settings',
  meta: 'meta',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      // Additive, non-destructive schema migrations: never delete user stores on upgrade.
      if (!db.objectStoreNames.contains(STORES.conversations)) {
        const store = db.createObjectStore(STORES.conversations, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.notes)) {
        const store = db.createObjectStore(STORES.notes, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.readingProgress)) {
        db.createObjectStore(STORES.readingProgress, { keyPath: 'conversationId' });
      }
      if (!db.objectStoreNames.contains(STORES.queuedPrompts)) {
        db.createObjectStore(STORES.queuedPrompts, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.settings)) {
        db.createObjectStore(STORES.settings, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open local database.'));
    };
  });

  return dbPromise;
}

function getAll<T>(storeName: string): Promise<T[]> {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve((req.result as T[]) ?? []);
        req.onerror = () => reject(req.error);
      })
  );
}

function getByKey<T>(storeName: string, key: string): Promise<T | undefined> {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => reject(req.error);
      })
  );
}

function putRecord<T>(storeName: string, value: T): Promise<void> {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(value);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      })
  );
}

function deleteRecord(storeName: string, key: string): Promise<void> {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      })
  );
}

function clearStore(storeName: string): Promise<void> {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      })
  );
}

export interface LoadedWorkspaceData {
  conversations: Conversation[];
  notes: LocalNote[];
  readingProgress: Record<string, ReadingProgress>;
  queuedPrompts: QueuedPrompt[];
  settings: AppSettings;
  storagePersisted: boolean;
}

export async function loadWorkspaceData(): Promise<LoadedWorkspaceData> {
  const seededFlag = await getByKey<{ key: string; value: boolean }>(STORES.meta, 'seeded');
  let conversations = await getAll<Conversation>(STORES.conversations);
  let notes = await getAll<LocalNote>(STORES.notes);

  if (!seededFlag && conversations.length === 0) {
    for (const conv of SEED_CONVERSATIONS) {
      await putRecord(STORES.conversations, conv);
    }
    for (const note of SEED_NOTES) {
      await putRecord(STORES.notes, note);
    }
    await putRecord(STORES.meta, { key: 'seeded', value: true });
    conversations = SEED_CONVERSATIONS;
    notes = SEED_NOTES;
  }

  conversations.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  notes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const progressList = await getAll<ReadingProgress>(STORES.readingProgress);
  const readingProgress: Record<string, ReadingProgress> = {};
  for (const item of progressList) {
    readingProgress[item.conversationId] = item;
  }

  const queuedPrompts = await getAll<QueuedPrompt>(STORES.queuedPrompts);
  queuedPrompts.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const storedSettings = await getByKey<{ key: string; value: Partial<AppSettings> }>(
    STORES.settings,
    'preferences'
  );
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(storedSettings?.value ?? {}),
  };

  let storagePersisted = false;
  if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
    try {
      storagePersisted = await navigator.storage.persisted();
      if (!storagePersisted && navigator.storage.persist) {
        storagePersisted = await navigator.storage.persist();
      }
    } catch {
      storagePersisted = false;
    }
  }

  return {
    conversations,
    notes,
    readingProgress,
    queuedPrompts,
    settings,
    storagePersisted,
  };
}

export const saveConversation = (conversation: Conversation) =>
  putRecord(STORES.conversations, conversation);

export const deleteConversation = async (id: string) => {
  await deleteRecord(STORES.conversations, id);
  await deleteRecord(STORES.readingProgress, id);
};

export const saveNote = (note: LocalNote) => putRecord(STORES.notes, note);

export const deleteNote = (id: string) => deleteRecord(STORES.notes, id);

export const saveReadingProgress = (progress: ReadingProgress) =>
  putRecord(STORES.readingProgress, progress);

export const saveQueuedPrompt = (prompt: QueuedPrompt) =>
  putRecord(STORES.queuedPrompts, prompt);

export const deleteQueuedPrompt = (id: string) =>
  deleteRecord(STORES.queuedPrompts, id);

export const saveSettings = (settings: AppSettings) =>
  putRecord(STORES.settings, { key: 'preferences', value: settings });

export const clearAllHistory = async () => {
  await clearStore(STORES.conversations);
  await clearStore(STORES.readingProgress);
  await clearStore(STORES.queuedPrompts);
  await putRecord(STORES.meta, { key: 'seeded', value: true });
};

export const restoreSampleConversations = async (): Promise<{
  conversations: Conversation[];
  notes: LocalNote[];
}> => {
  for (const conv of SEED_CONVERSATIONS) {
    await putRecord(STORES.conversations, conv);
  }
  for (const note of SEED_NOTES) {
    await putRecord(STORES.notes, note);
  }
  await putRecord(STORES.meta, { key: 'seeded', value: true });
  return {
    conversations: [...SEED_CONVERSATIONS].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    notes: [...SEED_NOTES].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  };
};

export const importBackupIntoDb = async (payload: AudiseBackupPayload): Promise<void> => {
  for (const conv of payload.conversations) {
    await putRecord(STORES.conversations, conv);
  }
  for (const note of payload.notes) {
    await putRecord(STORES.notes, note);
  }
  for (const prog of payload.readingProgress) {
    await putRecord(STORES.readingProgress, prog);
  }
  for (const q of payload.queuedPrompts) {
    await putRecord(STORES.queuedPrompts, q);
  }
  await putRecord(STORES.settings, { key: 'preferences', value: payload.settings });
  await putRecord(STORES.meta, { key: 'seeded', value: true });
};

export interface StorageEstimateInfo {
  usageBytes: number;
  quotaBytes: number;
  supported: boolean;
}

export async function getStorageEstimate(): Promise<StorageEstimateInfo> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        usageBytes: est.usage ?? 0,
        quotaBytes: est.quota ?? 0,
        supported: true,
      };
    } catch {
      return { usageBytes: 0, quotaBytes: 0, supported: false };
    }
  }
  return { usageBytes: 0, quotaBytes: 0, supported: false };
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
