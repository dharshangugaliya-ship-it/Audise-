import { ChatGPTExtensionAdapter } from './extensionBridge';
import type { AIProviderAdapter } from './types';

const defaultAdapter = new ChatGPTExtensionAdapter();

const providers: Record<string, AIProviderAdapter> = {
  [defaultAdapter.id]: defaultAdapter,
};

export function getActiveProvider(): AIProviderAdapter {
  return defaultAdapter;
}

export function listProviders(): AIProviderAdapter[] {
  return Object.values(providers);
}
