import { useCallback, useState } from 'react';
import type { NormalizedTranscriptEvent } from './types';

const DUPLICATE_WINDOW_MS = 1200;

export function useTranscriptStream() {
  const [partialTranscript, setPartialTranscript] = useState('');
  const [finalTranscripts, setFinalTranscripts] = useState<
    NormalizedTranscriptEvent[]
  >([]);

  const handleTranscriptEvent = useCallback(
    (event: NormalizedTranscriptEvent | null): void => {
      if (!event?.text.trim()) {
        return;
      }

      if (!event.isFinal) {
        setPartialTranscript(event.text);
        return;
      }

      setFinalTranscripts((current) => {
        const isDuplicate = current.some(
          (transcript) =>
            transcript.id === event.id ||
            (transcript.text === event.text &&
              transcript.source === event.source &&
              Math.abs(event.timestamp - transcript.timestamp) <=
                DUPLICATE_WINDOW_MS)
        );

        if (isDuplicate) {
          return current;
        }

        return [...current, event];
      });
      setPartialTranscript('');
    },
    []
  );

  const clearTranscript = useCallback((): void => {
    setPartialTranscript('');
    setFinalTranscripts([]);
  }, []);

  return {
    partialTranscript,
    finalTranscripts,
    handleTranscriptEvent,
    clearTranscript,
  };
}
