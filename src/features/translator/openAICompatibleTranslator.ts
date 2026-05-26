export type TranslateTextParams = {
  baseUrl: string;
  apiKey: string;
  model: string;
  sourceLanguage: string;
  targetLanguage: string;
  text: string;
  signal?: AbortSignal;
};

type ChatCompletionResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

export async function translateWithOpenAICompatible({
  baseUrl,
  apiKey,
  model,
  sourceLanguage,
  targetLanguage,
  text,
  signal,
}: TranslateTextParams): Promise<string> {
  const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

  const response = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        {
          role: 'system',
          content:
            `You are a translation engine. Translate from ${sourceLanguage} to ${targetLanguage}. ` +
            'Return only the translated text. Do not explain. Do not add quotes.',
        },
        {
          role: 'user',
          content: text,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(
      `Translator request failed: ${response.status} ${errorText}`
    );
  }

  const data = (await response.json()) as ChatCompletionResponse;
  const translatedText = data.choices?.[0]?.message?.content?.trim();

  if (!translatedText) {
    throw new Error('Translator returned empty text.');
  }

  return translatedText;
}