import { useEffect, useRef, useState } from 'react';
import { RUNTIME_MESSAGE_TYPE } from '../shared/constants';
import './App.css';

import {
  DEFAULT_GROQ_TRANSLATOR_MODEL,
  DEFAULT_TRANSLATOR_SETTINGS,
  GROQ_TRANSLATOR_MODEL_OPTIONS,
  loadTranslatorSettings,
  saveTranslatorSettings,
  type TranslatorSettings,
} from '../features/translator/translatorSettings';
import {
  DEFAULT_DEEPGRAM_SETTINGS,
  loadDeepgramSettings,
  saveDeepgramSettings,
  type DeepgramSettings,
} from '../stt/deepgramSettings';

const languages = [
  { label: 'English', value: 'en' },
  { label: 'Vietnamese', value: 'vi' },
  { label: 'Japanese', value: 'ja' },
];

function App() {
  const [sourceLanguage, setSourceLanguage] = useState('ja');
  const [targetLanguage, setTargetLanguage] = useState('vi');
  const [isRunning, setIsRunning] = useState(false);
  const [isOpeningRecorder, setIsOpeningRecorder] = useState(false);
  const [recorderWindowId, setRecorderWindowId] = useState<number | null>(null);

  const [translatorSettings, setTranslatorSettings] =
    useState<TranslatorSettings>(DEFAULT_TRANSLATOR_SETTINGS);
  const [deepgramSettings, setDeepgramSettings] =
    useState<DeepgramSettings>(DEFAULT_DEEPGRAM_SETTINGS);

  const isBusy = false;
  const isStartingRef = useRef(false);
  const recorderWindowIdRef = useRef<number | null>(null);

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
      });

    loadDeepgramSettings()
      .then((settings) => {
        if (isMounted) {
          setDeepgramSettings(settings);
        }
      })
      .catch((error) => {
        console.warn('Cannot load Deepgram settings:', error);

        if (isMounted) {
          setDeepgramSettings(DEFAULT_DEEPGRAM_SETTINGS);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [deepgramSettings]);

  const isRecorderOpen = recorderWindowId !== null;
  const canStart = !isRunning && !isBusy && !isOpeningRecorder && !isRecorderOpen;
  const canStop = isRunning && !isBusy;

  useEffect(() => {
    const handleMessage = (message: { type?: string; isRecording?: boolean }) => {
      if (message.type === RUNTIME_MESSAGE_TYPE.RECORDING_STATUS_CHANGED) {
        setIsRunning(Boolean(message.isRecording));
      }
    };

    chrome.runtime.onMessage.addListener(handleMessage);

    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, []);

  useEffect(() => {
    recorderWindowIdRef.current = recorderWindowId;
  }, [recorderWindowId]);

  useEffect(() => {
    let isMounted = true;

    findExistingRecorderView()
      .then((existingRecorder) => {
        if (!isMounted) {
          return;
        }

        setRecorderWindowId(existingRecorder?.windowId ?? null);
      })
      .catch((error) => {
        console.warn('Cannot check existing recorder window:', error);
      });

    const handleWindowRemoved = (closedWindowId: number): void => {
      if (closedWindowId !== recorderWindowIdRef.current) {
        return;
      }

      recorderWindowIdRef.current = null;
      setRecorderWindowId(null);
      setIsRunning(false);
      setIsOpeningRecorder(false);
      isStartingRef.current = false;
    };

    chrome.windows.onRemoved.addListener(handleWindowRemoved);

    return () => {
      isMounted = false;
      chrome.windows.onRemoved.removeListener(handleWindowRemoved);
    };
  }, []);

  const swapLanguages = (): void => {
    if (isBusy || isRunning || isOpeningRecorder || isRecorderOpen) {
      return;
    }

    setSourceLanguage(targetLanguage);
    setTargetLanguage(sourceLanguage);
  };

  const startSession = async (): Promise<void> => {
    if (isStartingRef.current || isOpeningRecorder || isRunning || isRecorderOpen) {
      return;
    }

    if (!deepgramSettings.apiKey.trim()) {
      alert('Vui lòng nhập Deepgram API key.');
      return;
    }

    if (!translatorSettings.apiKey.trim()) {
      alert('Vui lòng nhập API key cho translator.');
      return;
    }

    if (!translatorSettings.model.trim()) {
      alert('Vui lòng nhập model cho translator.');
      return;
    }

    if (
      translatorSettings.mode === 'custom' &&
      !translatorSettings.baseUrl.trim()
    ) {
      alert('Vui lòng nhập Base URL cho custom translator.');
      return;
    }

    isStartingRef.current = true;
    setIsOpeningRecorder(true);

    try {
      const recorderUrl = new URL(chrome.runtime.getURL('recorder.html'));

      recorderUrl.searchParams.set('sourceLanguage', sourceLanguage);
      recorderUrl.searchParams.set('targetLanguage', targetLanguage);
      recorderUrl.searchParams.set('deepgramModel', deepgramSettings.model);

      const openedRecorder = await openRecorderWindow(recorderUrl);

      setRecorderWindowId(openedRecorder.windowId);
    } catch (error) {
      console.error('Cannot open recorder window:', error);
      alert(`Khong the mo recorder: ${getErrorMessage(error)}`);
    } finally {
      isStartingRef.current = false;
      setIsOpeningRecorder(false);
    }
  };

  const stopSession = (): void => {
    alert('Hay bam Stop trong cua so Recorder dang mo.');
  };

  const statusLabel = isRunning ? 'Recording audio' : 'Ready';
  const hasCustomGroqModel =
    translatorSettings.mode === 'default' &&
    translatorSettings.model.trim().length > 0 &&
    !GROQ_TRANSLATOR_MODEL_OPTIONS.some(
      (modelOption) => modelOption.value === translatorSettings.model
    );
  const statusDescription = isRunning
    ? 'Audio recording is running in recorder window.'
    : isRecorderOpen
      ? 'Recorder window is already open.'
      : 'Choose languages and start translation.';

  return (
    <main className="popup">
      <header className="popup-header">
        <div className="brand">
          <img
            src="/icons/icons/icon128.png"
            alt="Realtime Meeting Translator"
            className="brand-logo"
          />

          <div>
            <h1>Realtime</h1>
            <p>Meeting Translator</p>
          </div>
        </div>

        <button className="icon-button" type="button" aria-label="Settings" title="Settings">
          &#9881;
        </button>
      </header>

      <section className="card meeting-card">
        <p className="section-label">Meeting source</p>

        <div className="meeting-row">
          <div className="meeting-info">
            <div className="teams-icon">T</div>
            <strong>Microsoft Teams</strong>
          </div>

          <span className={isRunning ? 'status-pill connected' : 'status-pill idle'}>
            <span />
            {isRunning ? 'Recording' : 'Ready'}
          </span>
        </div>
      </section>

      <section className="card">
        <p className="section-label">Languages</p>

        <div className="language-grid">
          <label className="field">
            <span>Source language</span>

            <select
              value={sourceLanguage}
              disabled={isBusy || isRunning || isOpeningRecorder || isRecorderOpen}
              onChange={(event) => setSourceLanguage(event.target.value)}
            >
              {languages.map((language) => (
                <option key={language.value} value={language.value}>
                  {language.label}
                </option>
              ))}
            </select>
          </label>

          <button
            className="swap-button"
            type="button"
            onClick={swapLanguages}
            aria-label="Swap languages"
            disabled={isBusy || isRunning || isOpeningRecorder || isRecorderOpen}
          >
            &#8644;
          </button>

          <label className="field">
            <span>Target language</span>

            <select
              value={targetLanguage}
              disabled={isBusy || isRunning || isOpeningRecorder || isRecorderOpen}
              onChange={(event) => setTargetLanguage(event.target.value)}
            >
              {languages.map((language) => (
                <option key={language.value} value={language.value}>
                  {language.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="card">
        <p className="section-label">Speech to Text</p>

        <label className="field">
          <span>Deepgram STT model</span>

          <select
            value={deepgramSettings.model}
            disabled={isBusy || isRunning || isOpeningRecorder || isRecorderOpen}
            onChange={(event) => {
              const next: DeepgramSettings = {
                ...deepgramSettings,
                model: event.target.value === 'nova-2' ? 'nova-2' : 'nova-3',
              };

              setDeepgramSettings(next);
              void saveDeepgramSettings(next);
            }}
          >
            <option value="nova-3">Nova 3</option>
            <option value="nova-2">Nova 2</option>
          </select>
        </label>
        <label className="field">
          <span>Deepgram API key</span>
          <span>
            {translatorSettings.mode === 'default'
              ? 'Groq API key'
              : 'Provider API key'}
          </span>

          <input
            type="password"
            value={deepgramSettings.apiKey}
            disabled={isBusy || isRunning || isOpeningRecorder || isRecorderOpen}
            placeholder={
              translatorSettings.mode === 'default' ? 'gsk_...' : 'API key'
            }
            onChange={(event) => {
              const next: DeepgramSettings = {
                ...deepgramSettings,
                apiKey: event.target.value,
              };

              setDeepgramSettings(next);
              void saveDeepgramSettings(next);
            }}
          />

          <p className="field-hint">
            Create your key from Deepgram Console, then paste it here. The key is
            stored locally in Chrome storage.
          </p>
        </label>
      </section>

      <section className="card">
        <p className="section-label">Translator provider</p>

        <label className="field">
          <span>Mode</span>

          <select
            value={translatorSettings.mode}
            disabled={isBusy || isRunning || isOpeningRecorder || isRecorderOpen}
            onChange={(event) => {
              const mode = event.target.value;

              if (mode === 'default') {
                const next: TranslatorSettings = {
                  mode: 'default',
                  provider: 'groq',
                  model: DEFAULT_GROQ_TRANSLATOR_MODEL,
                  apiKey: translatorSettings.apiKey,
                };

                setTranslatorSettings(next);
                void saveTranslatorSettings(next);
                return;
              }

              const next: TranslatorSettings = {
                mode: 'custom',
                provider: 'openai-compatible',
                baseUrl: 'https://api.openai.com/v1',
                model: '',
                apiKey: translatorSettings.apiKey,
              };

              setTranslatorSettings(next);
              void saveTranslatorSettings(next);
            }}
          >
            <option value="default">Default - Groq</option>
            <option value="custom">Custom - OpenAI compatible</option>
          </select>
        </label>

        {translatorSettings.mode === 'custom' && (
          <label className="field">
            <span>Base URL</span>

            <input
              value={translatorSettings.baseUrl}
              disabled={isBusy || isRunning || isOpeningRecorder || isRecorderOpen}
              placeholder="https://api.openai.com/v1"
              onChange={(event) => {
                const next: TranslatorSettings = {
                  ...translatorSettings,
                  baseUrl: event.target.value,
                };

                setTranslatorSettings(next);
                void saveTranslatorSettings(next);
              }}
            />
          </label>
        )}

        <label className="field">
          <span>Model</span>

          {translatorSettings.mode === 'default' ? (
            <select
              value={translatorSettings.model}
              disabled={isBusy || isRunning || isOpeningRecorder || isRecorderOpen}
              onChange={(event) => {
                const next: TranslatorSettings = {
                  ...translatorSettings,
                  model: event.target.value,
                };
                setTranslatorSettings(next);
                void saveTranslatorSettings(next);
              }}
            >
              {hasCustomGroqModel && (
                <option value={translatorSettings.model}>
                  {translatorSettings.model}
                </option>
              )}

              {GROQ_TRANSLATOR_MODEL_OPTIONS.map((modelOption) => (
                <option key={modelOption.value} value={modelOption.value}>
                  {modelOption.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              value={translatorSettings.model}
              disabled={isBusy || isRunning || isOpeningRecorder || isRecorderOpen}
              placeholder="gpt-4o-mini"
              onChange={(event) => {
                const next: TranslatorSettings = {
                  ...translatorSettings,
                  model: event.target.value,
                };

                setTranslatorSettings(next);
                void saveTranslatorSettings(next);
              }}
            />
          )}
        </label>

        <label className="field">
          <span>API key</span>

          <input
            type="password"
            value={translatorSettings.apiKey}
            disabled={isBusy || isRunning || isOpeningRecorder || isRecorderOpen}
            placeholder="API key"
            onChange={(event) => {
              const next: TranslatorSettings = {
                ...translatorSettings,
                apiKey: event.target.value,
              };

              setTranslatorSettings(next);
              void saveTranslatorSettings(next);
            }}
          />
        </label>
      </section>

      <section className="card status-card">
        <div className="wave-icon">
          <span />
          <span />
          <span />
          <span />
        </div>

        <div>
          <p className="section-label">Status</p>
          <h2>{statusLabel}</h2>
          <p>{statusDescription}</p>
        </div>
      </section>

      <div className="actions">
        <button
          className="primary-button"
          type="button"
          onClick={startSession}
          disabled={!canStart}
        >
          &#9654; {isOpeningRecorder ? 'Opening...' : 'Start translation'}
        </button>

        <button
          className="secondary-button"
          type="button"
          onClick={stopSession}
          disabled={!canStop}
        >
          &#9632; {isBusy && isRunning ? 'Stopping...' : 'Stop'}
        </button>
      </div>

      <nav className="bottom-nav">
        <button className="active" type="button">
          <span>&#8962;</span>
          Home
        </button>

        <button type="button">
          <span>&#9719;</span>
          History
        </button>

        <button type="button">
          <span>&#9881;</span>
          Settings
        </button>
      </nav>
    </main >
  );
}

type RecorderView = {
  windowId: number;
  tabId?: number;
};

async function openRecorderWindow(recorderUrl: URL): Promise<RecorderView> {
  const width = 430;
  const height = 800;
  const url = recorderUrl.toString();
  const existingRecorder = await findExistingRecorderView();

  if (existingRecorder) {
    await focusRecorderView(existingRecorder);
    return existingRecorder;
  }

  try {
    return await createRecorderPopupWindow(url, width, height);
  } catch (error) {
    console.warn('Cannot create recorder popup window, opening a tab instead:', error);
  }

  return createRecorderTab(url);
}

function createRecorderPopupWindow(
  url: string,
  width: number,
  height: number
): Promise<RecorderView> {
  return new Promise((resolve, reject) => {
    chrome.windows.create(
      {
        url,
        type: 'popup',
        width,
        height,
        focused: true,
      },
      (createdWindow) => {
        const error = chrome.runtime.lastError;

        if (error) {
          reject(new Error(error.message));
          return;
        }

        if (createdWindow?.id === undefined) {
          reject(new Error('Recorder window was not created.'));
          return;
        }

        resolve({
          windowId: createdWindow.id,
          tabId: createdWindow.tabs?.[0]?.id,
        });
      }
    );
  });
}

function createRecorderTab(url: string): Promise<RecorderView> {
  return new Promise((resolve, reject) => {
    chrome.tabs.create(
      {
        url,
        active: true,
      },
      (createdTab) => {
        const error = chrome.runtime.lastError;

        if (error) {
          reject(new Error(error.message));
          return;
        }

        if (createdTab.windowId === undefined) {
          reject(new Error('Recorder tab was not created.'));
          return;
        }

        resolve({
          windowId: createdTab.windowId,
          tabId: createdTab.id,
        });
      }
    );
  });
}

function findExistingRecorderView(): Promise<RecorderView | null> {
  const recorderUrl = chrome.runtime.getURL('recorder.html');

  return new Promise((resolve, reject) => {
    chrome.windows.getAll({ populate: true }, (windows) => {
      const error = chrome.runtime.lastError;

      if (error) {
        reject(new Error(error.message));
        return;
      }

      for (const browserWindow of windows) {
        const recorderTab = browserWindow.tabs?.find((tab) =>
          tab.url?.startsWith(recorderUrl)
        );

        if (browserWindow.id !== undefined && recorderTab) {
          resolve({
            windowId: browserWindow.id,
            tabId: recorderTab.id,
          });
          return;
        }
      }

      resolve(null);
    });
  });
}

async function focusRecorderView(recorderView: RecorderView): Promise<void> {
  await focusWindow(recorderView.windowId);

  if (recorderView.tabId !== undefined) {
    await focusTab(recorderView.tabId);
  }
}

function focusWindow(windowId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.windows.update(windowId, { focused: true }, () => {
      const error = chrome.runtime.lastError;

      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve();
    });
  });
}

function focusTab(tabId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.tabs.update(tabId, { active: true }, () => {
      const error = chrome.runtime.lastError;

      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve();
    });
  });
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Unknown error';
}

export default App;
