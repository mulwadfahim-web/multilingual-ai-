import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export interface ServerChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type ResponseStyle = 'concise' | 'balanced' | 'detailed';

export interface PolyglotChatRequest {
  messages: ServerChatMessage[];
  targetLanguage?: string;
  responseStyle?: ResponseStyle;
}

export interface PolyglotChatSuccess {
  reply: string;
  detectedUserLanguage: string;
  responseLanguageName: string;
  responseLanguageCode: string;
  isRtl: boolean;
}

export interface HttpResult {
  status: number;
  body: Record<string, unknown>;
}

const MAX_MESSAGES = 40;
const MAX_MESSAGE_LENGTH = 16000;
const REQUEST_TIMEOUT_MS = 28000;

const RTL_LANGUAGE_PREFIXES = ['ar', 'ur', 'fa', 'he', 'ps', 'sd', 'ug', 'yi'];

function isRtlCode(code: string): boolean {
  const base = code.trim().toLowerCase().split('-')[0];
  return RTL_LANGUAGE_PREFIXES.includes(base);
}

function containsRtlCharacters(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0590-\u05FF]/.test(text);
}

function sanitizeLanguageSetting(value: unknown): string {
  if (typeof value !== 'string') return 'auto';
  const cleaned = value.trim().slice(0, 64);
  if (!cleaned) return 'auto';
  return cleaned.replace(/[\r\n\t<>`]/g, '');
}

function sanitizeResponseStyle(value: unknown): ResponseStyle {
  if (value === 'concise' || value === 'balanced' || value === 'detailed') {
    return value;
  }
  return 'balanced';
}

export function validateChatPayload(rawBody: unknown): {
  valid: true;
  data: Required<PolyglotChatRequest>;
} | {
  valid: false;
  error: string;
} {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }

  const body = rawBody as Record<string, unknown>;

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return { valid: false, error: 'At least one conversation message is required.' };
  }

  const recentMessages = body.messages.slice(-MAX_MESSAGES);
  const sanitizedMessages: ServerChatMessage[] = [];

  for (const item of recentMessages) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Each message must be an object with role and content.' };
    }
    const msg = item as Record<string, unknown>;
    if (msg.role !== 'user' && msg.role !== 'assistant') {
      return { valid: false, error: 'Message role must be "user" or "assistant".' };
    }
    if (typeof msg.content !== 'string') {
      return { valid: false, error: 'Message content must be a string.' };
    }
    const trimmed = msg.content.trim();
    if (!trimmed) {
      return { valid: false, error: 'Message content cannot be empty.' };
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      return {
        valid: false,
        error: `Message exceeds maximum allowed length of ${MAX_MESSAGE_LENGTH} characters.`,
      };
    }

    // Merge consecutive messages of identical role to preserve valid turn structure
    const prev = sanitizedMessages[sanitizedMessages.length - 1];
    if (prev && prev.role === msg.role) {
      prev.content = `${prev.content}\n\n${trimmed}`.slice(0, MAX_MESSAGE_LENGTH);
    } else {
      sanitizedMessages.push({ role: msg.role, content: trimmed });
    }
  }

  if (sanitizedMessages.length === 0 || sanitizedMessages[sanitizedMessages.length - 1].role !== 'user') {
    return { valid: false, error: 'The final message in the request must be from the user.' };
  }

  return {
    valid: true,
    data: {
      messages: sanitizedMessages,
      targetLanguage: sanitizeLanguageSetting(body.targetLanguage),
      responseStyle: sanitizeResponseStyle(body.responseStyle),
    },
  };
}

function buildSystemInstruction(targetLanguage: string, responseStyle: ResponseStyle): string {
  const styleInstruction =
    responseStyle === 'concise'
      ? 'Keep your answer concise, direct, and easy to scan while remaining accurate.'
      : responseStyle === 'detailed'
        ? 'Provide a thorough, well-structured explanation with helpful examples, steps, or context.'
        : 'Provide a clear, well-balanced response with appropriate depth and structure.';

  const languageDirective =
    targetLanguage === 'auto'
      ? [
          'LANGUAGE MODE: Automatic Detection.',
          "- Automatically detect the language of the user's latest message (including informal phrasing, spelling mistakes, transliterated text like Roman Urdu/Hinglish, or mixed-language messages).",
          '- Reply naturally in the same language the user used, UNLESS the user explicitly asks you to translate into or respond in a different language.',
          '- If the user writes in Urdu script or asks for Urdu, respond in proper Urdu script (Nastaliq-compatible Unicode) and set isRtl to true and responseLanguageCode to "ur-PK".',
          '- If the user writes in Arabic or asks for Arabic, respond in proper Arabic Unicode and set isRtl to true and responseLanguageCode to "ar-SA".',
        ].join('\n')
      : [
          `LANGUAGE MODE: Target Language Selected (${targetLanguage}).`,
          `- Understand the user's message regardless of which language, mixed language, or spelling mistakes they use.`,
          `- Unless the user explicitly requests translation into a third language, compose your reply primarily in ${targetLanguage} using its authentic Unicode script.`,
          '- Ensure responseLanguageName and responseLanguageCode match the actual language of your reply.',
        ].join('\n');

  return [
    'You are DOOM AI ("One AI. Every Language. Endless Possibilities."), an intelligent, accurate, and friendly multilingual AI assistant.',
    languageDirective,
    `RESPONSE STYLE: ${styleInstruction}`,
    'CAPABILITIES & FORMATTING:',
    '- Answer general knowledge, science, mathematics, coding, translation, summarization, language learning, and creative ideation questions accurately.',
    '- Understand informal messages, typos, and mixed-language inputs gracefully.',
    '- Format the "reply" field cleanly using GitHub-Flavored Markdown (headings, bullet/numbered lists, bold emphasis, Markdown tables, and fenced code blocks where helpful).',
    '- Use standard Unicode characters accurately for every script (Devanagari, Perso-Arabic/Urdu, Kannada, Tamil, Telugu, Malayalam, Bengali, Marathi, CJK, Cyrillic, Latin, etc.).',
    '- Return a valid JSON object matching the schema with: reply, detectedUserLanguage, responseLanguageName, responseLanguageCode (valid BCP-47 tag like en-US, hi-IN, ur-PK, kn-IN, ar-SA, es-ES, fr-FR, de-DE, ja-JP, ko-KR, zh-CN, bn-IN, ta-IN, te-IN, ml-IN, mr-IN, pt-BR, ru-RU, it-IT), and isRtl (boolean).',
  ].join('\n\n');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('unavailable') ||
    msg.includes('internal') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed')
  );
}

function mapGeminiError(err: unknown): HttpResult {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('timeout')) {
    return {
      status: 504,
      body: {
        error: 'The AI service took too long to respond. Please try again.',
        code: 'TIMEOUT',
      },
    };
  }

  if (lower.includes('permission_denied') || lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('403')) {
    return {
      status: 403,
      body: {
        error: 'The server Gemini API key is invalid or lacks permission. Please verify GEMINI_API_KEY in your environment settings.',
        code: 'API_KEY_INVALID',
      },
    };
  }

  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      body: {
        error: 'API rate limit reached. Please wait a moment and try again.',
        code: 'RATE_LIMITED',
      },
    };
  }

  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      body: {
        error: 'The configured Gemini model could not be reached. Please try again shortly.',
        code: 'MODEL_UNAVAILABLE',
      },
    };
  }

  return {
    status: 502,
    body: {
      error: 'Unable to complete your request with the AI service right now. Please retry.',
      code: 'UPSTREAM_ERROR',
    },
  };
}

let cachedChatAi: GoogleGenAI | null = null;
let cachedChatKey: string | null = null;

function getChatClient(apiKey: string): GoogleGenAI {
  if (!cachedChatAi || cachedChatKey !== apiKey) {
    cachedChatAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedChatKey = apiKey;
  }
  return cachedChatAi;
}

export async function handlePolyglotChat(rawBody: unknown): Promise<HttpResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      status: 500,
      body: {
        error: 'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets or your hosting environment variables.',
        code: 'MISSING_API_KEY',
      },
    };
  }

  const validation = validateChatPayload(rawBody);
  if (!validation.valid) {
    return {
      status: 400,
      body: { error: validation.error, code: 'INVALID_REQUEST' },
    };
  }

  const { messages, targetLanguage, responseStyle } = validation.data;
  const ai = getChatClient(apiKey);

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const systemInstruction = buildSystemInstruction(targetLanguage, responseStyle);
  const chatModel =
    responseStyle === 'detailed' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
  const thinkingLevel =
    responseStyle === 'detailed' ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL;

  let lastError: unknown;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const responsePromise = ai.models.generateContent({
        model: chatModel,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'The complete Markdown-formatted response to the user.',
              },
              detectedUserLanguage: {
                type: Type.STRING,
                description: 'Human-readable name of the language detected in the user message.',
              },
              responseLanguageName: {
                type: Type.STRING,
                description: 'Human-readable name of the language used in the reply.',
              },
              responseLanguageCode: {
                type: Type.STRING,
                description: 'BCP-47 locale tag matching the reply language (e.g., en-US, hi-IN, ur-PK, kn-IN, ar-SA, es-ES, fr-FR, ja-JP).',
              },
              isRtl: {
                type: Type.BOOLEAN,
                description: 'True if the reply is written in a right-to-left script such as Arabic, Urdu, Persian, or Hebrew.',
              },
            },
            required: [
              'reply',
              'detectedUserLanguage',
              'responseLanguageName',
              'responseLanguageCode',
              'isRtl',
            ],
          },
        },
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Request timeout exceeded')), REQUEST_TIMEOUT_MS);
      });

      const response = await Promise.race([responsePromise, timeoutPromise]);
      const rawText = (response.text ?? '').trim();

      if (!rawText) {
        throw new Error('Empty response from Gemini API');
      }

      let parsed: Partial<PolyglotChatSuccess>;
      try {
        parsed = JSON.parse(rawText) as Partial<PolyglotChatSuccess>;
      } catch {
        // Fallback if model returned plain text despite schema
        parsed = {
          reply: rawText,
          detectedUserLanguage: targetLanguage === 'auto' ? 'Detected' : targetLanguage,
          responseLanguageName: targetLanguage === 'auto' ? 'English' : targetLanguage,
          responseLanguageCode: 'en-US',
          isRtl: containsRtlCharacters(rawText),
        };
      }

      const reply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
      if (!reply) {
        throw new Error('Empty reply content from Gemini API');
      }

      const responseLanguageCode =
        typeof parsed.responseLanguageCode === 'string' && parsed.responseLanguageCode.trim()
          ? parsed.responseLanguageCode.trim()
          : 'en-US';

      const isRtl =
        typeof parsed.isRtl === 'boolean'
          ? parsed.isRtl || isRtlCode(responseLanguageCode)
          : isRtlCode(responseLanguageCode) || containsRtlCharacters(reply);

      const result: PolyglotChatSuccess = {
        reply,
        detectedUserLanguage:
          typeof parsed.detectedUserLanguage === 'string' && parsed.detectedUserLanguage.trim()
            ? parsed.detectedUserLanguage.trim()
            : 'Auto-detected',
        responseLanguageName:
          typeof parsed.responseLanguageName === 'string' && parsed.responseLanguageName.trim()
            ? parsed.responseLanguageName.trim()
            : 'English',
        responseLanguageCode,
        isRtl,
      };

      return {
        status: 200,
        body: result as unknown as Record<string, unknown>,
      };
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isRetryableError(err)) {
        await sleep(350 * Math.pow(2, attempt - 1));
        continue;
      }
      break;
    }
  }

  return mapGeminiError(lastError);
}

export function getHealthStatus(): HttpResult {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const configured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
  return {
    status: 200,
    body: {
      ok: true,
      service: 'DOOM AI',
      configured,
    },
  };
}

const MAX_TTS_TEXT_LENGTH = 2500;
let cachedTtsAi: GoogleGenAI | null = null;
let cachedTtsKey: string | null = null;

function getTtsClient(apiKey: string): GoogleGenAI {
  if (!cachedTtsAi || cachedTtsKey !== apiKey) {
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedTtsKey = apiKey;
  }
  return cachedTtsAi;
}

export async function handlePolyglotTts(rawBody: unknown): Promise<HttpResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      status: 500,
      body: {
        error: 'GEMINI_API_KEY is not configured on the server.',
        code: 'MISSING_API_KEY',
      },
    };
  }

  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      status: 400,
      body: { error: 'Request body must be a JSON object.', code: 'INVALID_REQUEST' },
    };
  }

  const body = rawBody as Record<string, unknown>;
  if (typeof body.text !== 'string' || !body.text.trim()) {
    return {
      status: 400,
      body: { error: 'Text for speech synthesis is required.', code: 'INVALID_REQUEST' },
    };
  }

  const text = body.text.trim().slice(0, MAX_TTS_TEXT_LENGTH);
  const voiceProfile = body.voiceProfile === 'standard' ? 'standard' : 'jarvis';
  const languageHint =
    typeof body.languageCode === 'string' && body.languageCode.trim()
      ? body.languageCode.trim().slice(0, 20)
      : 'en-GB';

  const ttsClient = getTtsClient(apiKey);

  const styleDescription =
    voiceProfile === 'jarvis'
      ? 'Polished, calm British gentleman AI assistant, poised Received Pronunciation accent, crisp diction'
      : `Clear, natural multilingual assistant speaking in ${languageHint}`;

  const prebuiltVoice = voiceProfile === 'jarvis' ? 'Charon' : 'Kore';

  try {
    const ttsPromise = ttsClient.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: {
                style: styleDescription,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: prebuiltVoice },
          },
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Request timeout exceeded')), REQUEST_TIMEOUT_MS);
    });

    const response = await Promise.race([ttsPromise, timeoutPromise]);
    const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    const base64Audio = inlineData?.data;

    if (!base64Audio) {
      return {
        status: 502,
        body: {
          error: 'No audio stream was returned by the speech synthesis model.',
          code: 'EMPTY_AUDIO',
        },
      };
    }

    return {
      status: 200,
      body: {
        audioBase64: base64Audio,
        mimeType: inlineData?.mimeType || 'audio/wav',
        voiceLabel:
          voiceProfile === 'jarvis' ? 'J.A.R.V.I.S. Neural (UK)' : 'DOOM Neural Voice',
      },
    };
  } catch (err) {
    return mapGeminiError(err);
  }
}

export type ChatStreamEvent =
  | {
      type: 'meta';
      responseLanguageName: string;
      responseLanguageCode: string;
      isRtl: boolean;
    }
  | { type: 'delta'; text: string }
  | { type: 'done' }
  | { type: 'error'; error: string; code?: string };

function buildStreamingSystemInstruction(
  targetLanguage: string,
  responseStyle: ResponseStyle
): string {
  const styleInstruction =
    responseStyle === 'concise'
      ? 'Keep your answer concise, direct, and easy to scan while remaining accurate.'
      : responseStyle === 'detailed'
        ? 'Provide a thorough, well-structured explanation with helpful examples, steps, or context.'
        : 'Provide a clear, well-balanced response with appropriate depth and structure.';

  const languageDirective =
    targetLanguage === 'auto'
      ? 'Detect the user language (including typos, Roman Urdu/Hinglish, or mixed languages) and reply naturally in that language unless asked to translate.'
      : `Understand the user message in any language and compose your reply primarily in ${targetLanguage} using its authentic Unicode script unless translating elsewhere.`;

  return [
    'You are DOOM AI ("One AI. Every Language. Endless Possibilities."), an intelligent multilingual AI assistant.',
    languageDirective,
    styleInstruction,
    'OUTPUT FORMAT (STRICT):',
    '1. First line MUST be exactly: [[META:<LanguageName>|<BCP47>|<rtl or ltr>]] (for example: [[META:English|en-US|ltr]] or [[META:Urdu|ur-PK|rtl]] or [[META:Kannada|kn-IN|ltr]]).',
    '2. Immediately on the next line, output your complete answer in clean GitHub-Flavored Markdown (headings, lists, tables, fenced code blocks). Do NOT wrap in JSON.',
  ].join('\n\n');
}

export async function streamPolyglotChat(
  rawBody: unknown,
  emit: (event: ChatStreamEvent) => void
): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    emit({
      type: 'error',
      error:
        'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets or your hosting environment variables.',
      code: 'MISSING_API_KEY',
    });
    return;
  }

  const validation = validateChatPayload(rawBody);
  if (!validation.valid) {
    emit({ type: 'error', error: validation.error, code: 'INVALID_REQUEST' });
    return;
  }

  const { messages, targetLanguage, responseStyle } = validation.data;
  const ai = getChatClient(apiKey);

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const chatModel =
    responseStyle === 'detailed' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
  const thinkingLevel =
    responseStyle === 'detailed' ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL;

  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let emittedAnything = false;
    const abortController = new AbortController();
    let timedOut = false;
    let firstChunkTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      timedOut = true;
      abortController.abort();
    }, 14000);
    const overallTimer = setTimeout(() => {
      timedOut = true;
      abortController.abort();
    }, 32000);

    try {
      const stream = await ai.models.generateContentStream({
        model: chatModel,
        contents,
        config: {
          systemInstruction: buildStreamingSystemInstruction(targetLanguage, responseStyle),
          thinkingConfig: { thinkingLevel },
          abortSignal: abortController.signal,
        },
      });

      let headerResolved = false;
      let buffer = '';

      for await (const chunk of stream) {
        if (firstChunkTimer) {
          clearTimeout(firstChunkTimer);
          firstChunkTimer = null;
        }
        const text = chunk.text ?? '';
        if (!text) continue;

        if (headerResolved) {
          emittedAnything = true;
          emit({ type: 'delta', text });
          continue;
        }

        buffer += text;
        const newlineIdx = buffer.indexOf('\n');
        const metaMatch = buffer.match(/^\[\[META:([^|\]]+)\|([^|\]]+)\|(rtl|ltr)\]\]\s*\n?/i);

        if (metaMatch) {
          headerResolved = true;
          const langName = metaMatch[1].trim() || 'English';
          const langCode = metaMatch[2].trim() || 'en-US';
          const rtlFlag = metaMatch[3].toLowerCase() === 'rtl' || isRtlCode(langCode);

          emittedAnything = true;
          emit({
            type: 'meta',
            responseLanguageName: langName,
            responseLanguageCode: langCode,
            isRtl: rtlFlag,
          });

          const rest = buffer.slice(metaMatch[0].length);
          if (rest) {
            emit({ type: 'delta', text: rest });
          }
          buffer = '';
        } else if (
          (newlineIdx !== -1 && !buffer.trimStart().startsWith('[[')) ||
          (buffer.length > 64 && !buffer.trimStart().startsWith('[['))
        ) {
          headerResolved = true;
          emittedAnything = true;
          emit({
            type: 'meta',
            responseLanguageName: targetLanguage === 'auto' ? 'Auto-detected' : targetLanguage,
            responseLanguageCode: 'en-US',
            isRtl: containsRtlCharacters(buffer),
          });
          emit({ type: 'delta', text: buffer });
          buffer = '';
        }
      }

      if (!headerResolved && buffer) {
        const cleaned = buffer.replace(/^\[\[META:[^\]]*\]\]\s*\n?/i, '');
        emittedAnything = true;
        emit({
          type: 'meta',
          responseLanguageName: targetLanguage === 'auto' ? 'Auto-detected' : targetLanguage,
          responseLanguageCode: 'en-US',
          isRtl: containsRtlCharacters(cleaned),
        });
        if (cleaned) {
          emit({ type: 'delta', text: cleaned });
        }
      }

      emit({ type: 'done' });
      return;
    } catch (err) {
      lastError = timedOut ? new Error('Request timeout exceeded') : err;
      if (!emittedAnything && attempt < maxAttempts && (timedOut || isRetryableError(err))) {
        await sleep(250 * attempt);
        continue;
      }
      break;
    } finally {
      if (firstChunkTimer) clearTimeout(firstChunkTimer);
      clearTimeout(overallTimer);
    }
  }

  const mapped = mapGeminiError(lastError);
  emit({
    type: 'error',
    error: String(mapped.body.error || 'Failed to generate response.'),
    code: String(mapped.body.code || 'UPSTREAM_ERROR'),
  });
}

export type TtsStreamEvent =
  | { type: 'audio'; pcmBase64: string; voiceLabel: string }
  | { type: 'done' }
  | { type: 'error'; error: string; code?: string };

export async function streamPolyglotTts(
  rawBody: unknown,
  emit: (event: TtsStreamEvent) => void
): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    emit({
      type: 'error',
      error: 'GEMINI_API_KEY is not configured on the server.',
      code: 'MISSING_API_KEY',
    });
    return;
  }

  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    emit({ type: 'error', error: 'Request body must be a JSON object.', code: 'INVALID_REQUEST' });
    return;
  }

  const body = rawBody as Record<string, unknown>;
  if (typeof body.text !== 'string' || !body.text.trim()) {
    emit({ type: 'error', error: 'Text for speech synthesis is required.', code: 'INVALID_REQUEST' });
    return;
  }

  const text = body.text.trim().slice(0, MAX_TTS_TEXT_LENGTH);
  const voiceProfile = body.voiceProfile === 'standard' ? 'standard' : 'jarvis';
  const languageHint =
    typeof body.languageCode === 'string' && body.languageCode.trim()
      ? body.languageCode.trim().slice(0, 20)
      : 'en-GB';

  const ttsClient = getTtsClient(apiKey);
  const styleDescription =
    voiceProfile === 'jarvis'
      ? 'Polished, calm British gentleman AI assistant, poised Received Pronunciation accent, crisp diction'
      : `Clear, natural multilingual assistant speaking in ${languageHint}`;
  const prebuiltVoice = voiceProfile === 'jarvis' ? 'Charon' : 'Kore';
  const voiceLabel =
    voiceProfile === 'jarvis' ? 'J.A.R.V.I.S. Neural (UK)' : 'DOOM Neural Voice';

  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let emittedAny = false;
    const abortController = new AbortController();
    let timedOut = false;
    let firstChunkTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      timedOut = true;
      abortController.abort();
    }, 12000);
    const overallTimer = setTimeout(() => {
      timedOut = true;
      abortController.abort();
    }, 28000);

    try {
      const responseStream = await ttsClient.models.generateContentStream({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: styleDescription,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: prebuiltVoice },
            },
          },
          abortSignal: abortController.signal,
        },
      });

      for await (const chunk of responseStream) {
        if (firstChunkTimer) {
          clearTimeout(firstChunkTimer);
          firstChunkTimer = null;
        }
        const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (data) {
          emittedAny = true;
          emit({ type: 'audio', pcmBase64: data, voiceLabel });
        }
      }

      if (!emittedAny) {
        emit({
          type: 'error',
          error: 'No audio chunks were returned by the speech synthesis model.',
          code: 'EMPTY_AUDIO',
        });
        return;
      }

      emit({ type: 'done' });
      return;
    } catch (err) {
      lastError = timedOut ? new Error('Request timeout exceeded') : err;
      if (!emittedAny && attempt < maxAttempts && (timedOut || isRetryableError(err))) {
        await sleep(250);
        continue;
      }
      break;
    } finally {
      if (firstChunkTimer) clearTimeout(firstChunkTimer);
      clearTimeout(overallTimer);
    }
  }

  const mapped = mapGeminiError(lastError);
  emit({
    type: 'error',
    error: String(mapped.body.error || 'Speech synthesis failed.'),
    code: String(mapped.body.code || 'TTS_ERROR'),
  });
}


