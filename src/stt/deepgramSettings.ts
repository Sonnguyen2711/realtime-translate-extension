import {
    DEEPGRAM_DEFAULT_MODEL,
    normalizeDeepgramSttModel,
    type DeepgramSttModel,
} from '../stt';

export const DEEPGRAM_SETTINGS_STORAGE_KEY = 'rmt.deepgram.settings';

const LEGACY_DEEPGRAM_API_KEY_STORAGE_KEYS = [
    'deepgramApiKey',
    'deepgram.apiKey',
    'DEEPGRAM_API_KEY',
] as const;

export type DeepgramSettings = {
    model: DeepgramSttModel;
    apiKey: string;
};

export const DEFAULT_DEEPGRAM_SETTINGS: DeepgramSettings = {
    model: DEEPGRAM_DEFAULT_MODEL,
    apiKey: '',
};

export function normalizeDeepgramSettings(input: unknown): DeepgramSettings {
    if (!isRecord(input)) {
        return DEFAULT_DEEPGRAM_SETTINGS;
    }

    return {
        model: normalizeDeepgramSttModel(input.model),
        apiKey: normalizeString(input.apiKey),
    };
}

export async function loadDeepgramSettings(): Promise<DeepgramSettings> {
    try {
        if (typeof chrome === 'undefined' || !chrome.storage?.local) {
            return DEFAULT_DEEPGRAM_SETTINGS;
        }
        const result = await chrome.storage.local.get([
            DEEPGRAM_SETTINGS_STORAGE_KEY,
            ...LEGACY_DEEPGRAM_API_KEY_STORAGE_KEYS,
            'deepgram',
        ]);

        const settings = normalizeDeepgramSettings(
            result[DEEPGRAM_SETTINGS_STORAGE_KEY]
        );

        if (settings.apiKey) {
            return settings;
        }

        return {
            ...settings,
            apiKey: getLegacyDeepgramApiKey(result),
        };
    } catch {
        return DEFAULT_DEEPGRAM_SETTINGS;
    }

}

export async function saveDeepgramSettings(
    settings: DeepgramSettings
): Promise<void> {
    await chrome.storage.local.set({
        [DEEPGRAM_SETTINGS_STORAGE_KEY]: normalizeDeepgramSettings(settings),
    });
}

function getLegacyDeepgramApiKey(input: Record<string, unknown>): string {
    for (const key of LEGACY_DEEPGRAM_API_KEY_STORAGE_KEYS) {
        const value = input[key];

        if (typeof value === 'string' && value.trim()) {
            return value.trim();
        }
    }

    const deepgram = input.deepgram;

    if (isRecord(deepgram)) {
        return normalizeString(deepgram.apiKey);
    }

    return '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function normalizeString(value: unknown): string {
    return typeof value === 'string' ? value.trim() : '';
}