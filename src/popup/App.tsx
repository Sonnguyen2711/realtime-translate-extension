import { useEffect, useState } from 'react';
import './App.css';

const languages = [
  { label: 'English', value: 'en' },
  { label: 'Vietnamese', value: 'vi' },
  { label: 'Japanese', value: 'ja' },
];

function App() {
  const [sourceLanguage, setSourceLanguage] = useState('ja');
  const [targetLanguage, setTargetLanguage] = useState('vi');
  const [isRunning, setIsRunning] = useState(false);

  const isBusy = false;

  const canStart = !isRunning && !isBusy;
  const canStop = isRunning && !isBusy;

  useEffect(() => {
    const handleMessage = (message: { type?: string; isRecording?: boolean }) => {
      if (message.type === 'RECORDING_STATUS_CHANGED') {
        setIsRunning(Boolean(message.isRecording));
      }
    };

    chrome.runtime.onMessage.addListener(handleMessage);

    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, []);

  const swapLanguages = (): void => {
    if (isBusy || isRunning) {
      return;
    }

    setSourceLanguage(targetLanguage);
    setTargetLanguage(sourceLanguage);
  };

  const startSession = async (): Promise<void> => {
    try {
      const recorderUrl = new URL(chrome.runtime.getURL('recorder.html'));

      recorderUrl.searchParams.set('sourceLanguage', sourceLanguage);
      recorderUrl.searchParams.set('targetLanguage', targetLanguage);

      await openRecorderWindow(recorderUrl);
    } catch (error) {
      console.error('Cannot open recorder window:', error);
      alert(`Khong the mo recorder: ${getErrorMessage(error)}`);
    }
  };

  const stopSession = (): void => {
    alert('Hay bam Stop trong cua so Recorder dang mo.');
  };

  const statusLabel = isRunning ? 'Recording audio' : 'Ready';
  const statusDescription = isRunning
    ? 'Audio recording is running in recorder window.'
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
              disabled={isBusy || isRunning}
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
            disabled={isBusy || isRunning}
          >
            &#8644;
          </button>

          <label className="field">
            <span>Target language</span>

            <select
              value={targetLanguage}
              disabled={isBusy || isRunning}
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
          &#9654; {isBusy && !isRunning ? 'Starting...' : 'Start translation'}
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
    </main>
  );
}

async function openRecorderWindow(recorderUrl: URL): Promise<void> {
  const width = 560;
  const height = 610;
  const url = recorderUrl.toString();

  try {
    await createRecorderPopupWindow(url, width, height);
    return;
  } catch (error) {
    console.warn('Cannot create recorder popup window, opening a tab instead:', error);
  }

  await createRecorderTab(url);
}

function createRecorderPopupWindow(
  url: string,
  width: number,
  height: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.windows.create(
      {
        url,
        type: 'popup',
        width,
        height,
        focused: true,
      },
      () => {
        const error = chrome.runtime.lastError;

        if (error) {
          reject(new Error(error.message));
          return;
        }

        resolve();
      }
    );
  });
}

function createRecorderTab(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.tabs.create(
      {
        url,
        active: true,
      },
      () => {
        const error = chrome.runtime.lastError;

        if (error) {
          reject(new Error(error.message));
          return;
        }

        resolve();
      }
    );
  });
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Unknown error';
}

export default App;
