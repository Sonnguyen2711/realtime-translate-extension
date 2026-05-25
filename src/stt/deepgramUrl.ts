import type { DeepgramClientOptions } from './deepgramTypes';

export function buildDeepgramListenUrl(options: DeepgramClientOptions): URL {
  const url = new URL('wss://api.deepgram.com/v1/listen');

  url.searchParams.set('model', options.model || 'nova-3');
  url.searchParams.set('language', options.language);
  url.searchParams.set('encoding', 'linear16');
  url.searchParams.set('sample_rate', String(options.sampleRate));
  url.searchParams.set('channels', String(options.channels || 1));
  url.searchParams.set('interim_results', String(options.interimResults));
  url.searchParams.set('endpointing', String(options.endpointing));
  url.searchParams.set('utterance_end_ms', String(options.utteranceEndMs));
  url.searchParams.set('punctuate', String(options.punctuate));
  url.searchParams.set('smart_format', String(options.smartFormat));

  return url;
}