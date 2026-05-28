import { useCallback, useRef, useState } from 'react';
import type { NormalizedTranslationEvent } from '../transcript/types';

const DUPLICATE_WINDOW_MS = 1200;

export function useTranslationStream() {
  const [partialTranslation, setPartialTranslation] =
    useState<NormalizedTranslationEvent | null>(null);

  const [finalTranslations, setFinalTranslations] = useState<
    NormalizedTranslationEvent[]
  >([]);

  const latestPartialSequenceIdRef = useRef(0);
  const latestFinalSequenceIdRef = useRef(0);

  const handleTranslationEvent = useCallback(
    (event: NormalizedTranslationEvent | null): void => {
      if (!event?.translatedText.trim()) {
        return;
      }

      const sequenceId = event.sequenceId ?? 0;

      if (!event.isFinal) {
        // Ignore if partial is older than the latest final
        if (sequenceId > 0 && sequenceId < latestFinalSequenceIdRef.current) {
          return;
        }

        // Ignore if partial is older than the latest partial
        if (sequenceId > 0 && sequenceId < latestPartialSequenceIdRef.current) {
          return;
        }

        latestPartialSequenceIdRef.current = Math.max(
          latestPartialSequenceIdRef.current,
          sequenceId
        );

        setPartialTranslation(event);
        return;
      }

      latestFinalSequenceIdRef.current = Math.max(
        latestFinalSequenceIdRef.current,
        sequenceId
      );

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

      setPartialTranslation((currentPartial) => {
        if (!currentPartial) {
          return null;
        }

        const partialSequenceId = currentPartial.sequenceId ?? 0;

        // Ensure older final doesn't clear newer partial from the next sentence
        if (partialSequenceId > 0 && sequenceId > 0) {
          return partialSequenceId <= sequenceId ? null : currentPartial;
        }

        return null;
      });
    },
    []
  );

  const clearTranslation = useCallback((): void => {
    latestPartialSequenceIdRef.current = 0;
    latestFinalSequenceIdRef.current = 0;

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