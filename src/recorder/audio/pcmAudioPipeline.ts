import type {
  CreatePcmAudioPipelineOptions,
  PcmAudioPipeline,
} from './pcmTypes';
import { PCM_AUDIO, PCM_PIPELINE_ERROR_MESSAGE } from './pcmConstants';

type PcmProcessorMessage = {
  type?: string;
  sequence?: unknown;
  sampleRate?: unknown;
  channels?: unknown;
  durationMs?: unknown;
  buffer?: unknown;
};

export async function createPcmAudioPipeline(
  stream: MediaStream,
  options: CreatePcmAudioPipelineOptions
): Promise<PcmAudioPipeline> {
  if (stream.getAudioTracks().length === 0) {
    throw new Error(PCM_PIPELINE_ERROR_MESSAGE.NO_AUDIO_TRACK);
  }

  const AudioContextConstructor = window.AudioContext;

  if (!AudioContextConstructor) {
    throw new Error(PCM_PIPELINE_ERROR_MESSAGE.AUDIO_CONTEXT_UNSUPPORTED);
  }

  const audioContext = new AudioContextConstructor();
  let source: MediaStreamAudioSourceNode | null = null;
  let workletNode: AudioWorkletNode | null = null;
  let stopped = false;

  const cleanupAfterFailure = async (): Promise<void> => {
    source?.disconnect();
    workletNode?.disconnect();

    if (audioContext.state !== 'closed') {
      await audioContext.close();
    }
  };

  try {
    const processorUrl = chrome.runtime.getURL(PCM_AUDIO.WORKLET_MODULE_PATH);

    await audioContext.audioWorklet.addModule(processorUrl);

    source = audioContext.createMediaStreamSource(stream);
    workletNode = new AudioWorkletNode(
      audioContext,
      PCM_AUDIO.WORKLET_PROCESSOR_NAME,
      {
        processorOptions: {
          chunkDurationMs:
            options.chunkDurationMs ?? PCM_AUDIO.DEFAULT_CHUNK_DURATION_MS,
        },
      }
    );

    workletNode.port.onmessage = (event: MessageEvent<PcmProcessorMessage>) => {
      const message = event.data;

      if (message?.type !== PCM_AUDIO.MESSAGE_TYPE_PCM_CHUNK) {
        return;
      }

      if (!(message.buffer instanceof ArrayBuffer)) {
        options.onError?.(
          new Error(PCM_PIPELINE_ERROR_MESSAGE.INVALID_PROCESSOR_BUFFER)
        );
        return;
      }

      if (message.buffer.byteLength === 0) {
        return;
      }

      options.onChunk({
        sequence:
          typeof message.sequence === 'number' ? message.sequence : 0,
        data: message.buffer,
        sampleRate:
          typeof message.sampleRate === 'number'
            ? message.sampleRate
            : audioContext.sampleRate,
        channels: PCM_AUDIO.OUTPUT_CHANNELS,
        durationMs:
          typeof message.durationMs === 'number' ? message.durationMs : 0,
        byteLength: message.buffer.byteLength,
        capturedAt: Date.now(),
      });
    };

    workletNode.port.onmessageerror = () => {
      options.onError?.(
        new Error(PCM_PIPELINE_ERROR_MESSAGE.PROCESSOR_MESSAGE_ERROR)
      );
    };

    workletNode.addEventListener('processorerror', () => {
      options.onError?.(new Error(PCM_PIPELINE_ERROR_MESSAGE.PROCESSOR_ERROR));
    });

    source.connect(workletNode);

    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }
  } catch (error) {
    await cleanupAfterFailure();
    throw error;
  }

  return {
    sampleRate: audioContext.sampleRate,
    stop: async () => {
      if (stopped) {
        return;
      }

      stopped = true;

      if (workletNode) {
        workletNode.port.onmessage = null;
        workletNode.port.onmessageerror = null;
      }

      source?.disconnect();
      workletNode?.disconnect();

      if (audioContext.state !== 'closed') {
        await audioContext.close();
      }

      source = null;
      workletNode = null;
    },
  };
}
