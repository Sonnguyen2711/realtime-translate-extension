export type TranslatorMode = 'default' | 'custom';

export interface TranslationRequest {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
  signal?: AbortSignal;
}

export interface TranslationResult {
  text: string;
  provider: string;
  model: string;
  latencyMs: number;
}

export interface TranslatorProvider {
  translate(request: TranslationRequest): Promise<TranslationResult>;
}

export interface OpenAiCompatibleTranslatorConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  providerName: string;
}

export interface TranslationRouterConfig {
  mode: TranslatorMode;
  sourceLanguage: string;
  targetLanguage: string;
  groq: {
    apiKey: string;
    model: string;
  };
  custom: {
    baseUrl: string;
    apiKey: string;
    model: string;
  };
}
