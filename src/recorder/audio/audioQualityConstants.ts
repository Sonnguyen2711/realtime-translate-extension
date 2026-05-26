export const AUDIO_QUALITY = {
  DEFAULT_SILENCE_THRESHOLD_RMS: 0.01,
  DEFAULT_SILENCE_HOLD_MS: 600,
  DEFAULT_NOISE_GATE_ENABLED: false,
  DEFAULT_NOISE_GATE_THRESHOLD: 0.008,
} as const;

export const DISPLAY_MEDIA_AUDIO_CONSTRAINTS = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  suppressLocalAudioPlayback: false,
} as const;

export function createDisplayMediaConstraints(): DisplayMediaStreamOptions {
  return {
    video: {
      logicalSurface: true,
      cursor: 'always',
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 30 },
    },
    audio: DISPLAY_MEDIA_AUDIO_CONSTRAINTS,
    preferCurrentTab: false,
    selfBrowserSurface: 'include',
    surfaceSwitching: 'include',
    systemAudio: 'exclude',
    windowAudio: 'window',
    monitorTypeSurfaces: 'exclude',
  } as unknown as DisplayMediaStreamOptions;
}

export const DEFAULT_PCM_AUDIO_LEVEL = {
  rms: 0,
  peak: 0,
  isSilent: false,
} as const;
