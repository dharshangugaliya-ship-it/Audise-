export type DisplayMode = 'reading' | 'compact' | 'split';

export type ThemePreference = 'system' | 'light' | 'dark';

export type MessageRole = 'user' | 'assistant';

export type MessageSource =
  | 'chatgpt-extension'
  | 'manual-import'
  | 'sample';

export interface ContextAttachment {
  kind: 'selected-text' | 'clipboard' | 'code-error' | 'document';
  label: string;
  content: string;
  sourceName?: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  source: MessageSource;
  context?: ContextAttachment;
  incomplete?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
  source: MessageSource;
  externalConversationId?: string;
  isSample?: boolean;
}

export interface ReadingProgress {
  conversationId: string;
  messageId: string;
  sentenceIndex: number;
  updatedAt: string;
}

export interface LocalNote {
  id: string;
  title: string;
  content: string;
  linkedConversationId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QueuedPrompt {
  id: string;
  conversationId?: string;
  prompt: string;
  context?: ContextAttachment;
  createdAt: string;
  status: 'queued' | 'sending' | 'failed';
  error?: string;
}

export interface AppSettings {
  theme: ThemePreference;
  voiceURI: string;
  speechRate: number;
  autoRead: boolean;
  skipCodeBlocks: boolean;
  defaultDisplayMode: DisplayMode;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  voiceURI: '',
  speechRate: 1.0,
  autoRead: true,
  skipCodeBlocks: true,
  defaultDisplayMode: 'reading',
};

export interface SentenceSegment {
  id: string;
  index: number;
  blockIndex: number;
  text: string;
  speechText: string;
  isCodeBlock: boolean;
  language?: string;
}

export type ProviderStatusCode =
  | 'connected'
  | 'extension_missing'
  | 'auth_required'
  | 'offline'
  | 'unreachable'
  | 'busy';

export interface ProviderConnectionState {
  code: ProviderStatusCode;
  providerName: string;
  extensionVersion?: string;
  tabOpen?: boolean;
  authenticated?: boolean;
  lastCheckedAt: string;
  detail: string;
}
