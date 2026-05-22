import { useRef, useState } from 'react';
import './recorder.css';

const languages = [
  { label: 'English', value: 'en' },
  { label: 'Vietnamese', value: 'vi' },
  { label: 'Japanese', value: 'ja' },
];

function RecorderPage() {
  const searchParams = new URLSearchParams(window.location.search);

  const sourceLanguage = searchParams.get('sourceLanguage') ?? 'ja';
  const targetLanguage = searchParams.get('targetLanguage') ?? 'vi';
  const meetingTitle = searchParams.get('title') ?? 'RealTime Meeting Translate';

  const [isRecording, setIsRecording] = useState(false);
  const [status, setStatus] = useState('Ready');
  const [sourceText] = useState('');
  const [translatedText] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const displayStreamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = async (): Promise<void> => {
    try {
      setStatus('Choose an audio source...');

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
        setStatus('Screen audio is not supported.');
        alert('Khong the thu am toan man hinh vi Chrome co the thu toan bo audio cua may. Hay chon tab hoac window.');
        return;
      }

      if (audioTracks.length === 0) {
        stopTracks(displayStream);
        setStatus('No audio track found.');
        alert('Không lấy được audio. Hãy bật chia sẻ audio khi chọn nguồn.');
        return;
      }

      const audioStream = new MediaStream(audioTracks);
      const mimeType = getSupportedAudioMimeType();

      const mediaRecorder = new MediaRecorder(
        audioStream,
        mimeType ? { mimeType } : undefined
      );

      chunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: mimeType || 'audio/webm',
        });

        if (blob.size > 0) {
          downloadAudioFile(blob);
        }

        chunksRef.current = [];

        stopTracks(audioStream);
        stopTracks(displayStream);

        audioStreamRef.current = null;
        displayStreamRef.current = null;
        mediaRecorderRef.current = null;

        setIsRecording(false);
        setStatus('Stopped');

        chrome.runtime.sendMessage({
          type: 'RECORDING_STATUS_CHANGED',
          isRecording: false,
        });
      };

      audioTracks.forEach((track) => {
        track.onended = () => {
          stopRecording();
        };
      });

      audioStreamRef.current = audioStream;
      displayStreamRef.current = displayStream;
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.start(1000);

      setIsRecording(true);
      setStatus('Recording');

      chrome.runtime.sendMessage({
        type: 'RECORDING_STATUS_CHANGED',
        isRecording: true,
      });
    } catch (error) {
      console.error(error);
      setIsRecording(false);
      setStatus('Ready');
      alert('Bạn đã hủy chọn nguồn hoặc Chrome không cho capture.');
    }
  };

  const stopRecording = (): void => {
    const mediaRecorder = mediaRecorderRef.current;

    if (!mediaRecorder) {
      stopTracks(audioStreamRef.current ?? undefined);
      stopTracks(displayStreamRef.current ?? undefined);

      audioStreamRef.current = null;
      displayStreamRef.current = null;

      chrome.runtime.sendMessage({
        type: 'RECORDING_STATUS_CHANGED',
        isRecording: false,
      });
      return;
    }

    if (mediaRecorder.state !== 'inactive') {
      setStatus('Stopping...');
      mediaRecorder.requestData();
      mediaRecorder.stop();
    }
  };

    const sourceLabel = getLanguageLabel(sourceLanguage);
    const targetLabel = getLanguageLabel(targetLanguage);

  return (
  <main className="recorder-scene">
    <div className="recorder-stage">
      <p className="recorder-context-line">
        <span className={isRecording ? 'context-dot active' : 'context-dot'} />
        {isRecording
          ? `Listening to ${meetingTitle}`
          : 'Ready to start live translation'}
      </p>

      <section className="recorder-card-v2">
        <div className="recorder-card-layout">
          <div className="recorder-cover">
            <div className="recorder-cover-icon">🎙</div>
          </div>

          <div className="recorder-card-content">
            <div className="recorder-top-row">
              <div className="recorder-title-wrap">
                <h1>{meetingTitle}</h1>
                <p>
                  {sourceLabel} → {targetLabel}
                </p>
              </div>

              <div className="recorder-mini-actions">
                <button
                  className="mini-btn start"
                  type="button"
                  onClick={startRecording}
                  disabled={isRecording}
                >
                  Start
                </button>

                <button
                  className="mini-btn stop"
                  type="button"
                  onClick={stopRecording}
                  disabled={!isRecording}
                >
                  Stop
                </button>

                <button
                  className="mini-btn close"
                  type="button"
                  onClick={() => window.close()}
                  aria-label="Close"
                  title="Close"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="recorder-progress-track">
              <span className={isRecording ? 'progress-fill active' : 'progress-fill'} />
            </div>

            <div className="transcript-feed">
              <article className="translation-entry">
                <div className="translation-entry-meta">
                  <span className="final-badge">
                    {isRecording ? 'Live' : 'Final'}
                  </span>
                  <span className="language-chip">
                    {sourceLanguage} - {targetLanguage}
                  </span>
                  <span className="time-chip">1:06 - 1:23</span>
                </div>

                <p className="source-line">
                  {sourceText || 'Transcript will appear here...'}
                </p>

                <div className="translation-box">
                  <p>{translatedText || 'Translation will appear here...'}</p>
                </div>
              </article>
            </div>

            <div className="recorder-card-footer">
              <span className={isRecording ? 'live-badge active' : 'live-badge'}>
                <span />
                {isRecording ? 'LIVE' : status}
              </span>

              <span className="lang-badge">
                {sourceLabel} → {targetLabel}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  </main>
);

function getLanguageLabel(value: string): string {
  return languages.find((language) => language.value === value)?.label ?? value;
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

function getSupportedAudioMimeType(): string {
  const mimeTypes = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'video/webm;codecs=opus',
    'video/webm',
  ];

  return mimeTypes.find((mimeType) => MediaRecorder.isTypeSupported(mimeType)) ?? '';
}

function downloadAudioFile(blob: Blob): void {
  const timestamp = new Date()
    .toISOString()
    .replaceAll(':', '-')
    .replaceAll('.', '-');

  const fileName = `translate-meeting-audio-${timestamp}.webm`;
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}
}

export default RecorderPage;
