import { buildTranslationMessages } from './translationPrompt';
import {
  createMissingTranslatorConfigMessage,
  createProviderRequestFailedMessage,
} from './translateErrorMessage';
import type {
  OpenAiCompatibleTranslatorConfig,
  TranslationRequest,
  TranslationResult,
  TranslatorProvider,
} from './translationTypes';

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

function assertConfigValue(value: string, name: string): string {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    throw new Error(createMissingTranslatorConfigMessage(name));
  }

  return trimmedValue;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseChatCompletionResponse(value: unknown): ChatCompletionResponse {
  if (!isRecord(value)) {
    return {};
  }

  const choices = value.choices;

  if (!Array.isArray(choices)) {
    return {};
  }

  const parsedChoices = choices.map((choice) => {
    if (!isRecord(choice) || !isRecord(choice.message)) {
      return {};
    }

    const content = choice.message.content;

    return {
      message: {
        content: typeof content === 'string' ? content : undefined,
      },
    };
  });

  return { choices: parsedChoices };
}

export class OpenAiCompatibleTranslator implements TranslatorProvider {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly providerName: string;

  constructor(config: OpenAiCompatibleTranslatorConfig) {
    this.baseUrl = assertConfigValue(config.baseUrl, 'baseUrl').replace(/\/+$/, '');
    this.apiKey = assertConfigValue(config.apiKey, 'apiKey');
    this.model = assertConfigValue(config.model, 'model');
    this.providerName = assertConfigValue(config.providerName, 'providerName');
  }

  async translate(request: TranslationRequest): Promise<TranslationResult> {
    const startedAt = performance.now();
    const text = request.text.trim();

    if (!text) {
      return {
        text: '',
        provider: this.providerName,
        model: this.model,
        latencyMs: Math.round(performance.now() - startedAt),
      };
    }

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: buildTranslationMessages({
          text,
          sourceLanguage: request.sourceLanguage,
          targetLanguage: request.targetLanguage,
        }),
        temperature: 0,
        max_tokens: 512,
      }),
      signal: request.signal,
    });

    if (!response.ok) {
      const body = await response.text();
      const shortBody = body.slice(0, 300);
      throw new Error(createProviderRequestFailedMessage(response.status, shortBody));
    }

    const data = parseChatCompletionResponse(await response.json());
    const content = data.choices?.[0]?.message?.content ?? '';

    return {
      text: content.trim(),
      provider: this.providerName,
      model: this.model,
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }
}
