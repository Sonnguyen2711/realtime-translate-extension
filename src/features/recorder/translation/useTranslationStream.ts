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
        const isDuplicate = current.some(
          (translation) =>
            translation.id === event.id ||
            (translation.translatedText === event.translatedText &&
              translation.direction === event.direction &&
              translation.source === event.source &&
              Math.abs(event.timestamp - translation.timestamp) <=
                DUPLICATE_WINDOW_MS)
        );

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
