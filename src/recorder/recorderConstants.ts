export const RECORDER_QUERY_PARAM = {
  SOURCE_LANGUAGE: 'sourceLanguage',
  TARGET_LANGUAGE: 'targetLanguage',
  TITLE: 'title',
} as const;

export const RECORDER_STATUS = {
  READY: 'Ready',
  RECORDING: 'Recording',
  STOPPED: 'Stopped',
  STOPPING: 'Stopping...',
  CHOOSE_AUDIO_SOURCE: 'Choose an audio source...',
  SCREEN_AUDIO_UNSUPPORTED: 'Screen audio is not supported.',
  NO_AUDIO_TRACK: 'No audio track found.',
} as const;

export const RECORDER_UI_TEXT = {
  DEFAULT_MEETING_TITLE: 'RealTime Meeting Translate',
  READY_TO_START: 'Ready to start live translation',
  TRANSCRIPT_PLACEHOLDER: 'Transcript will appear here...',
  TRANSLATION_PLACEHOLDER: 'Translation will appear here...',
  PCM_CHUNKS_LABEL: 'PCM chunks',
  LIVE_LABEL: 'LIVE',
  FINAL_LABEL: 'Final',
  LIVE_BADGE_LABEL: 'Live',
  COVER_LABEL: 'Mic',
  CLOSE_LABEL: 'x',
  LANGUAGE_SEPARATOR: ' - ',
} as const;

export const RECORDER_ERROR_MESSAGE = {
  FULL_SCREEN_AUDIO_UNSUPPORTED:'Cannot record full screen audio. Please choose a tab or window.',
  NO_AUDIO_TRACK:'No audio track found. Enable audio sharing when choosing a source.',
  DISPLAY_MEDIA_CANCELLED:'Source selection was canceled or Chrome could not capture audio.',
  PCM_PIPELINE_ERROR: 'PCM audio pipeline error.',
} as const;

export const RECORDER_LOG_PREFIX = '[Recorder]' as const;

export const CHROME_RUNTIME_NO_RECEIVER_ERROR =
  'Receiving end does not exist' as const;
