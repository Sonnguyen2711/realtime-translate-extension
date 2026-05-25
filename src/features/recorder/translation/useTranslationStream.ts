import { useCallback, useState } from 'react';
import type { NormalizedTranslationEvent } from '../transcript/types';

const DUPLICATE_WINDOW_MS = 1200;

export function useTranslationStream() {
  const [partialTranslation, setPartialTranslation] =
    useState<NormalizedTranslationEvent | null>(null);
  const [finalTranslations, setFinalTranslations] = useState<
    NormalizedTranslationEvent[]
  >([]);

  const handleTranslationEvent = useCallback(
    (event: NormalizedTranslationEvent | null): void => {
      if (!event?.translatedText.trim()) {
        return;
      }

      if (!event.isFinal) {
        setPartialTranslation(event);
        return;
      }

      setFinalTranslations((current) => {
        const latest = current.at(-1);
        const isDuplicate =
          latest?.translatedText === event.translatedText &&
          latest.direction === event.direction &&
          latest.source === event.source &&
          event.timestamp - latest.timestamp <= DUPLICATE_WINDOW_MS;

        if (isDuplicate) {
          return current;
        }

        return [...current, event];
      });
      setPartialTranslation(null);
    },
    []
  );

  const clearTranslation = useCallback((): void => {
    setPartialTranslation(null);
    setFinalTranslations([]);
  }, []);

  return {
    partialTranslation,
    finalTranslations,
    handleTranslationEvent,
    clearTranslation,
  };
}
