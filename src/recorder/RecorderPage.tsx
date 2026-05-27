import { useEffect, useRef, useState } from 'react';
import {
  DEEPGRAM_ERROR_MESSAGES,
  DeepgramWebSocketClient,
  createDeepgramOptions,
} from '../stt';
import type { DeepgramConnectionState } from '../stt';
import { loadTranslationSettings } from '../shared/storage';
import { TranslationRouter } from '../translation';
import { startMockRealtimeConversation } from '../features/recorder/mocks/mockRealtimeConversation';
import type { NormalizedTranscriptEvent, TranslationDirection } from '../features/recorder/transcript/types';
import { useTranscriptStream } from '../features/recorder/transcript/useTranscriptStream';
import { normalizeTranslationResponse } from '../features/recorder/translation/normalizeTranslation';
import { useTranslationStream } from '../features/recorder/translation/useTranslationStream';
import './Recorder.css';
import {
  loadTranslatorSettings,
  type TranslatorSettings,
} from '../features/translator/translatorSettings';
import { useTranslationRouter } from '../features/translator/useTranslationRouter';
import { createPcmAudioPipeline } from './audio/pcmAudioPipeline';
import type { PcmAudioPipeline } from './audio/pcmTypes';
import { PCM_AUDIO } from './audio/pcmConstants';
import { RUNTIME_MESSAGE_TYPE } from '../shared/constants';

const languages = [
  { label: 'English', value: 'en' },
  { label: 'Vietnamese', value: 'vi' },
  { label: 'Japanese', value: 'ja' },
];

function RecorderPage() {
  const searchParams = new URLSearchParams(window.location.search);

  const initialSourceLanguage = searchParams.get('sourceLanguage') ?? 'ja';
  const initialTargetLanguage = searchParams.get('targetLanguage') ?? 'vi';
  const meetingTitle =
    searchParams.get('title') ?? 'RealTime Meeting Translate';

  const [isRecording, setIsRecording] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [status, setStatus] = useState('Ready');

  const [translatorSettings, setTranslatorSettings] =
    useState<TranslatorSettings | null>(null);

  const [direction, setDirection] = useState<TranslationDirection>(() =>
    initialSourceLanguage === 'vi' && initialTargetLanguage === 'ja'
      ? 'vi-ja'
      : 'ja-vi'
  );

  const {
    partialTranscript,
    finalTranscripts,
    handleTranscriptEvent,
    clearTranscript,
  } = useTranscriptStream();

  const {
    partialTranslation,
    finalTranslations,
    handleTranslationEvent,
    clearTranslation,
  } = useTranslationStream();

  const { sourceLanguage, targetLanguage } = getLanguagesFromDirection(direction);
  const sourceLabel = getLanguageLabel(sourceLanguage);
  const targetLabel = getLanguageLabel(targetLanguage);

  const { translateTranscriptEvent, cleanupTranslationRouter } =
    useTranslationRouter({
      translatorSettings,
      direction,
      sourceLanguage,
      targetLanguage,
      onTranslationEvent: handleTranslationEvent,
      onError: (message) => {
        console.warn('Translator error:', message);
        setStatus(`Translator error: ${message}`);
      },
    });

  const audioPipelineRef = useRef<PcmAudioPipeline | null>(null);
  const displayStreamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const deepgramClientRef = useRef<DeepgramWebSocketClient | null>(null);
  const stopMockConversationRef = useRef<(() => void) | null>(null);
  const translationAbortRef = useRef<AbortController | null>(null);
  const conversationScrollRef = useRef<HTMLDivElement | null>(null);
  const isStartingRef = useRef(false);
  const isStoppingRef = useRef(false);
  const isUnmountedRef = useRef(false);
  const pcmChunkCountRef = useRef(0);

  const abortPendingTranslation = (): void => {
    translationAbortRef.current?.abort();
    translationAbortRef.current = null;
  };
  useEffect(() => {
    let isMounted = true;

    loadTranslatorSettings()
      .then((settings) => {
        if (isMounted) {
          setTranslatorSettings(settings);
        }
      })
      .catch((error) => {
        console.warn('Cannot load translator settings:', error);
        setStatus('Cannot load translator settings.');
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const cleanupMockConversation = (): void => {
    stopMockConversationRef.current?.();
    stopMockConversationRef.current = null;
    cleanupTranslationRouter();
  };

  const stopDeepgramSession = (): void => {
    deepgramClientRef.current?.finalize();
    deepgramClientRef.current?.close();
    deepgramClientRef.current = null;
  };

  const cleanupMediaResources = async (): Promise<void> => {
    const audioPipeline = audioPipelineRef.current;
    audioPipelineRef.current = null;

    if (audioPipeline) {
      try {
        await audioPipeline.stop();
      } catch (error) {
        console.warn('[Recorder] Failed to stop PCM audio pipeline:', error);
      }
    }

    audioStreamRef.current?.getTracks().forEach((track) => {
      track.onended = null;
    });
    displayStreamRef.current?.getTracks().forEach((track) => {
      track.onended = null;
    });

    stopTracks(audioStreamRef.current ?? undefined);
    stopTracks(displayStreamRef.current ?? undefined);

    audioStreamRef.current = null;
    displayStreamRef.current = null;
    pcmChunkCountRef.current = 0;
  };

  const resetRecorderState = (nextStatus: string): void => {
    isStartingRef.current = false;
    setIsConnecting(false);
    setIsRecording(false);
    setStatus(nextStatus);
  };

  const translateText = async (params: {
    text: string;
    transcriptId?: string;
    isFinal: boolean;
  }): Promise<void> => {
    const text = params.text.trim();

    if (!text) {
      return;
    }

    abortPendingTranslation();

    const controller = new AbortController();
    translationAbortRef.current = controller;

    try {
      const settings = await loadTranslationSettings();

      if (
        isUnmountedRef.current ||
        translationAbortRef.current !== controller
      ) {
        return;
      }

      const router = new TranslationRouter({
        ...settings,
        sourceLanguage,
        targetLanguage,
      });

      const result = await router.translate({
        text,
        sourceLanguage,
        targetLanguage,
        signal: controller.signal,
      });

      if (
        isUnmountedRef.current ||
        translationAbortRef.current !== controller
      ) {
        return;
      }

      const translationEvent = normalizeTranslationResponse({
        transcriptId: params.transcriptId,
        sourceText: text,
        translatedText: result.text,
        isFinal: params.isFinal,
        direction,
      });

      if (translationEvent) {
        handleTranslationEvent(translationEvent);
      }
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }

      console.warn('Translation request failed.');
    } finally {
      if (translationAbortRef.current === controller) {
        translationAbortRef.current = null;
      }
    }
  };

  /**
   * Starts a Deepgram WebSocket session and routes normalized transcript events
   * into the RMT-25 transcript stream. RMT-24 only owns the STT connection here;
   * RMT-25 remains responsible for transcript state and rendering.
   */
  const startDeepgramSession = async (language: string): Promise<void> => {
    const apiKey = await getStoredDeepgramApiKey();

    if (apiKey.length === 0) {
      throw new Error(DEEPGRAM_ERROR_MESSAGES.apiKeyMissing);
    }

    const deepgramClient = new DeepgramWebSocketClient(
      createDeepgramOptions({
        apiKey,
        language,
      }),
      {
        onStateChange: (state) => {
          setStatus(getDeepgramStatusLabel(state));
        },
        onError: () => {
          setStatus(DEEPGRAM_ERROR_MESSAGES.clientErrorStatus);
        },
        onTranscript: (payload) => {
          const transcriptEvent = {
            id: crypto.randomUUID(),
            text: payload.text,
            isFinal: payload.isFinal,
            speechFinal: payload.speechFinal,
            timestamp: payload.receivedAt,
            source: 'deepgram',
          };

          handleTranscriptEvent(transcriptEvent as NormalizedTranscriptEvent);
          void translateTranscriptEvent(transcriptEvent as NormalizedTranscriptEvent);

          if (payload.isFinal) {
            void translateText({
              text: payload.text,
              transcriptId: transcriptEvent.id,
              isFinal: true,
            });
          }

        },
      }
    );

    deepgramClientRef.current = deepgramClient;

    try {
      await deepgramClient.connect();

      if (deepgramClientRef.current !== deepgramClient) {
        deepgramClient.close();
      }
    } catch (error) {
      if (deepgramClientRef.current === deepgramClient) {
        deepgramClientRef.current = null;
      }

      deepgramClient.close();
      setStatus(DEEPGRAM_ERROR_MESSAGES.clientErrorStatus);
      throw error;
    }
  };

  const startMockConversation = (): void => {
    cleanupMockConversation();

    stopMockConversationRef.current = startMockRealtimeConversation({
      direction,
      onTranscriptEvent: (transcriptEvent) => {
        handleTranscriptEvent(transcriptEvent);
        void translateTranscriptEvent(transcriptEvent);
      },

      onTranslationEvent: () => undefined,
    });
  };

  const startRecording = async (): Promise<void> => {
    if (isStartingRef.current || isConnecting || isRecording) {
      return;
    }

    if (!translatorSettings) {
      resetRecorderState('Translator settings are not ready.');
      alert('Translator settings are not ready.');
      return;
    }

    if (!translatorSettings.apiKey.trim()) {
      resetRecorderState('Missing translator API key.');
      alert('Please input translator API key in popup.');
      return;
    }

    if (!translatorSettings.model.trim()) {
      resetRecorderState('Missing translator model.');
      alert('Please input translator model in popup.');
      return;
    }

    if (
      translatorSettings.mode === 'custom' &&
      !translatorSettings.baseUrl.trim()
    ) {
      resetRecorderState('Missing custom translator base URL.');
      alert('Please input custom translator Base URL in popup.');
      return;
    }

    isStartingRef.current = true;
    setIsConnecting(true);

    try {
      setStatus('Choose an audio source...');
      abortPendingTranslation();
      clearTranscript();
      clearTranslation();
      cleanupMockConversation();
      stopDeepgramSession();

      const displayMediaOptions = {
        video: {
          logicalSurface: true,
          cursor: 'always',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30 },
        },
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          suppressLocalAudioPlayback: false,
        },
        preferCurrentTab: false,
        selfBrowserSurface: 'include',
        surfaceSwitching: 'include',
        systemAudio: 'exclude',
        windowAudio: 'window',
        monitorTypeSurfaces: 'exclude',
      } as unknown as DisplayMediaStreamOptions;

      const displayStream =
        await navigator.mediaDevices.getDisplayMedia(displayMediaOptions);

      const selectedSurface = getSelectedDisplaySurface(displayStream);
      const audioTracks = displayStream.getAudioTracks();

      if (selectedSurface === 'monitor') {
        stopTracks(displayStream);
        resetRecorderState('Screen audio is not supported.');
        alert('Cannot record monitor audio safely. Please choose a tab or window.');
        return;
      }

      if (audioTracks.length === 0) {
        stopTracks(displayStream);
        resetRecorderState('No audio track found.');
        alert(
          'No audio track found. Please enable audio sharing when selecting a source.'
        );
        return;
      }

      const audioStream = new MediaStream(audioTracks);
      audioStreamRef.current = audioStream;
      displayStreamRef.current = displayStream;

      const audioPipeline = await createPcmAudioPipeline(audioStream, {
        chunkDurationMs: PCM_AUDIO.DEFAULT_CHUNK_DURATION_MS,
        onChunk: (chunk) => {
          pcmChunkCountRef.current += 1;

          if (
            pcmChunkCountRef.current === 1 ||
            pcmChunkCountRef.current % PCM_AUDIO.LOG_EVERY_N_CHUNKS === 0
          ) {
            console.debug('[Recorder] PCM chunk generated:', {
              sequence: chunk.sequence,
              byteLength: chunk.byteLength,
              sampleRate: chunk.sampleRate,
              durationMs: chunk.durationMs,
            });
          }
        },
        onError: (error) => {
          if (isStoppingRef.current) {
            return;
          }

      mediaRecorder.onstop = () => {
        abortPendingTranslation();
        cleanupMockConversation();
        stopDeepgramSession();
        cleanupMediaResources();

      audioPipelineRef.current = audioPipeline;

      audioTracks.forEach((track) => {
        track.onended = () => {
          void stopRecording();
        };
      });

      isStartingRef.current = false;
      setIsConnecting(false);
      setIsRecording(true);
      setStatus('Recording');
      void notifyRecordingStatusChanged(true);

      try {
        await startDeepgramSession(sourceLanguage);
      } catch (error) {
        const activeMediaRecorder = mediaRecorderRef.current;

        if (
          isUnmountedRef.current ||
          !activeMediaRecorder ||
          activeMediaRecorder.state === 'inactive'
        ) {
          return;
        }

        console.warn('[deepgram] fallback to mock conversation', error);
        startMockConversation();
        setStatus('Recording with mock data');
      }
    } catch (error) {
      console.error(error);

      abortPendingTranslation();
      cleanupMockConversation();
      stopDeepgramSession();
      await cleanupMediaResources();
      resetRecorderState('Ready');
      void notifyRecordingStatusChanged(false);

      alert('You canceled source selection or Chrome blocked capture.');
    }
  };

  const stopRecording = async (): Promise<void> => {
    if (isStoppingRef.current) {
      return;
    }

    isStoppingRef.current = true;
    setStatus('Stopping...');
    cleanupMockConversation();
    stopDeepgramSession();
    isStartingRef.current = false;
    setIsConnecting(false);

    await cleanupMediaResources();
    resetRecorderState('Stopped');
    void notifyRecordingStatusChanged(false);
    isStoppingRef.current = false;
  };

  const clearConversation = (): void => {
    abortPendingTranslation();
    cleanupTranslationRouter();
    clearTranscript();
    clearTranslation();
  };

  const closeRecorderWindow = (): void => {
    abortPendingTranslation();
    cleanupMockConversation();
    stopDeepgramSession();
    void cleanupMediaResources();
    resetRecorderState('Stopped');
    void notifyRecordingStatusChanged(false);
    window.close();
  };

  const finalConversationCards = finalTranscripts.map((transcript) => {
    const matchedTranslation = finalTranslations.find(
      (translation) =>
        translation.transcriptId === transcript.id ||
        translation.sourceText === transcript.text
    );

    return {
      id: transcript.id,
      transcriptText: transcript.text,
      translatedText: matchedTranslation?.translatedText ?? '',
      isFinal: true,
    };
  });

  const partialConversationCard =
    partialTranscript || partialTranslation
      ? {
        id: 'partial-conversation-card',
        transcriptText:
          partialTranscript || partialTranslation?.sourceText || '',
        translatedText: partialTranslation?.translatedText ?? '',
        isFinal: false,
      }
      : null;

  const conversationCards = partialConversationCard
    ? [...finalConversationCards, partialConversationCard]
    : finalConversationCards;

  const hasConversationCards = conversationCards.length > 0;

  useEffect(() => {
    const scrollElement = conversationScrollRef.current;

    if (!scrollElement) {
      return;
    }

    scrollElement.scrollTop = scrollElement.scrollHeight;
  }, [
    partialTranscript,
    partialTranslation,
    finalTranscripts.length,
    finalTranslations.length,
  ]);

  useEffect(() => {
    isUnmountedRef.current = false;

    return () => {
      isUnmountedRef.current = true;
      abortPendingTranslation();
      cleanupMockConversation();
      stopDeepgramSession();
      void cleanupMediaResources();
      void notifyRecordingStatusChanged(false);
    };
  }, []);

  return (
    <main className="recorder-page">
      <section className="recorder-shell">
        <header className="recorder-header">
          <div>
            <p className="recorder-kicker">REC</p>

            <h1 className="recorder-title">{meetingTitle}</h1>

            <p className="recorder-subtitle">
              {isRecording
                ? `Listening to ${meetingTitle}`
                : isConnecting
                  ? 'Preparing audio source'
                  : 'Ready to start live translation'}
            </p>
          </div>

          <span
            className={
              isRecording ? 'status-chip recording' : 'status-chip stopped'
            }
          >
            {isRecording ? 'Recording' : isConnecting ? 'Connecting' : status}
          </span>
        </header>

        <div className="recorder-card">
          <div className="recorder-toolbar">
            <div className="direction-control">
              <label className="direction-label" htmlFor="direction">
                Direction
              </label>

              <select
                id="direction"
                className="direction-select"
                value={direction}
                onChange={(event) =>
                  setDirection(event.target.value as TranslationDirection)
                }
                disabled={isRecording || isConnecting}
              >
                <option value="ja-vi">Japanese - Vietnamese</option>
                <option value="vi-ja">Vietnamese - Japanese</option>
              </select>
            </div>

            <div className="recorder-actions">
              <button
                className="recorder-button primary"
                type="button"
                onClick={startRecording}
                disabled={isRecording || isConnecting}
              >
                Start
              </button>

              <button
                className="recorder-button secondary"
                type="button"
                onClick={() => void stopRecording()}
                disabled={!isRecording && !isConnecting}
              >
                Stop
              </button>

              <button
                className="recorder-button ghost"
                type="button"
                onClick={clearConversation}
                disabled={isRecording || isConnecting}
              >
                Clear
              </button>

              <button
                className="recorder-button ghost"
                type="button"
                onClick={closeRecorderWindow}
              >
                Close
              </button>
            </div>
          </div>

          <div className="recorder-status-row">
            <span className="language-chip">
              {sourceLabel} - {targetLabel}
            </span>
          </div>

          <div className="recorder-progress">
            <div
              className={
                isRecording
                  ? 'recorder-progress-bar recording'
                  : 'recorder-progress-bar'
              }
            />
          </div>

          <div className="conversation-feed-panel">
            <div className="conversation-feed-header">
              <div>
                <h2>Realtime Transcript & Translation</h2>
                <p>
                  {sourceLabel} - {targetLabel}
                </p>
              </div>

              <span className="language-chip">
                {sourceLabel} / {targetLabel}
              </span>
            </div>

            <div className="conversation-scroll" ref={conversationScrollRef}>
              {!hasConversationCards ? (
                <div className="conversation-empty">
                  Transcript and translation will appear here...
                </div>
              ) : (
                conversationCards.map((card) => (
                  <article
                    className={
                      card.isFinal
                        ? 'conversation-card final'
                        : 'conversation-card partial'
                    }
                    key={card.id}
                  >
                    <div className="conversation-card-top">
                      <span className="conversation-status">
                        {card.isFinal ? 'Final' : 'Partial'}
                      </span>
                    </div>

                    <div className="conversation-block">
                      <div className="conversation-label">
                        Original Transcript
                      </div>

                      <p className="conversation-text transcript">
                        {card.transcriptText || 'Waiting for transcript...'}
                      </p>
                    </div>

                    <div className="conversation-divider" />

                    <div className="conversation-block">
                      <div className="conversation-label">Translation</div>

                      <p className="conversation-text translation">
                        {card.translatedText || 'Waiting for translation...'}
                      </p>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>

        <p className="recorder-footer">
          Ready - {sourceLabel} - {targetLabel}
        </p>
      </section>
    </main>
  );
}

function getLanguageLabel(value: string): string {
  return languages.find((language) => language.value === value)?.label ?? value;
}

function getLanguagesFromDirection(direction: TranslationDirection): {
  sourceLanguage: string;
  targetLanguage: string;
} {
  return direction === 'ja-vi'
    ? { sourceLanguage: 'ja', targetLanguage: 'vi' }
    : { sourceLanguage: 'vi', targetLanguage: 'ja' };
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function stopTracks(stream?: MediaStream): void {
  stream?.getTracks().forEach((track) => track.stop());
}

function getSelectedDisplaySurface(stream: MediaStream): string | undefined {
  const [videoTrack] = stream.getVideoTracks();
  const settings = videoTrack?.getSettings() as MediaTrackSettings & {
    displaySurface?: string;
  };

  return settings?.displaySurface;
}

function getDeepgramStatusLabel(state: DeepgramConnectionState): string {
  switch (state) {
    case 'connecting':
      return 'Connecting Deepgram...';
    case 'open':
      return 'Deepgram connected';
    case 'error':
      return DEEPGRAM_ERROR_MESSAGES.clientErrorStatus;
    case 'closed':
      return 'Deepgram closed';
    case 'closing':
      return 'Closing Deepgram...';
    case 'idle':
    default:
      return 'Ready';
  }
}

async function getStoredDeepgramApiKey(): Promise<string> {
  const localValue = getLocalStorageApiKey();

  if (localValue) {
    return localValue;
  }

  if (typeof chrome === 'undefined' || !chrome.storage?.local) {
    return '';
  }

  return new Promise((resolve) => {
    chrome.storage.local.get(
      ['deepgramApiKey', 'deepgram.apiKey', 'DEEPGRAM_API_KEY'],
      (items: Record<string, unknown>) => {
        const runtimeError = chrome.runtime.lastError;

        if (runtimeError) {
          resolve('');
          return;
        }

        const value =
          items.deepgramApiKey ??
          items['deepgram.apiKey'] ??
          items.DEEPGRAM_API_KEY;

        resolve(typeof value === 'string' ? value.trim() : '');
      }
    );
  });
}

function getLocalStorageApiKey(): string {
  try {
    return (
      localStorage.getItem('deepgramApiKey') ??
      localStorage.getItem('DEEPGRAM_API_KEY') ??
      ''
    ).trim();
  } catch {
    return '';
  }
}

async function notifyRecordingStatusChanged(
  isRecording: boolean
): Promise<void> {
  const sendMessage = globalThis.chrome?.runtime?.sendMessage;

  if (!sendMessage) {
    return;
  }

  try {
    await sendMessage({
      type: RUNTIME_MESSAGE_TYPE.RECORDING_STATUS_CHANGED,
      isRecording,
      payload: { isRecording },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);

    if (message.includes('Receiving end does not exist')) {
      console.debug('[Recorder] No runtime receiver for recording status update.');
      return;
    }

    console.warn('[Recorder] Failed to notify recording status update:', error);
  }
}

export default RecorderPage;
