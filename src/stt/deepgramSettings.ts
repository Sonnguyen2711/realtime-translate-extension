import {
    DEEPGRAM_DEFAULT_MODEL,
    normalizeDeepgramSttModel,
    type DeepgramSttModel,
} from '../stt';

export const DEEPGRAM_SETTINGS_STORAGE_KEY = 'rmt.deepgram.settings';

export type DeepgramSettings = {
    model: DeepgramSttModel;
};

export const DEFAULT_DEEPGRAM_SETTINGS: DeepgramSettings = {
    model: DEEPGRAM_DEFAULT_MODEL,
};

export function normalizeDeepgramSettings(input: unknown): DeepgramSettings {
    if (typeof input !== 'object' || input === null) {
        return DEFAULT_DEEPGRAM_SETTINGS;
    }

    const record = input as Record<string, unknown>;

    return {
        model: normalizeDeepgramSttModel(record.model),
    };
}

export async function loadDeepgramSettings(): Promise<DeepgramSettings> {
    const result = await chrome.storage.local.get(DEEPGRAM_SETTINGS_STORAGE_KEY);

    return normalizeDeepgramSettings(result[DEEPGRAM_SETTINGS_STORAGE_KEY]);
}

export async function saveDeepgramSettings(
    settings: DeepgramSettings
): Promise<void> {
    await chrome.storage.local.set({
        [DEEPGRAM_SETTINGS_STORAGE_KEY]: normalizeDeepgramSettings(settings),
    });
}