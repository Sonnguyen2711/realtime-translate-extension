import { normalizeMockTranscriptEvent } from '../transcript/normalizeMockTranscript';
import type {
  NormalizedTranscriptEvent,
  NormalizedTranslationEvent,
  TranslationDirection,
} from '../transcript/types';
import { normalizeMockTranslationEvent } from '../translation/normalizeMockTranslation';

type StartMockRealtimeConversationParams = {
  direction: TranslationDirection;
  onTranscriptEvent: (event: NormalizedTranscriptEvent) => void;
  onTranslationEvent: (event: NormalizedTranslationEvent) => void;
};

type MockConversationStep = {
  delay: number;
  transcriptText: string;
  translatedText: string;
  isFinal: boolean;
};

const mockScenarios: Record<TranslationDirection, MockConversationStep[]> = {
  'ja-vi': [
    {
      delay: 500,
      transcriptText: 'こんにちは',
      translatedText: 'Xin chào',
      isFinal: false,
    },
    {
      delay: 1000,
      transcriptText: 'こんにちは、今日は会議の内容を確認します',
      translatedText: 'Xin chào, hôm nay chúng ta sẽ kiểm tra nội dung cuộc họp',
      isFinal: true,
    },

    {
      delay: 1700,
      transcriptText: '最初にプロジェクトの進捗を共有します',
      translatedText: 'Đầu tiên, tôi sẽ chia sẻ tiến độ của dự án',
      isFinal: false,
    },
    {
      delay: 2300,
      transcriptText: '最初にプロジェクトの進捗を共有します',
      translatedText: 'Đầu tiên, tôi sẽ chia sẻ tiến độ của dự án',
      isFinal: true,
    },

    {
      delay: 3000,
      transcriptText: '次に現在発生している問題について説明します',
      translatedText: 'Tiếp theo, tôi sẽ giải thích các vấn đề đang phát sinh',
      isFinal: false,
    },
    {
      delay: 3600,
      transcriptText: '次に現在発生している問題について説明します',
      translatedText: 'Tiếp theo, tôi sẽ giải thích các vấn đề đang phát sinh',
      isFinal: true,
    },

    {
      delay: 4300,
      transcriptText: 'その後、対応方針をチームで相談しましょう',
      translatedText: 'Sau đó, chúng ta hãy cùng nhóm thảo luận phương án xử lý',
      isFinal: false,
    },
    {
      delay: 4900,
      transcriptText: 'その後、対応方針をチームで相談しましょう',
      translatedText: 'Sau đó, chúng ta hãy cùng nhóm thảo luận phương án xử lý',
      isFinal: true,
    },

    {
      delay: 5600,
      transcriptText: '最後に次回までのタスクを整理します',
      translatedText: 'Cuối cùng, chúng ta sẽ sắp xếp các công việc trước buổi họp tiếp theo',
      isFinal: false,
    },
    {
      delay: 6200,
      transcriptText: '最後に次回までのタスクを整理します',
      translatedText: 'Cuối cùng, chúng ta sẽ sắp xếp các công việc trước buổi họp tiếp theo',
      isFinal: true,
    },
  ],

  'vi-ja': [
    {
      delay: 500,
      transcriptText: 'Xin chào',
      translatedText: 'こんにちは',
      isFinal: false,
    },
    {
      delay: 1000,
      transcriptText: 'Xin chào, hôm nay chúng ta sẽ kiểm tra nội dung cuộc họp',
      translatedText: 'こんにちは、今日は会議の内容を確認します',
      isFinal: true,
    },

    {
      delay: 1700,
      transcriptText: 'Đầu tiên, tôi sẽ chia sẻ tiến độ của dự án',
      translatedText: '最初にプロジェクトの進捗を共有します',
      isFinal: false,
    },
    {
      delay: 2300,
      transcriptText: 'Đầu tiên, tôi sẽ chia sẻ tiến độ của dự án',
      translatedText: '最初にプロジェクトの進捗を共有します',
      isFinal: true,
    },

    {
      delay: 3000,
      transcriptText: 'Tiếp theo, tôi sẽ giải thích các vấn đề đang phát sinh',
      translatedText: '次に現在発生している問題について説明します',
      isFinal: false,
    },
    {
      delay: 3600,
      transcriptText: 'Tiếp theo, tôi sẽ giải thích các vấn đề đang phát sinh',
      translatedText: '次に現在発生している問題について説明します',
      isFinal: true,
    },

    {
      delay: 4300,
      transcriptText: 'Sau đó, chúng ta hãy cùng nhóm thảo luận phương án xử lý',
      translatedText: 'その後、対応方針をチームで相談しましょう',
      isFinal: false,
    },
    {
      delay: 4900,
      transcriptText: 'Sau đó, chúng ta hãy cùng nhóm thảo luận phương án xử lý',
      translatedText: 'その後、対応方針をチームで相談しましょう',
      isFinal: true,
    },

    {
      delay: 5600,
      transcriptText: 'Cuối cùng, chúng ta sẽ sắp xếp các công việc trước buổi họp tiếp theo',
      translatedText: '最後に次回までのタスクを整理します',
      isFinal: false,
    },
    {
      delay: 6200,
      transcriptText: 'Cuối cùng, chúng ta sẽ sắp xếp các công việc trước buổi họp tiếp theo',
      translatedText: '最後に次回までのタスクを整理します',
      isFinal: true,
    },
  ],
};

export function startMockRealtimeConversation({
  direction,
  onTranscriptEvent,
  onTranslationEvent,
}: StartMockRealtimeConversationParams): () => void {
  const timers: number[] = [];
  const steps = mockScenarios[direction];

  steps.forEach((step) => {
    const timer = window.setTimeout(() => {
      const transcriptEvent = normalizeMockTranscriptEvent({
        text: step.transcriptText,
        isFinal: step.isFinal,
        speechFinal: step.isFinal,
      });

      if (!transcriptEvent) {
        return;
      }

      const translationEvent = normalizeMockTranslationEvent({
        transcriptId: transcriptEvent.id,
        sourceText: step.transcriptText,
        translatedText: step.translatedText,
        isFinal: step.isFinal,
        direction,
      });

      onTranscriptEvent(transcriptEvent);

      if (translationEvent) {
        onTranslationEvent(translationEvent);
      }
    }, step.delay);

    timers.push(timer);
  });

  return () => {
    timers.forEach((timer) => window.clearTimeout(timer));
  };
}