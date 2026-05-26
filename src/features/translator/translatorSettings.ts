export const TRANSLATOR_SETTINGS_STORAGE_KEY = 'rmt.translator.settings';

export type DefaultGroqTranslatorSettings = {
  mode: 'default';
  provider: 'groq';
  model: string;
  apiKey: string;
};

export type CustomOpenAICompatibleTranslatorSettings = {
  mode: 'custom';
  provider: 'openai-compatible';
  baseUrl: string;
  model: string;
  apiKey: string;
};

export type TranslatorSettings =
  | DefaultGroqTranslatorSettings
  | CustomOpenAICompatibleTranslatorSettings;

export const DEFAULT_TRANSLATOR_SETTINGS: TranslatorSettings = {
  mode: 'default',
  provider: 'groq',
  model: 'llama-3.3-70b-versatile',
  apiKey: '',
};

export function isTranslatorSettings(value: unknown): value is TranslatorSettings {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;

  if (
    record.mode === 'default' &&
    record.provider === 'groq' &&
    typeof record.model === 'string' &&
    typeof record.apiKey === 'string'
  ) {
    return true;
  }

  return (
    record.mode === 'custom' &&
    record.provider === 'openai-compatible' &&
    typeof record.baseUrl === 'string' &&
    typeof record.model === 'string' &&
    typeof record.apiKey === 'string'
  );
}

export async function loadTranslatorSettings(): Promise<TranslatorSettings> {
  const result = await chrome.storage.local.get(TRANSLATOR_SETTINGS_STORAGE_KEY);
  const stored = result[TRANSLATOR_SETTINGS_STORAGE_KEY];

  if (isTranslatorSettings(stored)) {
    return stored;
  }

  return DEFAULT_TRANSLATOR_SETTINGS;
}

export async function saveTranslatorSettings(
  settings: TranslatorSettings
): Promise<void> {
  await chrome.storage.local.set({
    [TRANSLATOR_SETTINGS_STORAGE_KEY]: settings,
  });
}