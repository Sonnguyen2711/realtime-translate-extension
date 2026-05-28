export type TranscriptSource = 'deepgram' | 'mock';

export type TranslationSource = 'model' | 'mock';

export type TranslationDirection = 'ja-vi' | 'vi-ja';

export type NormalizedTranscriptEvent = {
  id: string;
  text: string;
  isFinal: boolean;
  speechFinal?: boolean;
  timestamp: number;
  source: TranscriptSource;
};

export type NormalizedTranslationEvent = {
  id: string;
  transcriptId?: string;
  sourceText: string;
  translatedText: string;
  isFinal: boolean;
  timestamp: number;
  direction: TranslationDirection;
  sequenceId?: number;
  source: TranslationSource;
};

export type DeepgramRawEvent = {
  channel?: {
    alternatives?: {
      transcript?: string;
    }[];
  };
  is_final?: boolean;
  speech_final?: boolean;
};
