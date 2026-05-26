import { useCallback, useRef } from 'react';
import type {
    NormalizedTranscriptEvent,
    NormalizedTranslationEvent,
    TranslationDirection,
} from '../recorder/transcript/types';
import { normalizeTranslationResponse } from '../recorder/translation/normalizeTranslation';
import type { TranslatorSettings } from './translatorSettings';
import { translateWithOpenAICompatible } from './openAICompatibleTranslator';

const GROQ_OPENAI_COMPATIBLE_BASE_URL = 'https://api.groq.com/openai/v1';

type UseTranslationRouterParams = {
    translatorSettings: TranslatorSettings | null;
    direction: TranslationDirection;
    sourceLanguage: string;
    targetLanguage: string;
    onTranslationEvent: (event: NormalizedTranslationEvent) => void;
    onError?: (message: string) => void;
};

export function useTranslationRouter({
    translatorSettings,
    direction,
    sourceLanguage,
    targetLanguage,
    onTranslationEvent,
    onError,
}: UseTranslationRouterParams) {
    const latestStartedSeqRef = useRef(0);
    const latestFinalSeqRef = useRef(0);
    const abortControllerRef = useRef<AbortController | null>(null);

    const translateTranscriptEvent = useCallback(
        async (transcript: NormalizedTranscriptEvent): Promise<void> => {
            if (!translatorSettings || !transcript.text.trim()) {
                return;
            }

            if (!translatorSettings.apiKey.trim()) {
                onError?.('Missing translator API key.');
                return;
            }

            if (!translatorSettings.model.trim()) {
                onError?.('Missing translator model.');
                return;
            }

            const seq = latestStartedSeqRef.current + 1;
            latestStartedSeqRef.current = seq;

            if (transcript.isFinal) {
                latestFinalSeqRef.current = seq;
            }

            const baseUrl =
                translatorSettings.mode === 'default'
                    ? GROQ_OPENAI_COMPATIBLE_BASE_URL
                    : translatorSettings.baseUrl;

            if (!baseUrl.trim()) {
                onError?.('Missing custom translator base URL.');
                return;
            }

            // Partial transcript thay đổi liên tục, nên hủy request partial cũ.
            if (!transcript.isFinal) {
                abortControllerRef.current?.abort();
            }

            const abortController = new AbortController();
            abortControllerRef.current = abortController;

            try {
                const translatedText = await translateWithOpenAICompatible({
                    baseUrl,
                    apiKey: translatorSettings.apiKey,
                    model: translatorSettings.model,
                    sourceLanguage,
                    targetLanguage,
                    text: transcript.text,
                    signal: abortController.signal,
                });

                // Chặn partial cũ trả về sau final.
                if (!transcript.isFinal && seq < latestFinalSeqRef.current) {
                    return;
                }

                // Chặn partial cũ overwrite partial mới hơn.
                if (!transcript.isFinal && seq !== latestStartedSeqRef.current) {
                    return;
                }

                const translationEvent = normalizeTranslationResponse({
                    transcriptId: transcript.id,
                    sourceText: transcript.text,
                    translatedText,
                    isFinal: transcript.isFinal,
                    direction,
                });

                if (translationEvent) {
                    onTranslationEvent(translationEvent);
                }
            } catch (error) {
                if (error instanceof DOMException && error.name === 'AbortError') {
                    return;
                }

                console.error('Translation failed:', error);
                onError?.(getErrorMessage(error));
            }
        },
        [
            translatorSettings,
            sourceLanguage,
            targetLanguage,
            direction,
            onTranslationEvent,
            onError,
        ]
    );

    const cleanupTranslationRouter = useCallback((): void => {
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        latestStartedSeqRef.current = 0;
        latestFinalSeqRef.current = 0;
    }, []);

    return {
        translateTranscriptEvent,
        cleanupTranslationRouter,
    };
}

function getErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message) {
        return error.message;
    }

    return 'Unknown translation error';
}