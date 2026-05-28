import type {
  NormalizedTranslationEvent,
  TranslationDirection,
} from '../transcript/types';

export type RawTranslationEvent = {
  transcriptId?: string;
  sourceText?: string;
  translatedText?: string;
  isFinal?: boolean;
  direction: TranslationDirection;
  sequenceId?: number;
};

export function normalizeTranslationResponse(
  raw: RawTranslationEvent
): NormalizedTranslationEvent | null {
  const translatedText = raw.translatedText?.trim() ?? '';

  if (!translatedText) {
    return null;
  }

  const timestamp = Date.now();

  return {
    id: `${timestamp}-${Math.random().toString(36).slice(2, 10)}`,
    transcriptId: raw.transcriptId,
    sourceText: raw.sourceText?.trim() ?? '',
    translatedText,
    isFinal: raw.isFinal === true,
    timestamp,
    direction: raw.direction,
    sequenceId: raw.sequenceId,
    source: 'model',
  };
}
