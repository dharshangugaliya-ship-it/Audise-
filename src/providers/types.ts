import type { ProviderConnectionState } from '../types';

export interface ProviderSendOptions {
  requestId: string;
  prompt: string;
  externalConversationId?: string;
  onStreamUpdate?: (partialText: string) => void;
}

export interface ProviderSendResult {
  responseText: string;
  externalConversationId?: string;
  incomplete?: boolean;
  warning?: string;
}

export interface ProviderCapabilities {
  supportsLiveStreaming: boolean;
  supportsSessionReuse: boolean;
  requiresBrowserExtension: boolean;
  supportsTabFocus: boolean;
}

export interface AIProviderAdapter {
  id: string;
  name: string;
  getCapabilities(): ProviderCapabilities;
  checkStatus(): Promise<ProviderConnectionState>;
  sendPrompt(options: ProviderSendOptions): Promise<ProviderSendResult>;
  openProviderTab?(): Promise<boolean>;
}
