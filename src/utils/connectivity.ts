import type { ProviderConnectionState, ProviderStatusCode } from '../types';

export interface ConnectivityEvaluation {
  code: ProviderStatusCode;
  canSubmitLive: boolean;
  label: string;
  actionHint: string;
  isOffline: boolean;
}

/**
 * Combines browser network status with actual ChatGPT extension/session verification.
 * Never assumes ChatGPT is reachable solely from navigator.onLine.
 */
export function evaluateConnectivity(
  browserOnline: boolean,
  providerState: ProviderConnectionState
): ConnectivityEvaluation {
  if (!browserOnline) {
    return {
      code: 'offline',
      canSubmitLive: false,
      label: 'Offline mode',
      actionHint:
        'Internet is unavailable. Saved conversations, search, notes, and local voices remain available. New questions will be saved to your outbox.',
      isOffline: true,
    };
  }

  switch (providerState.code) {
    case 'connected':
      return {
        code: 'connected',
        canSubmitLive: true,
        label: 'ChatGPT connected',
        actionHint: 'Extension bridge and authenticated ChatGPT tab are ready.',
        isOffline: false,
      };
    case 'auth_required':
      return {
        code: 'auth_required',
        canSubmitLive: false,
        label: 'Sign in to ChatGPT',
        actionHint:
          'Browser extension is active, but the ChatGPT tab requires sign-in. AUDISE never asks for your password.',
        isOffline: false,
      };
    case 'busy':
      return {
        code: 'busy',
        canSubmitLive: false,
        label: 'Waiting for response',
        actionHint:
          'A request is already running in ChatGPT. Duplicate submissions are paused until it finishes.',
        isOffline: false,
      };
    case 'unreachable':
      return {
        code: 'unreachable',
        canSubmitLive: false,
        label: 'ChatGPT unreachable',
        actionHint:
          'Browser reports online, but ChatGPT did not respond. Check your open tab or network connection.',
        isOffline: false,
      };
    case 'extension_missing':
    default:
      return {
        code: 'extension_missing',
        canSubmitLive: false,
        label: 'Extension not connected',
        actionHint:
          'Load the AUDISE browser extension in Chrome or Edge to send prompts directly. You can also queue questions or paste a real ChatGPT response manually.',
        isOffline: false,
      };
  }
}

/**
 * Generates a concise title for a new conversation from the first prompt.
 */
export function deriveConversationTitle(prompt: string): string {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Untitled Conversation';
  if (clean.length <= 52) return clean;
  return `${clean.slice(0, 49).trimEnd()}...`;
}
