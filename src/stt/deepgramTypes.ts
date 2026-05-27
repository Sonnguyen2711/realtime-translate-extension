export type DeepgramClientOptions = {
  apiKey: string;
  model: DeepgramSttModel;
  language: string;
  sampleRate: number;
  channels: number;
  interimResults: boolean;
  endpointing: number;
  utteranceEndMs: number;
  punctuate: boolean;
  smartFormat: boolean;
};

export type DeepgramSttModel = 'nova-2' | 'nova-3';

export type DeepgramConnectionState =
  | 'idle'
  | 'connecting'
  | 'open'
  | 'closing'
  | 'closed'
  | 'error';

export type DeepgramTranscriptPayload = {
  raw: unknown;
  text: string;
  isFinal: boolean;
  speechFinal: boolean;
  receivedAt: number;
};

export type DeepgramClientEventHandlers = {
  onOpen?: () => void;
  onClose?: (event?: CloseEvent) => void;
  onError?: (error: Error | Event) => void;
  onTranscript?: (payload: DeepgramTranscriptPayload) => void;
  onStateChange?: (state: DeepgramConnectionState) => void;
};
