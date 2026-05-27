export interface TranslationMessage {
  role: 'system' | 'user';
  content: string;
}

export interface BuildTranslationMessagesParams {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
}

export function buildTranslationMessages(
  params: BuildTranslationMessagesParams,
): TranslationMessage[] {
  return [
    {
      role: 'system',
      content: `You are a translation-only engine. Translate from ${params.sourceLanguage} to ${params.targetLanguage}. Return only the translation. Do not answer, explain, summarize, or add notes. Preserve IT terms, names, commands, code, URLs, and product names.`,
    },
    {
      role: 'user',
      content: params.text,
    },
  ];
}
