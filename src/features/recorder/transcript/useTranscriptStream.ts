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
        const latest = current.at(-1);
        const isDuplicate =
          latest?.text === event.text &&
          latest.source === event.source &&
          event.timestamp - latest.timestamp <= DUPLICATE_WINDOW_MS;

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
