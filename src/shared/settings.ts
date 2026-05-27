import type { TranslationRouterConfig, TranslatorMode } from '../translation';

export const DEFAULT_SOURCE_LANGUAGE = 'ja';
export const DEFAULT_TARGET_LANGUAGE = 'vi';
export const DEFAULT_GROQ_MODEL = 'llama-3.1-8b-instant';
export const TRANSLATION_SETTINGS_STORAGE_KEY = 'translationSettings';

export const DEFAULT_TRANSLATION_SETTINGS: TranslationRouterConfig = {
  mode: 'default',
  sourceLanguage: DEFAULT_SOURCE_LANGUAGE,
  targetLanguage: DEFAULT_TARGET_LANGUAGE,
  groq: {
    apiKey: '',
    model: DEFAULT_GROQ_MODEL,
  },
  custom: {
    baseUrl: '',
    apiKey: '',
    model: '',
  },
};

const TRANSLATOR_MODES: TranslatorMode[] = ['default', 'custom'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function normalizeString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function normalizeMode(value: unknown): TranslatorMode {
  return typeof value === 'string' && TRANSLATOR_MODES.includes(value as TranslatorMode)
    ? (value as TranslatorMode)
    : 'default';
}

export function normalizeTranslationSettings(input: unknown): TranslationRouterConfig {
  const inputRecord = isRecord(input) ? input : {};
  const groqRecord = isRecord(inputRecord.groq) ? inputRecord.groq : {};
  const customRecord = isRecord(inputRecord.custom) ? inputRecord.custom : {};

  const settings: TranslationRouterConfig = {
    mode: normalizeMode(inputRecord.mode),
    sourceLanguage: normalizeString(
      inputRecord.sourceLanguage,
      DEFAULT_TRANSLATION_SETTINGS.sourceLanguage,
    ),
    targetLanguage: normalizeString(
      inputRecord.targetLanguage,
      DEFAULT_TRANSLATION_SETTINGS.targetLanguage,
    ),
    groq: {
      apiKey: normalizeString(groqRecord.apiKey, DEFAULT_TRANSLATION_SETTINGS.groq.apiKey),
      model: normalizeString(groqRecord.model, DEFAULT_TRANSLATION_SETTINGS.groq.model),
    },
    custom: {
      baseUrl: normalizeString(customRecord.baseUrl, DEFAULT_TRANSLATION_SETTINGS.custom.baseUrl),
      apiKey: normalizeString(customRecord.apiKey, DEFAULT_TRANSLATION_SETTINGS.custom.apiKey),
      model: normalizeString(customRecord.model, DEFAULT_TRANSLATION_SETTINGS.custom.model),
    },
  };

  return settings;
}
