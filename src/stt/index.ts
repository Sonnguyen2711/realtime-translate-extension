export { DeepgramWebSocketClient } from './deepgramClient';
export {
  DEEPGRAM_DEFAULT_MODEL,
  DEEPGRAM_STT_MODELS,
  createDeepgramOptions,
  isDeepgramSttModel,
  normalizeDeepgramSttModel,
} from './deepgramConfig';
export { DEEPGRAM_ERROR_MESSAGES } from './deepgramErrorMessage';

export type {
  DeepgramClientEventHandlers,
  DeepgramClientOptions,
  DeepgramConnectionState,
  DeepgramTranscriptPayload,
  DeepgramSttModel,
} from './deepgramTypes';
