import type { DeepgramClientOptions } from './deepgramTypes';

export const DEEPGRAM_DEFAULT_MODEL = 'nova-3';
export const DEEPGRAM_DEFAULT_SAMPLE_RATE = 16000;
export const DEEPGRAM_DEFAULT_CHANNELS = 1;

export function createDeepgramOptions(params: {
  apiKey: string;
  language: string;
}): DeepgramClientOptions {
  return {
    apiKey: params.apiKey,
    model: DEEPGRAM_DEFAULT_MODEL,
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