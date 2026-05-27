import { OpenAiCompatibleTranslator } from './openAiCompatibleTranslator';
import type {
  TranslationRequest,
  TranslationResult,
  TranslatorProvider,
} from './translationTypes';

export interface GroqTranslatorConfig {
  apiKey: string;
  model: string;
}

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_GROQ_MODEL = 'llama-3.1-8b-instant';

export class GroqTranslator implements TranslatorProvider {
  private readonly translator: OpenAiCompatibleTranslator;

  constructor(config: GroqTranslatorConfig) {
    this.translator = new OpenAiCompatibleTranslator({
      baseUrl: GROQ_BASE_URL,
      apiKey: config.apiKey,
      model: config.model.trim() || DEFAULT_GROQ_MODEL,
      providerName: 'groq',
    });
  }

  translate(request: TranslationRequest): Promise<TranslationResult> {
    return this.translator.translate(request);
  }
}
