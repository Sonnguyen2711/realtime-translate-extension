import type { DeepgramClientOptions, DeepgramSttModel } from './deepgramTypes';

export const DEEPGRAM_STT_MODELS = ['nova-2', 'nova-3'] as const;
export const DEEPGRAM_DEFAULT_MODEL: DeepgramSttModel = 'nova-3';
export const DEEPGRAM_DEFAULT_SAMPLE_RATE = 16000;
export const DEEPGRAM_DEFAULT_CHANNELS = 1;

export function createDeepgramOptions(params: {
  apiKey: string;
  language: string;
  model?: DeepgramSttModel;
}): DeepgramClientOptions {
  return {
    apiKey: params.apiKey,
    model: normalizeDeepgramSttModel(params.model),
    language: params.language,
    sampleRate: DEEPGRAM_DEFAULT_SAMPLE_RATE,
    channels: DEEPGRAM_DEFAULT_CHANNELS,
    interimResults: true,
    endpointing: 300,
    utteranceEndMs: 1000,
    punctuate: true,
    smartFormat: true,
  };
}

export function isDeepgramSttModel(value: unknown): value is DeepgramSttModel {
  return (
    typeof value === 'string' &&
    DEEPGRAM_STT_MODELS.includes(value as DeepgramSttModel)
  );
}

export function normalizeDeepgramSttModel(value: unknown): DeepgramSttModel {
  return isDeepgramSttModel(value) ? value : DEEPGRAM_DEFAULT_MODEL;
}