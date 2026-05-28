import { useCallback, useRef } from 'react';
import type {
    NormalizedTranscriptEvent,
    NormalizedTranslationEvent,
    TranslationDirection,
} from '../recorder/transcript/types';
import { normalizeTranslationResponse } from '../recorder/translation/normalizeTranslation';
import type { TranslatorSettings } from './translatorSettings';
import { translateWithOpenAICompatible } from './openAICompatibleTranslator';
import { TRANSLATOR_ERROR_MESSAGES } from './translatorMessages';

const GROQ_OPENAI_COMPATIBLE_BASE_URL = 'https://api.groq.com/openai/v1';
const PARTIAL_TRANSLATION_DEBOUNCE_MS = 350;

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
    const latestSequenceIdRef = useRef(0);
    const latestFinalSequenceIdRef = useRef(0);
    const partialDebounceTimerRef = useRef<number | null>(null);
    const partialAbortControllerRef = useRef<AbortController | null>(null);
    const finalAbortControllersRef = useRef<Set<AbortController>>(new Set());

    const clearPartialDebounce = useCallback((): void => {
        if (partialDebounceTimerRef.current === null) {
            return;
        }

        window.clearTimeout(partialDebounceTimerRef.current);
        partialDebounceTimerRef.current = null;
    }, []);

    const abortPartialTranslation = useCallback((): void => {
        partialAbortControllerRef.current?.abort();
        partialAbortControllerRef.current = null;
    }, []);

    const abortFinalTranslations = useCallback((): void => {
        finalAbortControllersRef.current.forEach((controller) => {
            controller.abort();
        });
        finalAbortControllersRef.current.clear();
    }, []);

    const resolveBaseUrl = useCallback((): string | null => {
        if (!translatorSettings) {
            return null;
        }

        if (!translatorSettings.apiKey.trim()) {
            onError?.(TRANSLATOR_ERROR_MESSAGES.missingApiKey);
            return null;
        }

        if (!translatorSettings.model.trim()) {
            onError?.(TRANSLATOR_ERROR_MESSAGES.missingModel);
            return null;
        }

        const baseUrl =
            translatorSettings.mode === 'default'
                ? GROQ_OPENAI_COMPATIBLE_BASE_URL
                : translatorSettings.baseUrl;

        if (!baseUrl.trim()) {
            onError?.(TRANSLATOR_ERROR_MESSAGES.missingCustomBaseUrl);
            return null;
        }

        return baseUrl;
    }, [translatorSettings, onError]);

    const translateNow = useCallback(
        async (
            transcript: NormalizedTranscriptEvent,
            sequenceId: number,
            abortController: AbortController
        ): Promise<void> => {
            const baseUrl = resolveBaseUrl();

            if (!baseUrl || !translatorSettings) {
                return;
            }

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

                if (!transcript.isFinal) {
                    // Ignore old partial results that return after a final result.
                    // Prevent partial translations from overwriting the final result.
                    if (sequenceId < latestFinalSequenceIdRef.current) {
                        return;
                    }

                    // Ignore old partial results that return after a newer partial result.
                    // Prevent stale partial translations from overwriting the UI.
                    if (sequenceId !== latestSequenceIdRef.current) {
                        return;
                    }
                }

                const translationEvent = normalizeTranslationResponse({
                    transcriptId: transcript.id,
                    sourceText: transcript.text,
                    translatedText,
                    isFinal: transcript.isFinal,
                    direction,
                    sequenceId,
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
            } finally {
                if (transcript.isFinal) {
                    finalAbortControllersRef.current.delete(abortController);
                } else if (partialAbortControllerRef.current === abortController) {
                    partialAbortControllerRef.current = null;
                }
            }
        },
        [
            translatorSettings,
            sourceLanguage,
            targetLanguage,
            direction,
            onTranslationEvent,
            onError,
            resolveBaseUrl,
        ]
    );

    const cancelPendingPartialTranslation = useCallback((): void => {
        clearPartialDebounce();
        abortPartialTranslation();
    }, [clearPartialDebounce, abortPartialTranslation]);

    const translateTranscriptEvent = useCallback(
        async (transcript: NormalizedTranscriptEvent): Promise<void> => {
            if (!translatorSettings || !transcript.text.trim()) {
                return;
            }

            const sequenceId = latestSequenceIdRef.current + 1;
            latestSequenceIdRef.current = sequenceId;

            // Any new transcript event makes the previous partial translation outdated.
            cancelPendingPartialTranslation();

            if (transcript.isFinal) {
                latestFinalSequenceIdRef.current = Math.max(
                    latestFinalSequenceIdRef.current,
                    sequenceId
                );

                // Final transcripts must be translated immediately:
                // Do not abort other final translation requests.
                const finalAbortController = new AbortController();
                finalAbortControllersRef.current.add(finalAbortController);

                await translateNow(transcript, sequenceId, finalAbortController);
                return;
            }

            // Partial transcripts change frequently, so they should not be translated immediately.
            // Wait 350ms, then call the translation model only if there is no newer partial/final transcript.
            partialDebounceTimerRef.current = window.setTimeout(() => {
                partialDebounceTimerRef.current = null;

                if (
                    sequenceId !== latestSequenceIdRef.current ||
                    sequenceId < latestFinalSequenceIdRef.current
                ) {
                    return;
                }

                const partialAbortController = new AbortController();
                partialAbortControllerRef.current = partialAbortController;

                void translateNow(transcript, sequenceId, partialAbortController);
            }, PARTIAL_TRANSLATION_DEBOUNCE_MS);
        },
        [
            translatorSettings,
            clearPartialDebounce,
            abortPartialTranslation,
            translateNow,
        ]
    );

    const cleanupTranslationRouter = useCallback((): void => {
        clearPartialDebounce();
        abortPartialTranslation();
        abortFinalTranslations();

        latestSequenceIdRef.current = 0;
        latestFinalSequenceIdRef.current = 0;
    }, [clearPartialDebounce, abortPartialTranslation, abortFinalTranslations]);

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