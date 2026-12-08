import { useCallback, useEffect, useRef, useState } from 'react';
import { streamSpeechAudio } from '../services/chatApi';
import type { SpeechSpeed, VoiceProfile } from '../types/chat';

export type SpeechStatus = 'idle' | 'loading' | 'playing' | 'paused';

const PCM_SAMPLE_RATE = 24000;

interface PlaybackSession {
  messageId: string;
  chunks: string[];
  chunkIndex: number;
  langCode: string;
  languageName: string;
  mode: 'neural' | 'browser';
  voiceProfile: VoiceProfile;
}

function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\|?[\s:-]+\|[\s|:-]*$/gm, '')
    .replace(/\|/g, ', ')
    .replace(/[*_~]{1,3}/g, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^-{3,}$/gm, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function splitIntoSpeechChunks(
  text: string,
  firstMaxLength = 180,
  restMaxLength = 380
): string[] {
  if (!text) return [];
  const rawSentences = text.split(/(?<=[.!?।۔؟。！？])\s+|\n+/);
  const chunks: string[] = [];

  let buffer = '';
  for (const sentence of rawSentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;

    const currentLimit = chunks.length === 0 ? firstMaxLength : restMaxLength;

    if (trimmed.length > currentLimit) {
      if (buffer.trim()) {
        chunks.push(buffer.trim());
        buffer = '';
      }
      const words = trimmed.split(/\s+/);
      let part = '';
      for (const word of words) {
        const limit = chunks.length === 0 ? firstMaxLength : restMaxLength;
        if ((part + ' ' + word).trim().length > limit) {
          if (part) chunks.push(part.trim());
          part = word;
        } else {
          part = part ? `${part} ${word}` : word;
        }
      }
      if (part.trim()) chunks.push(part.trim());
      continue;
    }

    if (!buffer) {
      buffer = trimmed;
    } else if ((buffer + ' ' + trimmed).length <= currentLimit) {
      buffer = `${buffer} ${trimmed}`;
    } else {
      chunks.push(buffer.trim());
      buffer = trimmed;
    }
  }

  if (buffer.trim()) {
    chunks.push(buffer.trim());
  }

  return chunks;
}

function findBestBrowserVoice(
  voices: SpeechSynthesisVoice[],
  langCode: string,
  preferJarvisBritish: boolean
): { voice: SpeechSynthesisVoice | null; exactMatch: boolean } {
  if (!voices.length) return { voice: null, exactMatch: false };

  if (preferJarvisBritish) {
    const gbVoices = voices.filter(
      (v) =>
        v.lang.toLowerCase().startsWith('en-gb') ||
        v.lang.toLowerCase().startsWith('en_gb')
    );
    const britishMaleOrder = [
      'google uk english male',
      'daniel',
      'arthur',
      'ryan',
      'oliver',
      'george',
    ];
    const rankedGb = [...gbVoices].sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();
      const aMaleIdx = britishMaleOrder.findIndex((m) => aName.includes(m));
      const bMaleIdx = britishMaleOrder.findIndex((m) => bName.includes(m));
      const aScore =
        (aMaleIdx !== -1 ? 20 - aMaleIdx : 0) + (aName.includes('male') ? 5 : 0);
      const bScore =
        (bMaleIdx !== -1 ? 20 - bMaleIdx : 0) + (bName.includes('male') ? 5 : 0);
      return bScore - aScore;
    });
    if (rankedGb.length > 0) {
      return { voice: rankedGb[0], exactMatch: true };
    }
  }

  const normalized = langCode.trim().toLowerCase();
  const baseLang = normalized.split('-')[0];

  const exactMatches = voices.filter((v) => v.lang.toLowerCase() === normalized);
  const baseMatches = voices.filter(
    (v) => v.lang.toLowerCase().split('-')[0] === baseLang
  );
  const candidates = exactMatches.length > 0 ? exactMatches : baseMatches;

  if (candidates.length === 0) {
    return { voice: null, exactMatch: false };
  }

  const ranked = [...candidates].sort((a, b) => {
    const score = (v: SpeechSynthesisVoice) => {
      const name = v.name.toLowerCase();
      let s = 0;
      if (v.lang.toLowerCase() === normalized) s += 10;
      if (name.includes('natural') || name.includes('neural')) s += 5;
      if (name.includes('google') || name.includes('microsoft')) s += 3;
      if (!v.localService) s += 1;
      return s;
    };
    return score(b) - score(a);
  });

  return { voice: ranked[0], exactMatch: true };
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function pcmBase64ToFloat32(base64: string): Float32Array {
  const raw = base64ToBytes(base64);
  let offset = 0;
  // Strip RIFF/WAV 44-byte header if present
  if (
    raw.length > 44 &&
    raw[0] === 0x52 &&
    raw[1] === 0x49 &&
    raw[2] === 0x46 &&
    raw[3] === 0x46
  ) {
    offset = 44;
  }
  const usableBytes = raw.length - offset - ((raw.length - offset) % 2);
  const sampleCount = usableBytes / 2;
  const view = new DataView(raw.buffer, raw.byteOffset + offset, usableBytes);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export function useSpeechSynthesis(initialRate: SpeechSpeed, voiceProfile: VoiceProfile) {
  const browserTtsSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [rate, setRateState] = useState<SpeechSpeed>(initialRate);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [progress, setProgress] = useState(0);
  const [activeVoiceName, setActiveVoiceName] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const sessionRef = useRef<PlaybackSession | null>(null);
  const sessionTokenRef = useRef(0);
  const rateRef = useRef<SpeechSpeed>(initialRate);
  const voiceProfileRef = useRef<VoiceProfile>(voiceProfile);

  // Web Audio progressive PCM playback state
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef(0);
  const segmentChunksRef = useRef<Float32Array[]>([]);
  const segmentTotalSamplesRef = useRef(0);
  const segmentStreamDoneRef = useRef(false);
  const segmentDoneCallbackRef = useRef<(() => void) | null>(null);

  // Sample-accurate playback clock (survives pause/resume & live speed changes)
  const anchorCtxTimeRef = useRef(0);
  const anchorSampleRef = useRef(0);
  const anchorRateRef = useRef<number>(initialRate);
  const progressTimerRef = useRef<number | null>(null);

  const abortControllersRef = useRef<Set<AbortController>>(new Set());
  const pcmCacheRef = useRef<Map<string, Float32Array[]>>(new Map());
  const pendingPrefetchRef = useRef<Map<string, Promise<Float32Array[]>>>(new Map());

  const getOrCreateAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const clearProgressTimer = useCallback(() => {
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  }, []);

  const getCurrentSampleOffset = useCallback((): number => {
    const ctx = audioCtxRef.current;
    if (!ctx) return anchorSampleRef.current;
    const elapsed = Math.max(0, ctx.currentTime - anchorCtxTimeRef.current);
    return Math.min(
      segmentTotalSamplesRef.current,
      Math.floor(anchorSampleRef.current + elapsed * PCM_SAMPLE_RATE * anchorRateRef.current)
    );
  }, []);

  const stopActiveSourcesOnly = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      src.onended = null;
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    }
    activeSourcesRef.current.clear();
  }, []);

  const stopAudioEngine = useCallback(() => {
    for (const controller of abortControllersRef.current) {
      controller.abort();
    }
    abortControllersRef.current.clear();
    pendingPrefetchRef.current.clear();

    clearProgressTimer();
    stopActiveSourcesOnly();
    segmentChunksRef.current = [];
    segmentTotalSamplesRef.current = 0;
    segmentStreamDoneRef.current = false;
    segmentDoneCallbackRef.current = null;
    nextStartTimeRef.current = 0;
    anchorSampleRef.current = 0;
    anchorCtxTimeRef.current = 0;
  }, [clearProgressTimer, stopActiveSourcesOnly]);

  const scheduleSamplesFromOffset = useCallback(
    (startSample: number, playbackRate: number, token: number) => {
      const ctx = audioCtxRef.current;
      if (!ctx || sessionTokenRef.current !== token) return;

      const baseTime = Math.max(ctx.currentTime + 0.015, nextStartTimeRef.current);
      nextStartTimeRef.current = baseTime;
      anchorCtxTimeRef.current = baseTime;
      anchorSampleRef.current = startSample;
      anchorRateRef.current = playbackRate;

      let cursor = 0;
      for (const chunk of segmentChunksRef.current) {
        const chunkEnd = cursor + chunk.length;
        if (chunkEnd <= startSample) {
          cursor = chunkEnd;
          continue;
        }
        const sliceStart = Math.max(0, startSample - cursor);
        const slice = sliceStart > 0 ? chunk.subarray(sliceStart) : chunk;
        cursor = chunkEnd;

        if (slice.length === 0) continue;

        const audioBuffer = ctx.createBuffer(1, slice.length, PCM_SAMPLE_RATE);
        audioBuffer.copyToChannel(new Float32Array(slice), 0);

        const src = ctx.createBufferSource();
        src.buffer = audioBuffer;
        src.playbackRate.value = playbackRate;
        src.connect(ctx.destination);

        const startAt = Math.max(ctx.currentTime + 0.015, nextStartTimeRef.current);
        src.start(startAt);
        nextStartTimeRef.current = startAt + audioBuffer.duration / playbackRate;

        activeSourcesRef.current.add(src);
        src.onended = () => {
          activeSourcesRef.current.delete(src);
          if (sessionTokenRef.current !== token) return;
          if (activeSourcesRef.current.size === 0 && segmentStreamDoneRef.current) {
            segmentDoneCallbackRef.current?.();
          }
        };
      }
    },
    []
  );

  const enqueueSinglePcmChunk = useCallback(
    (samples: Float32Array, token: number) => {
      const ctx = getOrCreateAudioContext();
      if (!ctx || sessionTokenRef.current !== token || samples.length === 0) return;

      segmentChunksRef.current.push(samples);
      segmentTotalSamplesRef.current += samples.length;

      const audioBuffer = ctx.createBuffer(1, samples.length, PCM_SAMPLE_RATE);
      audioBuffer.copyToChannel(new Float32Array(samples), 0);

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      const playbackRate = rateRef.current;
      src.playbackRate.value = playbackRate;
      src.connect(ctx.destination);

      const firstChunkInSegment =
        activeSourcesRef.current.size === 0 && nextStartTimeRef.current <= ctx.currentTime;
      const startAt = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);

      if (firstChunkInSegment) {
        anchorCtxTimeRef.current = startAt;
        anchorSampleRef.current = segmentTotalSamplesRef.current - samples.length;
        anchorRateRef.current = playbackRate;
      }

      src.start(startAt);
      nextStartTimeRef.current = startAt + audioBuffer.duration / playbackRate;

      activeSourcesRef.current.add(src);
      src.onended = () => {
        activeSourcesRef.current.delete(src);
        if (sessionTokenRef.current !== token) return;
        if (activeSourcesRef.current.size === 0 && segmentStreamDoneRef.current) {
          segmentDoneCallbackRef.current?.();
        }
      };
    },
    [getOrCreateAudioContext]
  );

  useEffect(() => {
    voiceProfileRef.current = voiceProfile;
  }, [voiceProfile]);

  useEffect(() => {
    if (!browserTtsSupported) return;
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        setVoices(available);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [browserTtsSupported]);

  const stop = useCallback(() => {
    sessionTokenRef.current += 1;
    sessionRef.current = null;
    stopAudioEngine();
    if (browserTtsSupported) {
      window.speechSynthesis.cancel();
    }
    setStatus('idle');
    setActiveMessageId(null);
    setProgress(0);
    setActiveVoiceName(null);
    setVoiceNotice(null);
  }, [browserTtsSupported, stopAudioEngine]);

  useEffect(() => {
    const cache = pcmCacheRef.current;
    return () => {
      stopAudioEngine();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      cache.clear();
    };
  }, [stopAudioEngine]);

  const prefetchNeuralSegment = useCallback(
    (text: string, profile: VoiceProfile, langCode: string): Promise<Float32Array[]> => {
      const cacheKey = `${profile}:${text}`;
      const cached = pcmCacheRef.current.get(cacheKey);
      if (cached) return Promise.resolve(cached);

      const inFlight = pendingPrefetchRef.current.get(cacheKey);
      if (inFlight) return inFlight;

      const controller = new AbortController();
      abortControllersRef.current.add(controller);

      const chunks: Float32Array[] = [];
      const promise = streamSpeechAudio(
        {
          text,
          voiceProfile: profile,
          languageCode: langCode,
          signal: controller.signal,
        },
        {
          onPcmChunk: (pcmBase64) => {
            chunks.push(pcmBase64ToFloat32(pcmBase64));
          },
          onFallbackWav: async (wav) => {
            const ctx = getOrCreateAudioContext();
            if (!ctx) return;
            const bytes = base64ToBytes(wav.audioBase64);
            const bufferCopy = new Uint8Array(bytes).buffer;
            const decoded = await ctx.decodeAudioData(bufferCopy);
            chunks.push(new Float32Array(decoded.getChannelData(0)));
          },
        }
      )
        .then(() => {
          if (chunks.length > 0) {
            pcmCacheRef.current.set(cacheKey, chunks);
          }
          return chunks;
        })
        .finally(() => {
          abortControllersRef.current.delete(controller);
          pendingPrefetchRef.current.delete(cacheKey);
        });

      pendingPrefetchRef.current.set(cacheKey, promise);
      return promise;
    },
    [getOrCreateAudioContext]
  );

  const speakBrowserChunkAt = useCallback(
    (index: number, token: number, preferJarvisBritish = false) => {
      if (!browserTtsSupported) return;
      const session = sessionRef.current;
      if (!session || sessionTokenRef.current !== token) return;

      if (index >= session.chunks.length) {
        setStatus('idle');
        setProgress(100);
        sessionRef.current = { ...session, chunkIndex: 0 };
        return;
      }

      session.chunkIndex = index;
      setProgress(Math.round(((index + 1) / session.chunks.length) * 100));

      const utterance = new SpeechSynthesisUtterance(session.chunks[index]);
      utterance.lang = preferJarvisBritish ? 'en-GB' : session.langCode;
      utterance.rate = rateRef.current;
      utterance.pitch = preferJarvisBritish ? 0.92 : 1;

      const availableVoices =
        voices.length > 0 ? voices : window.speechSynthesis.getVoices();
      const { voice, exactMatch } = findBestBrowserVoice(
        availableVoices,
        utterance.lang,
        preferJarvisBritish
      );

      if (voice) {
        utterance.voice = voice;
        setActiveVoiceName(
          preferJarvisBritish
            ? `J.A.R.V.I.S. Instant (${voice.name})`
            : voice.name
        );
        if (!preferJarvisBritish) {
          setVoiceNotice(null);
        }
      } else {
        setActiveVoiceName(
          preferJarvisBritish ? 'J.A.R.V.I.S. Instant (System)' : 'System fallback'
        );
        if (availableVoices.length > 0 && !exactMatch && !preferJarvisBritish) {
          setVoiceNotice(
            `No native ${session.languageName} (${session.langCode}) voice was found on this browser/OS. Using system fallback voice.`
          );
        }
      }

      utterance.onend = () => {
        if (sessionTokenRef.current !== token) return;
        speakBrowserChunkAt(index + 1, token, preferJarvisBritish);
      };

      utterance.onerror = (event) => {
        if (sessionTokenRef.current !== token) return;
        if (event.error === 'interrupted' || event.error === 'canceled') return;
        setStatus('idle');
        setVoiceNotice(
          `Speech playback encountered an error (${event.error || 'unavailable voice'}).`
        );
      };

      window.speechSynthesis.speak(utterance);
    },
    [browserTtsSupported, voices]
  );

  const playNeuralSegmentAt = useCallback(
    async (index: number, token: number, fullCleanedText: string) => {
      const session = sessionRef.current;
      if (!session || sessionTokenRef.current !== token) return;

      if (index >= session.chunks.length) {
        clearProgressTimer();
        setStatus('idle');
        setProgress(100);
        sessionRef.current = { ...session, chunkIndex: 0 };
        return;
      }

      session.chunkIndex = index;
      const chunkText = session.chunks[index];
      const cacheKey = `${session.voiceProfile}:${chunkText}`;

      stopActiveSourcesOnly();
      clearProgressTimer();
      segmentChunksRef.current = [];
      segmentTotalSamplesRef.current = 0;
      segmentStreamDoneRef.current = false;
      nextStartTimeRef.current = 0;
      anchorSampleRef.current = 0;

      const advanceToNext = () => {
        if (sessionTokenRef.current !== token) return;
        playNeuralSegmentAt(index + 1, token, fullCleanedText);
      };
      segmentDoneCallbackRef.current = advanceToNext;

      // Prefetch the next segment in the background for gapless transition
      if (index + 1 < session.chunks.length) {
        prefetchNeuralSegment(
          session.chunks[index + 1],
          session.voiceProfile,
          session.langCode
        ).catch(() => {});
      }

      progressTimerRef.current = window.setInterval(() => {
        if (sessionTokenRef.current !== token) return;
        const total = segmentTotalSamplesRef.current;
        if (total <= 0) return;
        const samplePos = getCurrentSampleOffset();
        const segFrac = Math.min(1, samplePos / total);
        const overall = ((index + segFrac) / session.chunks.length) * 100;
        setProgress(Math.min(99, Math.round(overall)));
      }, 120);

      const cachedChunks = pcmCacheRef.current.get(cacheKey);
      if (cachedChunks && cachedChunks.length > 0) {
        const ctx = getOrCreateAudioContext();
        if (!ctx) return;
        segmentChunksRef.current = [...cachedChunks];
        segmentTotalSamplesRef.current = cachedChunks.reduce((sum, c) => sum + c.length, 0);
        segmentStreamDoneRef.current = true;
        setActiveVoiceName('J.A.R.V.I.S. Neural (UK)');
        setStatus('playing');
        setVoiceNotice(null);
        scheduleSamplesFromOffset(0, rateRef.current, token);
        return;
      }

      const controller = new AbortController();
      abortControllersRef.current.add(controller);

      setStatus('loading');
      setActiveVoiceName('Streaming J.A.R.V.I.S. voice...');
      setVoiceNotice(null);

      let startedPlaying = false;
      const streamedChunks: Float32Array[] = [];

      try {
        await streamSpeechAudio(
          {
            text: chunkText,
            voiceProfile: session.voiceProfile,
            languageCode: session.langCode,
            signal: controller.signal,
          },
          {
            onPcmChunk: (pcmBase64, voiceLabel) => {
              if (sessionTokenRef.current !== token) return;
              const samples = pcmBase64ToFloat32(pcmBase64);
              if (samples.length === 0) return;
              streamedChunks.push(samples);
              enqueueSinglePcmChunk(samples, token);
              if (!startedPlaying) {
                startedPlaying = true;
                setActiveVoiceName(voiceLabel || 'J.A.R.V.I.S. Neural (UK)');
                setStatus('playing');
              }
            },
            onFallbackWav: async (wav) => {
              if (sessionTokenRef.current !== token) return;
              const ctx = getOrCreateAudioContext();
              if (!ctx) return;
              const bytes = base64ToBytes(wav.audioBase64);
              const bufferCopy = new Uint8Array(bytes).buffer;
              const decoded = await ctx.decodeAudioData(bufferCopy);
              const samples = new Float32Array(decoded.getChannelData(0));
              streamedChunks.push(samples);
              enqueueSinglePcmChunk(samples, token);
              if (!startedPlaying) {
                startedPlaying = true;
                setActiveVoiceName(wav.voiceLabel || 'J.A.R.V.I.S. Neural (UK)');
                setStatus('playing');
              }
            },
          }
        );

        if (sessionTokenRef.current !== token) return;

        if (streamedChunks.length > 0) {
          pcmCacheRef.current.set(cacheKey, streamedChunks);
        }
        segmentStreamDoneRef.current = true;
        if (activeSourcesRef.current.size === 0) {
          advanceToNext();
        }
      } catch (err) {
        if (sessionTokenRef.current !== token) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;

        stopAudioEngine();
        if (browserTtsSupported) {
          const browserChunks = splitIntoSpeechChunks(fullCleanedText, 180, 180);
          sessionRef.current = {
            ...session,
            mode: 'browser',
            chunks: browserChunks,
            chunkIndex: 0,
          };
          setStatus('playing');
          setVoiceNotice(
            'Neural J.A.R.V.I.S. stream is currently unavailable; using local British voice fallback.'
          );
          window.setTimeout(() => {
            if (sessionTokenRef.current === token) {
              speakBrowserChunkAt(0, token, true);
            }
          }, 30);
        } else {
          setStatus('idle');
          setVoiceNotice(
            err instanceof Error
              ? err.message
              : 'Unable to synthesize J.A.R.V.I.S. audio.'
          );
        }
      } finally {
        abortControllersRef.current.delete(controller);
      }
    },
    [
      browserTtsSupported,
      clearProgressTimer,
      enqueueSinglePcmChunk,
      getCurrentSampleOffset,
      getOrCreateAudioContext,
      prefetchNeuralSegment,
      scheduleSamplesFromOffset,
      speakBrowserChunkAt,
      stopActiveSourcesOnly,
      stopAudioEngine,
    ]
  );

  const play = useCallback(
    (
      messageId: string,
      markdownText: string,
      langCode = 'en-US',
      languageName = 'English',
      overrideProfile?: VoiceProfile
    ) => {
      const cleaned = stripMarkdownForSpeech(markdownText);
      if (!cleaned) return;

      const profile = overrideProfile ?? voiceProfileRef.current;
      sessionTokenRef.current += 1;
      const token = sessionTokenRef.current;

      stopAudioEngine();
      if (browserTtsSupported) {
        window.speechSynthesis.cancel();
      }

      setActiveMessageId(messageId);
      setProgress(0);
      setVoiceNotice(null);

      if (profile === 'jarvis') {
        // Unlock AudioContext synchronously during user gesture
        getOrCreateAudioContext();
        const neuralChunks = splitIntoSpeechChunks(cleaned, 180, 420);
        if (neuralChunks.length === 0) return;

        sessionRef.current = {
          messageId,
          chunks: neuralChunks,
          chunkIndex: 0,
          langCode,
          languageName,
          mode: 'neural',
          voiceProfile: 'jarvis',
        };
        playNeuralSegmentAt(0, token, cleaned);
        return;
      }

      if (!browserTtsSupported) {
        setVoiceNotice('Read Aloud is not supported in this browser.');
        return;
      }

      const preferJarvisBritish = profile === 'jarvis-instant';
      const chunks = splitIntoSpeechChunks(cleaned, 180, 180);
      if (chunks.length === 0) return;

      sessionRef.current = {
        messageId,
        chunks,
        chunkIndex: 0,
        langCode,
        languageName,
        mode: 'browser',
        voiceProfile: profile,
      };

      setStatus('playing');
      window.setTimeout(() => {
        if (sessionTokenRef.current === token) {
          speakBrowserChunkAt(0, token, preferJarvisBritish);
        }
      }, 20);
    },
    [
      browserTtsSupported,
      getOrCreateAudioContext,
      playNeuralSegmentAt,
      speakBrowserChunkAt,
      stopAudioEngine,
    ]
  );

  const pause = useCallback(() => {
    const session = sessionRef.current;
    if (!session || status !== 'playing') return;

    if (session.mode === 'neural' && audioCtxRef.current) {
      anchorSampleRef.current = getCurrentSampleOffset();
      audioCtxRef.current.suspend().catch(() => {});
      setStatus('paused');
      return;
    }

    if (browserTtsSupported) {
      window.speechSynthesis.pause();
      setStatus('paused');
    }
  }, [browserTtsSupported, getCurrentSampleOffset, status]);

  const resume = useCallback(() => {
    const session = sessionRef.current;
    if (!session || status !== 'paused') return;

    if (session.mode === 'neural' && audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      anchorCtxTimeRef.current = ctx.currentTime;
      ctx.resume().catch(() => {});
      setStatus('playing');
      return;
    }

    if (browserTtsSupported) {
      window.speechSynthesis.resume();
      setStatus('playing');
    }
  }, [browserTtsSupported, status]);

  const replay = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;

    sessionTokenRef.current += 1;
    const token = sessionTokenRef.current;
    stopAudioEngine();
    if (browserTtsSupported) {
      window.speechSynthesis.cancel();
    }

    session.chunkIndex = 0;
    setProgress(0);

    if (session.mode === 'neural') {
      getOrCreateAudioContext();
      playNeuralSegmentAt(0, token, session.chunks.join(' '));
      return;
    }

    if (!browserTtsSupported) return;
    setStatus('playing');
    window.setTimeout(() => {
      if (sessionTokenRef.current === token) {
        speakBrowserChunkAt(0, token, session.voiceProfile === 'jarvis-instant');
      }
    }, 20);
  }, [
    browserTtsSupported,
    getOrCreateAudioContext,
    playNeuralSegmentAt,
    speakBrowserChunkAt,
    stopAudioEngine,
  ]);

  const changeSpeed = useCallback(
    (nextSpeed: SpeechSpeed) => {
      rateRef.current = nextSpeed;
      setRateState(nextSpeed);

      const session = sessionRef.current;
      if (session?.mode === 'neural' && audioCtxRef.current && segmentChunksRef.current.length > 0) {
        const currentSample = getCurrentSampleOffset();
        stopActiveSourcesOnly();
        nextStartTimeRef.current = 0;
        scheduleSamplesFromOffset(currentSample, nextSpeed, sessionTokenRef.current);
        return;
      }

      if (browserTtsSupported && session && status === 'playing') {
        const resumeIndex = session.chunkIndex;
        sessionTokenRef.current += 1;
        const token = sessionTokenRef.current;
        window.speechSynthesis.cancel();
        window.setTimeout(() => {
          if (sessionTokenRef.current === token) {
            speakBrowserChunkAt(
              resumeIndex,
              token,
              session.voiceProfile === 'jarvis-instant'
            );
          }
        }, 20);
      }
    },
    [
      browserTtsSupported,
      getCurrentSampleOffset,
      scheduleSamplesFromOffset,
      speakBrowserChunkAt,
      status,
      stopActiveSourcesOnly,
    ]
  );

  // Sync initialRate prop changes cleanly
  useEffect(() => {
    if (rateRef.current !== initialRate) {
      rateRef.current = initialRate;
      setRateState(initialRate);
    }
  }, [initialRate]);

  return {
    isSupported: true,
    status,
    activeMessageId,
    rate,
    progress,
    activeVoiceName,
    voiceNotice,
    play,
    pause,
    resume,
    stop,
    replay,
    changeSpeed,
  };
}
