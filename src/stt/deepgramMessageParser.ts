import type { DeepgramTranscriptPayload } from './deepgramTypes';

type DeepgramResultMessage = {
  type?: string;
  channel?: {
    alternatives?: Array<{
      transcript?: string;
    }>;
  };
  is_final?: boolean;
  speech_final?: boolean;
};

export function parseDeepgramTranscriptMessage(
  message: unknown
): DeepgramTranscriptPayload | null {
  if (typeof message !== 'string') {
    return null;
  }

  let data: DeepgramResultMessage;

  try {
    data = JSON.parse(message) as DeepgramResultMessage;
  } catch {
    return null;
  }

  const text = data.channel?.alternatives?.[0]?.transcript ?? '';
  const isResult = data.type === 'Results' || text.length > 0;

  if (!isResult || text.length === 0) {
    return null;
  }

  return {
    raw: data,
    text,
    isFinal: Boolean(data.is_final),
    speechFinal: Boolean(data.speech_final),
    receivedAt: Date.now(),
  };
}
