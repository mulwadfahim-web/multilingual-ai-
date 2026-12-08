import type { ResponseStyle, VoiceProfile } from '../types/chat';

export interface ApiChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface ApiChatMeta {
  detectedUserLanguage?: string;
  responseLanguageName: string;
  responseLanguageCode: string;
  isRtl: boolean;
}

export interface ApiChatResponse extends ApiChatMeta {
  reply: string;
  detectedUserLanguage: string;
}

export interface ApiTtsResponse {
  audioBase64: string;
  mimeType: string;
  voiceLabel: string;
}

const CLIENT_TIMEOUT_MS = 32000;

async function readSseStream(
  body: ReadableStream<Uint8Array>,
  onEvent: (parsed: Record<string, unknown>) => void
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const processFrame = (frame: string) => {
    const lines = frame.split(/\r?\n/);
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;
    const raw = dataLines.join('\n').trim();
    if (!raw) return;

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    onEvent(parsed);
  };

  while (true) {
    const { value, done } = await reader.read();
    if (value) {
      buffer += decoder.decode(value, { stream: !done });
    } else if (done) {
      buffer += decoder.decode();
    }

    let boundaryMatch: RegExpExecArray | null;
    const frameRegex = /\r?\n\r?\n/;
    while ((boundaryMatch = frameRegex.exec(buffer)) !== null) {
      const frame = buffer.slice(0, boundaryMatch.index);
      buffer = buffer.slice(boundaryMatch.index + boundaryMatch[0].length);
      if (frame.trim()) {
        processFrame(frame);
      }
    }

    if (done) {
      if (buffer.trim()) {
        processFrame(buffer);
      }
      break;
    }
  }
}

export async function streamChatCompletion(
  params: {
    messages: ApiChatMessageInput[];
    targetLanguage: string;
    responseStyle: ResponseStyle;
    signal?: AbortSignal;
  },
  handlers: {
    onMeta?: (meta: ApiChatMeta) => void;
    onDelta: (deltaText: string) => void;
  }
): Promise<void> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  const forwardAbort = () => controller.abort();
  params.signal?.addEventListener('abort', forwardAbort, { once: true });

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        messages: params.messages,
        targetLanguage: params.targetLanguage,
        responseStyle: params.responseStyle,
        stream: true,
      }),
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';

    if (!response.ok || contentType.includes('application/json') || !response.body) {
      const data = (await response.json().catch(() => null)) as
        | (ApiChatResponse & { error?: string })
        | null;

      if (!response.ok) {
        const errorMessage =
          data?.error ||
          (response.status === 504
            ? 'The request timed out. Please try again.'
            : `Request failed (${response.status}). Please try again.`);
        throw new Error(errorMessage);
      }

      if (!data || typeof data.reply !== 'string') {
        throw new Error('Received an unexpected response format from the server.');
      }

      handlers.onMeta?.({
        detectedUserLanguage: data.detectedUserLanguage,
        responseLanguageName: data.responseLanguageName,
        responseLanguageCode: data.responseLanguageCode,
        isRtl: data.isRtl,
      });
      handlers.onDelta(data.reply);
      return;
    }

    let streamError: string | null = null;
    await readSseStream(response.body, (event) => {
      if (event.type === 'meta') {
        handlers.onMeta?.({
          responseLanguageName:
            typeof event.responseLanguageName === 'string'
              ? event.responseLanguageName
              : 'English',
          responseLanguageCode:
            typeof event.responseLanguageCode === 'string'
              ? event.responseLanguageCode
              : 'en-US',
          isRtl: Boolean(event.isRtl),
        });
      } else if (event.type === 'delta' && typeof event.text === 'string') {
        handlers.onDelta(event.text);
      } else if (event.type === 'error') {
        streamError =
          typeof event.error === 'string'
            ? event.error
            : 'Unable to complete your request.';
      }
    });

    if (streamError) {
      throw new Error(streamError);
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('The request timed out or was cancelled. Please retry.');
    }
    if (err instanceof TypeError) {
      throw new Error('Network error. Unable to reach the DOOM AI server.');
    }
    throw err instanceof Error ? err : new Error('Failed to communicate with DOOM AI.');
  } finally {
    window.clearTimeout(timeoutId);
    params.signal?.removeEventListener('abort', forwardAbort);
  }
}

export async function sendChatCompletion(params: {
  messages: ApiChatMessageInput[];
  targetLanguage: string;
  responseStyle: ResponseStyle;
}): Promise<ApiChatResponse> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as
      | (ApiChatResponse & { error?: string })
      | null;

    if (!response.ok) {
      const errorMessage =
        data?.error ||
        (response.status === 504
          ? 'The request timed out. Please try again.'
          : `Request failed (${response.status}). Please try again.`);
      throw new Error(errorMessage);
    }

    if (!data || typeof data.reply !== 'string') {
      throw new Error('Received an unexpected response format from the server.');
    }

    return data;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('The request timed out. Please check your connection and retry.');
    }
    if (err instanceof TypeError) {
      throw new Error('Network error. Unable to reach the DOOM AI server.');
    }
    throw err instanceof Error ? err : new Error('Failed to communicate with DOOM AI.');
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function streamSpeechAudio(
  params: {
    text: string;
    voiceProfile: VoiceProfile;
    languageCode: string;
    signal?: AbortSignal;
  },
  handlers: {
    onPcmChunk: (pcmBase64: string, voiceLabel: string) => void;
    onFallbackWav?: (wav: ApiTtsResponse) => void;
  }
): Promise<void> {
  const serverProfile = params.voiceProfile === 'standard' ? 'standard' : 'jarvis';
  const response = await fetch('/api/tts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      text: params.text,
      voiceProfile: serverProfile,
      languageCode: params.languageCode,
      stream: true,
    }),
    signal: params.signal,
  });

  const contentType = response.headers.get('content-type') || '';

  if (!response.ok || contentType.includes('application/json') || !response.body) {
    const data = (await response.json().catch(() => null)) as
      | (ApiTtsResponse & { error?: string })
      | null;

    if (!response.ok || !data?.audioBase64) {
      throw new Error(data?.error || `Speech synthesis failed (${response.status}).`);
    }
    handlers.onFallbackWav?.(data);
    return;
  }

  let streamError: string | null = null;
  await readSseStream(response.body, (event) => {
    if (event.type === 'audio' && typeof event.pcmBase64 === 'string') {
      const label =
        typeof event.voiceLabel === 'string'
          ? event.voiceLabel
          : 'J.A.R.V.I.S. Neural (UK)';
      handlers.onPcmChunk(event.pcmBase64, label);
    } else if (event.type === 'error') {
      streamError =
        typeof event.error === 'string' ? event.error : 'Speech synthesis failed.';
    }
  });

  if (streamError) {
    throw new Error(streamError);
  }
}

export async function synthesizeSpeechAudio(params: {
  text: string;
  voiceProfile: VoiceProfile;
  languageCode: string;
  signal?: AbortSignal;
}): Promise<ApiTtsResponse> {
  const serverProfile = params.voiceProfile === 'standard' ? 'standard' : 'jarvis';
  const response = await fetch('/api/tts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: params.text,
      voiceProfile: serverProfile,
      languageCode: params.languageCode,
    }),
    signal: params.signal,
  });

  const data = (await response.json().catch(() => null)) as
    | (ApiTtsResponse & { error?: string })
    | null;

  if (!response.ok || !data?.audioBase64) {
    throw new Error(data?.error || `Speech synthesis failed (${response.status}).`);
  }

  return data;
}
