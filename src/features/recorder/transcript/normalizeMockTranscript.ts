import type { NormalizedTranscriptEvent } from './types';

export type MockTranscriptEvent = {
  text: string;
  isFinal: boolean;
  speechFinal?: boolean;
};

export function normalizeMockTranscriptEvent(
  event: MockTranscriptEvent
): NormalizedTranscriptEvent | null {
  const text = event.text.trim();

  if (!text) {
    return null;
  }

  const timestamp = Date.now();

  return {
    id: `${timestamp}-${Math.random().toString(36).slice(2, 10)}`,
    text,
    isFinal: event.isFinal,
    speechFinal: event.speechFinal,
    timestamp,
    source: 'mock',
  };
}
