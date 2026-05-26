export type PcmAudioChunk = {
  sequence: number;
  data: ArrayBuffer;
  sampleRate: number;
  channels: 1;
  durationMs: number;
  byteLength: number;
  capturedAt: number;
};

export type PcmAudioPipeline = {
  sampleRate: number;
  stop: () => Promise<void>;
};

export type CreatePcmAudioPipelineOptions = {
  chunkDurationMs?: number;
  onChunk: (chunk: PcmAudioChunk) => void;
  onError?: (error: Error) => void;
};
