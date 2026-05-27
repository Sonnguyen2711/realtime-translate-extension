export const TRANSLATE_ERROR_MESSAGE = {
  missingConfig: 'OpenAI-compatible translator requires',
  providerRequestFailed: 'Translation provider request failed with status',
} as const;

export function createMissingTranslatorConfigMessage(name: string): string {
  return `${TRANSLATE_ERROR_MESSAGE.missingConfig} ${name}.`;
}

export function createProviderRequestFailedMessage(status: number, body: string): string {
  return `${TRANSLATE_ERROR_MESSAGE.providerRequestFailed} ${status}: ${body}`;
}
