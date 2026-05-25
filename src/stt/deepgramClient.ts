import { parseDeepgramTranscriptMessage } from './deepgramMessageParser';
import { DEEPGRAM_ERROR_MESSAGES } from './deepgramErrorMessage';
import type {
  DeepgramClientEventHandlers,
  DeepgramClientOptions,
  DeepgramConnectionState,
} from './deepgramTypes';
import { buildDeepgramListenUrl } from './deepgramUrl';

export class DeepgramWebSocketClient {
  private ws: WebSocket | null = null;
  private state: DeepgramConnectionState = 'idle';
  private readonly options: DeepgramClientOptions;
  private readonly handlers: DeepgramClientEventHandlers;

  constructor(
    options: DeepgramClientOptions,
    handlers: DeepgramClientEventHandlers = {}
  ) {
    this.options = options;
    this.handlers = handlers;
  }

  connect(): Promise<void> {
    if (this.options.apiKey.trim().length === 0) {
      const error = new Error(DEEPGRAM_ERROR_MESSAGES.apiKeyMissing);
      this.setState('error');
      this.handlers.onError?.(error);
      return Promise.reject(error);
    }

    this.setState('connecting');

    return new Promise((resolve, reject) => {
      let settled = false;
      let ws: WebSocket;

      try {
        const url = buildDeepgramListenUrl(this.options);
        ws = new WebSocket(url, [
          'token',
          this.options.apiKey,
        ]);
      } catch (error) {
        const normalizedError =
          error instanceof Error
            ? error
            : new Error(DEEPGRAM_ERROR_MESSAGES.cannotCreateWebSocket);

        this.setState('error');
        this.handlers.onError?.(normalizedError);
        reject(normalizedError);
        return;
      }

      this.ws = ws;

      ws.onopen = () => {
        settled = true;
        this.setState('open');
        this.handlers.onOpen?.();
        resolve();
      };

      ws.onerror = (event) => {
        const error =
          this.state === 'connecting'
            ? new Error(DEEPGRAM_ERROR_MESSAGES.webSocketConnectionFailed)
            : event;

        this.setState('error');
        this.handlers.onError?.(error);

        if (!settled) {
          settled = true;
          reject(
            error instanceof Error
              ? error
              : new Error(DEEPGRAM_ERROR_MESSAGES.webSocketGenericError)
          );
        }
      };

      ws.onclose = (event) => {
        this.ws = null;

        if (this.state !== 'error') {
          this.setState('closed');
        }

        this.handlers.onClose?.(event);

        if (!settled) {
          settled = true;
          reject(
            new Error(
              DEEPGRAM_ERROR_MESSAGES.webSocketClosedBeforeOpening(event.code)
            )
          );
        }
      };

      ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };
    });
  }

  sendAudio(chunk: ArrayBuffer): void {
    if (this.state !== 'open' || this.ws?.readyState !== WebSocket.OPEN) {
      return;
    }

    if (!(chunk instanceof ArrayBuffer) || chunk.byteLength === 0) {
      return;
    }

    this.ws.send(chunk);
  }

  sendKeepAlive(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'KeepAlive' }));
    }
  }

  finalize(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'Finalize' }));
    }
  }

  close(): void {
    if (this.state === 'closed' || this.state === 'closing') {
      return;
    }

    this.setState('closing');

    const ws = this.ws;

    if (!ws) {
      this.setState('closed');
      return;
    }

    if (ws.readyState === WebSocket.OPEN) {
      this.finalize();
      ws.close();
      this.ws = null;
      return;
    }

    if (ws.readyState === WebSocket.CONNECTING) {
      ws.close();
      this.ws = null;
      return;
    }

    this.ws = null;
    this.setState('closed');
  }

  getState(): DeepgramConnectionState {
    return this.state;
  }

  private handleMessage(message: unknown): void {
    const payload = parseDeepgramTranscriptMessage(message);
    if (!payload) {
      return;
    }
    this.handlers.onTranscript?.(payload);
  }

  private setState(state: DeepgramConnectionState): void {
    this.state = state;
    this.handlers.onStateChange?.(state);
  }
}
