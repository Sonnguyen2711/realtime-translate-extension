export const PCM_AUDIO = {
  WORKLET_PROCESSOR_NAME: 'pcm-processor',
  WORKLET_MODULE_PATH: 'audio-worklets/pcm-processor.js',
  DEFAULT_CHUNK_DURATION_MS: 200,
  OUTPUT_CHANNELS: 1,
  LOG_EVERY_N_CHUNKS: 25,
  MESSAGE_TYPE_PCM_CHUNK: 'pcm-chunk',
} as const;

export const PCM_SAMPLE = {
  FLOAT_MIN: -1,
  FLOAT_MAX: 1,
  INT16_POSITIVE_MAX: 0x7fff,
  INT16_NEGATIVE_MAX: 0x8000,
} as const;

export const PCM_PIPELINE_ERROR_MESSAGE = {
  NO_AUDIO_TRACK: 'PCM audio pipeline requires at least one audio track.',
  AUDIO_CONTEXT_UNSUPPORTED:
    'AudioContext is not supported in this browser.',
  INVALID_PROCESSOR_BUFFER: 'PCM processor sent an invalid buffer.',
  PROCESSOR_MESSAGE_ERROR: 'PCM processor message error.',
  PROCESSOR_ERROR: 'PCM AudioWorklet processor error.',
} as const;
