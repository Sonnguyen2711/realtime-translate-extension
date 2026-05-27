import type { TranslationRouterConfig } from '../translation';
import {
  DEFAULT_TRANSLATION_SETTINGS,
  TRANSLATION_SETTINGS_STORAGE_KEY,
  normalizeTranslationSettings,
} from './settings';

interface ChromeStorageLocalArea {
  get(
    keys: string | string[] | Record<string, unknown> | null,
    callback: (items: Record<string, unknown>) => void,
  ): void;
  set(items: Record<string, unknown>, callback?: () => void): void;
}

interface ChromeStorageRuntime {
  runtime?: {
    lastError?: {
      message?: string;
    };
  };
  storage?: {
    local?: ChromeStorageLocalArea;
  };
}

function getChromeStorageLocal(): ChromeStorageLocalArea | undefined {
  if (typeof chrome === 'undefined') {
    return undefined;
  }

  const chromeStorage = chrome as ChromeStorageRuntime;
  return chromeStorage.storage?.local;
}

function getLocalStorage(): Storage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch (_error: unknown) {
    return undefined;
  }
}

async function loadFromChromeStorage(
  storage: ChromeStorageLocalArea,
): Promise<TranslationRouterConfig> {
  return new Promise((resolve) => {
    storage.get(TRANSLATION_SETTINGS_STORAGE_KEY, (items) => {
      resolve(normalizeTranslationSettings(items[TRANSLATION_SETTINGS_STORAGE_KEY]));
    });
  });
}

async function saveToChromeStorage(
  storage: ChromeStorageLocalArea,
  settings: TranslationRouterConfig,
): Promise<void> {
  return new Promise((resolve, reject) => {
    storage.set({ [TRANSLATION_SETTINGS_STORAGE_KEY]: settings }, () => {
      const lastError = (chrome as ChromeStorageRuntime).runtime?.lastError;

      if (lastError) {
        reject(new Error('Chrome storage save failed.'));
        return;
      }

      resolve();
    });
  });
}

function loadFromLocalStorage(storage: Storage): TranslationRouterConfig {
  const rawSettings = storage.getItem(TRANSLATION_SETTINGS_STORAGE_KEY);

  if (!rawSettings) {
    return normalizeTranslationSettings(DEFAULT_TRANSLATION_SETTINGS);
  }

  return normalizeTranslationSettings(JSON.parse(rawSettings) as unknown);
}

function saveToLocalStorage(storage: Storage, settings: TranslationRouterConfig): void {
  storage.setItem(TRANSLATION_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export async function loadTranslationSettings(): Promise<TranslationRouterConfig> {
  const chromeStorage = getChromeStorageLocal();

  if (chromeStorage) {
    try {
      return await loadFromChromeStorage(chromeStorage);
    } catch (_error: unknown) {
      throw new Error('Load from Chrome storage faild');
    }
  }

  const fallbackStorage = getLocalStorage();

  if (fallbackStorage) {
    try {
      return loadFromLocalStorage(fallbackStorage);
    } catch (_error: unknown) {
      throw new Error('Load from local storage faild');
    }
  }

  return normalizeTranslationSettings(DEFAULT_TRANSLATION_SETTINGS);
}

export async function saveTranslationSettings(settings: TranslationRouterConfig): Promise<void> {
  const normalizedSettings = normalizeTranslationSettings(settings);
  const chromeStorage = getChromeStorageLocal();

  if (chromeStorage) {
    try {
      await saveToChromeStorage(chromeStorage, normalizedSettings);
      return;
    } catch (_error: unknown) {
      throw new Error('Save to Chrome storage faild');
    }
  }

  const fallbackStorage = getLocalStorage();

  if (fallbackStorage) {
    try {
      saveToLocalStorage(fallbackStorage, normalizedSettings);
    } catch (_error: unknown) {
      throw new Error('Load to local storage faild');
    }
  }
}
