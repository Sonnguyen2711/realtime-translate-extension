import type {
  DeepgramRawEvent,
  NormalizedTranscriptEvent,
} from './types';

export function normalizeDeepgramResponse(
  raw: DeepgramRawEvent
): NormalizedTranscriptEvent | null {
  const text = raw.channel?.alternatives?.[0]?.transcript?.trim() ?? '';

  if (!text) {
    return null;
  }

  const timestamp = Date.now();

  return {
    id: createEventId(timestamp),
    text,
    isFinal: raw.is_final === true,
    speechFinal: raw.speech_final,
    timestamp,
    source: 'deepgram',
  };
}

function createEventId(timestamp: number): string {
  return `${timestamp}-${Math.random().toString(36).slice(2, 10)}`;
}
