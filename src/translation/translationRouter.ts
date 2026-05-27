import { GroqTranslator } from './groqTranslator';
import { OpenAiCompatibleTranslator } from './openAiCompatibleTranslator';
import type {
  TranslationRequest,
  TranslationResult,
  TranslationRouterConfig,
  TranslatorProvider,
} from './translationTypes';

export class TranslationRouter {
  private readonly provider: TranslatorProvider;

  constructor(config: TranslationRouterConfig) {

    if (config.mode === 'custom') {
      this.provider = new OpenAiCompatibleTranslator({
        baseUrl: config.custom.baseUrl,
        apiKey: config.custom.apiKey,
        model: config.custom.model,
        providerName: 'custom',
      });
      return;
    }

    this.provider = new GroqTranslator(config.groq);
  }

  getProvider(): TranslatorProvider {
    return this.provider;
  }

  translate(request: TranslationRequest): Promise<TranslationResult> {
    return this.provider.translate(request);
  }
}
