export const DEEPGRAM_ERROR_MESSAGES = {
    apiKeyMissing: 'Deepgram API key is missing.',
    pcmPipelineNotReady: 'PCM audio pipeline is not ready.',
    clientErrorStatus: 'Deepgram error',
    cannotCreateWebSocket: 'Cannot create Deepgram WebSocket connection.',
    webSocketConnectionFailed: 'Deepgram WebSocket connection failed. Check the API key, network, and browser WebSocket protocol support.',
    webSocketGenericError: 'Deepgram error',
    webSocketNotOpenAudioIgnored: 'Deepgram WebSocket is not open. Audio chunk ignored.',
    webSocketClosedBeforeOpening: (code: number): string =>
        `Deepgram WebSocket closed before opening. Code: ${code}`,
} as const;
