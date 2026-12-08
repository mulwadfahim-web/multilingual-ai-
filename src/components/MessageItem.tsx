import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Check,
  Copy,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { detectRtlText, type ChatMessage, type FeedbackState, type SpeechSpeed } from '../types/chat';
import type { SpeechStatus } from '../hooks/useSpeechSynthesis';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ReadAloudBar } from './ReadAloudBar';

interface MessageItemProps {
  message: ChatMessage;
  isLastAssistant: boolean;
  playBootSequence?: boolean;
  isGenerating: boolean;
  speechActive: boolean;
  speechStatus: SpeechStatus;
  speechRate: SpeechSpeed;
  speechProgress: number;
  activeVoiceName: string | null;
  voiceNotice: string | null;
  speechSupported: boolean;
  onSpeak: () => void;
  onPauseSpeech: () => void;
  onResumeSpeech: () => void;
  onStopSpeech: () => void;
  onReplaySpeech: () => void;
  onChangeSpeechSpeed: (speed: SpeechSpeed) => void;
  onRegenerate: () => void;
  onRetryFailed: () => void;
  onFeedback: (feedback: FeedbackState) => void;
}

function formatTimestamp(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

function JarvisBootOverlay() {
  return (
    <>
      {/* Holographic vertical scanline sweep (compositor-only transform) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
      >
        <motion.div
          initial={{ y: '-100%', opacity: 0 }}
          animate={{ y: '100%', opacity: [0, 0.95, 0.9, 0] }}
          transition={{ duration: 0.68, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="h-full w-full border-b-2 border-cyan-400/90 bg-gradient-to-b from-transparent via-cyan-400/5 to-cyan-400/20"
        />
      </div>

      {/* Four tactical HUD corner lock-in brackets */}
      <motion.span
        aria-hidden="true"
        initial={{ opacity: 0, x: -6, y: -6 }}
        animate={{ opacity: [0, 1, 0.9, 0], x: 0, y: 0 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute top-0 left-0 h-3.5 w-3.5 rounded-tl-xl border-t-2 border-l-2 border-cyan-400"
      />
      <motion.span
        aria-hidden="true"
        initial={{ opacity: 0, x: 6, y: -6 }}
        animate={{ opacity: [0, 1, 0.9, 0], x: 0, y: 0 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute top-0 right-0 h-3.5 w-3.5 rounded-tr-xl border-t-2 border-r-2 border-cyan-400"
      />
      <motion.span
        aria-hidden="true"
        initial={{ opacity: 0, x: -6, y: 6 }}
        animate={{ opacity: [0, 1, 0.9, 0], x: 0, y: 0 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute bottom-0 left-0 h-3.5 w-3.5 rounded-bl-xl border-b-2 border-l-2 border-cyan-400"
      />
      <motion.span
        aria-hidden="true"
        initial={{ opacity: 0, x: 6, y: 6 }}
        animate={{ opacity: [0, 1, 0.9, 0], x: 0, y: 0 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute bottom-0 right-0 h-3.5 w-3.5 rounded-br-xl border-b-2 border-r-2 border-cyan-400"
      />
    </>
  );
}

export function MessageItem({
  message,
  isLastAssistant,
  playBootSequence = false,
  isGenerating,
  speechActive,
  speechStatus,
  speechRate,
  speechProgress,
  activeVoiceName,
  voiceNotice,
  speechSupported,
  onSpeak,
  onPauseSpeech,
  onResumeSpeech,
  onStopSpeech,
  onReplaySpeech,
  onChangeSpeechSpeed,
  onRegenerate,
  onRetryFailed,
  onFeedback,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const isUser = message.role === 'user';
  const isRtl = message.isRtl ?? detectRtlText(message.content);
  const formattedTime = formatTimestamp(message.timestamp);
  const useBootAnimation = Boolean(playBootSequence && !message.error && !prefersReducedMotion);
  const isStreaming = Boolean(isGenerating && isLastAssistant && !message.error);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="flex justify-end"
      >
        <div className="max-w-[85%] sm:max-w-[75%]">
          <div
            dir={isRtl ? 'rtl' : 'auto'}
            className="rounded-xl rounded-br-sm border border-cyan-500/40 bg-gradient-to-br from-sky-600 via-cyan-600 to-blue-700 px-4 py-3 text-[15px] leading-relaxed text-white shadow-sm whitespace-pre-wrap break-words"
          >
            {message.content}
          </div>
          <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>You</span>
            <span aria-hidden="true">·</span>
            <span>{formattedTime}</span>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.article
      initial={
        useBootAnimation
          ? { opacity: 0, scale: 0.975, y: 12 }
          : { opacity: 0, y: 8 }
      }
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={
        useBootAnimation
          ? { duration: 0.32, ease: [0.16, 1, 0.3, 1] }
          : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
      }
      className={`relative overflow-hidden rounded-xl border p-4 sm:p-5 transition-colors ${
        speechActive
          ? 'border-cyan-500 dark:border-cyan-400 bg-white dark:bg-[#0B1219] shadow-md ring-2 ring-cyan-500/20'
          : 'border-slate-200 dark:border-cyan-500/20 bg-white dark:bg-[#0B1219] shadow-sm'
      }`}
    >
      {useBootAnimation && <JarvisBootOverlay />}

      {/* Clean unboxed metadata header */}
      <div className="relative mb-3 flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {useBootAnimation && (
            <motion.svg
              viewBox="0 0 20 20"
              className="h-4 w-4 text-cyan-500 dark:text-cyan-400 shrink-0"
              aria-hidden="true"
              initial={{ rotate: -140, scale: 0.5, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            >
              <circle
                cx="10"
                cy="10"
                r="8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeDasharray="3 2"
              />
              <circle cx="10" cy="10" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
            </motion.svg>
          )}
          <span className="font-display font-bold uppercase tracking-wider text-slate-900 dark:text-white">
            DOOM AI
          </span>
          {message.responseLanguageName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] text-cyan-700 dark:text-cyan-400">
                {message.responseLanguageName}
              </span>
            </>
          )}
          {isStreaming && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] text-cyan-600 dark:text-cyan-300">
                Streaming
              </span>
            </>
          )}
          {speechActive && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] font-medium text-amber-600 dark:text-amber-400">
                {speechStatus === 'loading'
                  ? 'Synthesizing voice'
                  : speechStatus === 'playing'
                    ? 'Reading aloud'
                    : speechStatus === 'paused'
                      ? 'Paused'
                      : 'Audio ready'}
              </span>
            </>
          )}
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
          {formattedTime}
        </span>

        {/* Sweeping header divider */}
        {useBootAnimation ? (
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.4, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 bottom-0 left-0 h-px origin-left bg-gradient-to-r from-cyan-400/70 via-cyan-500/35 to-transparent"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute right-0 bottom-0 left-0 h-px bg-slate-100 dark:bg-cyan-500/15"
          />
        )}
      </div>

      {/* Error state or Markdown response */}
      {message.error ? (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-3.5 text-sm text-rose-800 dark:text-rose-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <div className="flex-1">
              <p className="font-medium">Unable to generate response</p>
              <p className="mt-1 text-xs opacity-90">{message.error}</p>
              <button
                type="button"
                disabled={isGenerating}
                onClick={onRetryFailed}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry message</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <motion.div
            initial={
              useBootAnimation
                ? { opacity: 0, y: 6, filter: 'blur(4px)' }
                : false
            }
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={
              useBootAnimation
                ? { duration: 0.36, delay: 0.22, ease: [0.16, 1, 0.3, 1] }
                : { duration: 0 }
            }
          >
            {message.content ? (
              <MarkdownRenderer content={message.content} dir={isRtl ? 'rtl' : 'auto'} />
            ) : (
              <div className="flex items-center gap-1.5 py-1" aria-label="Streaming response">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 animate-bounce [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce" />
              </div>
            )}
          </motion.div>

          {speechActive && (
            <ReadAloudBar
              status={speechStatus}
              rate={speechRate}
              progress={speechProgress}
              activeVoiceName={activeVoiceName}
              voiceNotice={voiceNotice}
              onPause={onPauseSpeech}
              onResume={onResumeSpeech}
              onStop={onStopSpeech}
              onReplay={onReplaySpeech}
              onChangeSpeed={onChangeSpeechSpeed}
            />
          )}

          {/* Action Toolbar */}
          <motion.div
            initial={useBootAnimation ? { opacity: 0, y: 4 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={
              useBootAnimation
                ? { duration: 0.24, delay: 0.42, ease: [0.16, 1, 0.3, 1] }
                : { duration: 0 }
            }
            className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-cyan-500/15"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={isStreaming || !message.content.trim()}
                onClick={
                  speechActive && (speechStatus === 'playing' || speechStatus === 'loading')
                    ? onStopSpeech
                    : onSpeak
                }
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 ${
                  speechActive
                    ? 'bg-cyan-600 text-white hover:bg-cyan-700'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-cyan-950/50 hover:dark:text-cyan-300'
                }`}
                title={
                  speechSupported
                    ? speechActive && (speechStatus === 'playing' || speechStatus === 'loading')
                      ? 'Stop reading aloud'
                      : 'Read response aloud'
                    : 'Read Aloud unsupported in this browser'
                }
              >
                {speechSupported ? (
                  speechActive && (speechStatus === 'playing' || speechStatus === 'loading') ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span>
                  {speechActive && (speechStatus === 'playing' || speechStatus === 'loading')
                    ? 'Stop Audio'
                    : 'Read Aloud'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-cyan-950/50 hover:dark:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isGenerating}
                onClick={onRegenerate}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-cyan-950/50 hover:dark:text-cyan-300 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
            </div>

            {/* Helpful feedback */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onFeedback('up')}
                aria-label="Helpful response"
                aria-pressed={message.feedback === 'up'}
                className={`rounded-lg p-1.5 transition-colors ${
                  message.feedback === 'up'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-cyan-950/40 hover:text-slate-700 dark:hover:text-cyan-300'
                }`}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onFeedback('down')}
                aria-label="Unhelpful response"
                aria-pressed={message.feedback === 'down'}
                className={`rounded-lg p-1.5 transition-colors ${
                  message.feedback === 'down'
                    ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                    : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-cyan-950/40 hover:text-slate-700 dark:hover:text-rose-400'
                }`}
              >
                <ThumbsDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        </>
      )}
    </motion.article>
  );
}
