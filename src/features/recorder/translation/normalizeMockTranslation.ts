import type {
  NormalizedTranslationEvent,
  TranslationDirection,
} from '../transcript/types';

export type MockTranslationEvent = {
  transcriptId?: string;
  sourceText: string;
  translatedText: string;
  isFinal: boolean;
  direction: TranslationDirection;
  sequenceId?: number;
};

export function normalizeMockTranslationEvent(
  event: MockTranslationEvent
): NormalizedTranslationEvent | null {
  const translatedText = event.translatedText.trim();

  if (!translatedText) {
    return null;
  }

  const timestamp = Date.now();

  return {
    id: `${timestamp}-${Math.random().toString(36).slice(2, 10)}`,
    transcriptId: event.transcriptId,
    sourceText: event.sourceText.trim(),
    translatedText,
    isFinal: event.isFinal,
    timestamp,
    direction: event.direction,
    sequenceId: event.sequenceId,
    source: 'mock',
  };
}
