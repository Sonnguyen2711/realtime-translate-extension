const PCM_AUDIO = {
  DEFAULT_CHUNK_DURATION_MS: 200,
  OUTPUT_CHANNELS: 1,
  MESSAGE_TYPE_PCM_CHUNK: 'pcm-chunk',
  WORKLET_PROCESSOR_NAME: 'pcm-processor',
};

const PCM_SAMPLE = {
  FLOAT_MIN: -1,
  FLOAT_MAX: 1,
  INT16_POSITIVE_MAX: 0x7fff,
  INT16_NEGATIVE_MAX: 0x8000,
};

class PcmProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();

    const chunkDurationMs =
      options.processorOptions?.chunkDurationMs ??
      PCM_AUDIO.DEFAULT_CHUNK_DURATION_MS;

    this.chunkDurationMs = chunkDurationMs;
    this.targetSamplesPerChunk = Math.round(
      (sampleRate * chunkDurationMs) / 1000
    );
    this.pendingSamples = new Int16Array(this.targetSamplesPerChunk);
    this.pendingSampleCount = 0;
    this.sequence = 0;
  }

  process(inputs) {
    const input = inputs[0];

    if (!input || input.length === 0 || input[0].length === 0) {
      return true;
    }

    const frameCount = input[0].length;

    for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
      let monoSample = 0;

      for (let channelIndex = 0; channelIndex < input.length; channelIndex += 1) {
        monoSample += input[channelIndex][frameIndex] ?? 0;
      }

      monoSample /= input.length;
      this.pendingSamples[this.pendingSampleCount] = this.floatToInt16(monoSample);
      this.pendingSampleCount += 1;

      if (this.pendingSampleCount === this.targetSamplesPerChunk) {
        this.postChunk();
      }
    }

    return true;
  }

  floatToInt16(sample) {
    const clampedSample = Math.max(
      PCM_SAMPLE.FLOAT_MIN,
      Math.min(PCM_SAMPLE.FLOAT_MAX, sample)
    );

    return clampedSample < 0
      ? clampedSample * PCM_SAMPLE.INT16_NEGATIVE_MAX
      : clampedSample * PCM_SAMPLE.INT16_POSITIVE_MAX;
  }

  postChunk() {
    const chunk = new Int16Array(this.pendingSamples);
    const buffer = chunk.buffer;

    this.port.postMessage(
      {
        type: PCM_AUDIO.MESSAGE_TYPE_PCM_CHUNK,
        sequence: this.sequence,
        sampleRate,
        channels: PCM_AUDIO.OUTPUT_CHANNELS,
        durationMs: this.chunkDurationMs,
        buffer,
      },
      [buffer]
    );

    this.sequence += 1;
    this.pendingSampleCount = 0;
  }
}

registerProcessor(PCM_AUDIO.WORKLET_PROCESSOR_NAME, PcmProcessor);
