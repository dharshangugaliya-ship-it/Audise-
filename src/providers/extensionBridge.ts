import type { ProviderConnectionState } from '../types';
import type { AIProviderAdapter, ProviderSendOptions, ProviderSendResult } from './types';

const BRIDGE_SOURCE_APP = 'AUDISE_APP';
const BRIDGE_SOURCE_EXT = 'AUDISE_EXTENSION';

interface ExtensionMessage {
  source: string;
  type: string;
  requestId?: string;
  payload?: Record<string, unknown>;
}

/**
 * Communicates with the AUDISE Chrome/Edge MV3 companion extension using
 * strictly origin-checked window.postMessage events.
 * Never fabricates responses when the extension or authenticated ChatGPT tab is missing.
 */
export class ChatGPTExtensionAdapter implements AIProviderAdapter {
  public readonly id = 'chatgpt-extension';
  public readonly name = 'ChatGPT (Browser Extension)';
  private inFlightRequestId: string | null = null;

  getCapabilities() {
    return {
      supportsLiveStreaming: true,
      supportsSessionReuse: true,
      requiresBrowserExtension: true,
      supportsTabFocus: true,
    };
  }

  private getAllowedOrigin(): string {
    return typeof window !== 'undefined' ? window.location.origin : '';
  }

  private request<T>(
    type: string,
    payload: Record<string, unknown>,
    timeoutMs: number,
    onStream?: (partialText: string) => void,
    customRequestId?: string
  ): Promise<T> {
    if (typeof window === 'undefined') {
      return Promise.reject(new Error('Browser window is unavailable.'));
    }

    const requestId = customRequestId ?? `audise-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const allowedOrigin = this.getAllowedOrigin();

    return new Promise<T>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        window.removeEventListener('message', handleMessage);
        reject(new Error('EXTENSION_TIMEOUT'));
      }, timeoutMs);

      const handleMessage = (event: MessageEvent) => {
        if (event.source !== window) return;
        if (allowedOrigin && event.origin !== allowedOrigin) return;

        const data = event.data as ExtensionMessage | undefined;
        if (!data || data.source !== BRIDGE_SOURCE_EXT) return;
        if (data.requestId && data.requestId !== requestId) return;

        if (data.type === 'AUDISE_RESPONSE_STREAM' && onStream) {
          const partial = typeof data.payload?.partialText === 'string' ? data.payload.partialText : '';
          if (partial) onStream(partial);
          return;
        }

        if (data.type === 'AUDISE_ERROR') {
          window.clearTimeout(timer);
          window.removeEventListener('message', handleMessage);
          const message = typeof data.payload?.message === 'string'
            ? data.payload.message
            : 'ChatGPT extension reported an error.';
          reject(new Error(message));
          return;
        }

        if (
          data.type === 'AUDISE_PONG' ||
          data.type === 'AUDISE_RESPONSE_COMPLETE' ||
          data.type === 'AUDISE_TAB_OPENED'
        ) {
          window.clearTimeout(timer);
          window.removeEventListener('message', handleMessage);
          resolve((data.payload ?? {}) as T);
        }
      };

      window.addEventListener('message', handleMessage);

      const outbound: ExtensionMessage = {
        source: BRIDGE_SOURCE_APP,
        type,
        requestId,
        payload,
      };
      window.postMessage(outbound, allowedOrigin || '*');
    });
  }

  async checkStatus(): Promise<ProviderConnectionState> {
    const now = new Date().toISOString();

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        code: 'offline',
        providerName: 'ChatGPT',
        lastCheckedAt: now,
        detail: 'No internet connection detected.',
      };
    }

    if (this.inFlightRequestId) {
      return {
        code: 'busy',
        providerName: 'ChatGPT',
        lastCheckedAt: now,
        detail: 'Waiting for the active ChatGPT response to finish.',
      };
    }

    try {
      const pong = await this.request<{
        extensionVersion?: string;
        tabOpen?: boolean;
        authenticated?: boolean;
        reachable?: boolean;
        detail?: string;
      }>('AUDISE_PING', {}, 3500);

      if (pong.reachable === false) {
        return {
          code: 'unreachable',
          providerName: 'ChatGPT',
          extensionVersion: pong.extensionVersion,
          tabOpen: pong.tabOpen,
          authenticated: pong.authenticated,
          lastCheckedAt: now,
          detail:
            pong.detail || 'Extension is installed, but ChatGPT could not be reached.',
        };
      }

      if (pong.authenticated === false) {
        return {
          code: 'auth_required',
          providerName: 'ChatGPT',
          extensionVersion: pong.extensionVersion,
          tabOpen: pong.tabOpen,
          authenticated: false,
          lastCheckedAt: now,
          detail:
            pong.detail || 'Please sign in to ChatGPT in your Chrome or Edge tab.',
        };
      }

      return {
        code: 'connected',
        providerName: 'ChatGPT',
        extensionVersion: pong.extensionVersion,
        tabOpen: pong.tabOpen ?? true,
        authenticated: true,
        lastCheckedAt: now,
        detail:
          pong.detail || 'Authenticated ChatGPT session detected via extension.',
      };
    } catch {
      return {
        code: 'extension_missing',
        providerName: 'ChatGPT',
        lastCheckedAt: now,
        detail:
          'AUDISE browser extension was not detected in this tab. Load the extension folder, refresh this page, or use Copy & Open ChatGPT instead.',
      };
    }
  }

  async sendPrompt(options: ProviderSendOptions): Promise<ProviderSendResult> {
    if (this.inFlightRequestId) {
      throw new Error('Another prompt is currently waiting for ChatGPT.');
    }

    this.inFlightRequestId = options.requestId;
    try {
      const result = await this.request<{
        responseText?: string;
        externalConversationId?: string;
        incomplete?: boolean;
        warning?: string;
      }>(
        'AUDISE_SEND_PROMPT',
        {
          prompt: options.prompt,
          externalConversationId: options.externalConversationId,
        },
        120000,
        options.onStreamUpdate,
        options.requestId
      );

      if (!result.responseText || !result.responseText.trim()) {
        throw new Error('ChatGPT returned an empty response. Please verify the ChatGPT tab and try again.');
      }

      return {
        responseText: result.responseText,
        externalConversationId: result.externalConversationId,
        incomplete: Boolean(result.incomplete),
        warning: result.warning,
      };
    } catch (err) {
      if (err instanceof Error && err.message === 'EXTENSION_TIMEOUT') {
        throw new Error(
          'Timed out waiting for the AUDISE browser extension or ChatGPT response completion.'
        );
      }
      throw err;
    } finally {
      this.inFlightRequestId = null;
    }
  }

  async openProviderTab(): Promise<boolean> {
    try {
      await this.request('AUDISE_OPEN_TAB', { url: 'https://chatgpt.com/' }, 1500);
      return true;
    } catch {
      return false;
    }
  }
}
