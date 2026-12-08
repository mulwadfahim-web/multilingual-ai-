import { Loader2, Pause, Play, RotateCcw, Square, Volume2, AlertCircle } from 'lucide-react';
import { SPEECH_SPEEDS, type SpeechSpeed } from '../types/chat';
import type { SpeechStatus } from '../hooks/useSpeechSynthesis';

interface ReadAloudBarProps {
  status: SpeechStatus;
  rate: SpeechSpeed;
  progress: number;
  activeVoiceName: string | null;
  voiceNotice: string | null;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onReplay: () => void;
  onChangeSpeed: (speed: SpeechSpeed) => void;
}

export function ReadAloudBar({
  status,
  rate,
  progress,
  activeVoiceName,
  voiceNotice,
  onPause,
  onResume,
  onStop,
  onReplay,
  onChangeSpeed,
}: ReadAloudBarProps) {
  return (
    <div
      dir="ltr"
      className="mt-3 rounded-xl border border-cyan-500/30 bg-cyan-50/70 dark:bg-[#07121A] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-600 text-white">
            {status === 'loading' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </span>

          {status === 'loading' ? (
            <span className="px-2 py-1 text-xs font-mono text-cyan-700 dark:text-cyan-300">
              Synthesizing J.A.R.V.I.S. audio...
            </span>
          ) : status === 'playing' ? (
            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#0B1722] border border-slate-200 dark:border-cyan-500/30 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-cyan-950/50 transition-colors whitespace-nowrap shrink-0"
              aria-label="Pause read aloud"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Pause</span>
            </button>
          ) : status === 'paused' ? (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-cyan-700 transition-colors whitespace-nowrap shrink-0"
              aria-label="Resume read aloud"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Resume</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-cyan-700 transition-colors whitespace-nowrap shrink-0"
              aria-label="Replay read aloud"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Replay</span>
            </button>
          )}

          {(status === 'playing' || status === 'paused') && (
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#0B1722] border border-slate-200 dark:border-cyan-500/30 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-cyan-950/50 transition-colors whitespace-nowrap shrink-0"
              title="Replay from start"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Replay</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#0B1722] border border-slate-200 dark:border-cyan-500/30 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
            aria-label="Stop read aloud"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>Stop</span>
          </button>
        </div>

        {/* Speed controls */}
        <div
          className="flex items-center gap-1 rounded-lg bg-white dark:bg-[#0B1722] border border-slate-200 dark:border-cyan-500/25 p-0.5"
          role="group"
          aria-label="Speech speed"
        >
          {SPEECH_SPEEDS.map((speedOption) => (
            <button
              key={speedOption}
              type="button"
              onClick={() => onChangeSpeed(speedOption)}
              className={`rounded-md px-2 py-1 text-xs font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                rate === speedOption
                  ? 'bg-cyan-600 text-white font-medium'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-cyan-950/40'
              }`}
            >
              {speedOption}x
            </button>
          ))}
        </div>
      </div>

      {/* Progress bar & active voice metadata */}
      <div className="mt-2.5 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cyan-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-blue-500 transition-[width] duration-200"
            style={{ width: `${Math.min(100, Math.max(progress, status === 'idle' ? 100 : 8))}%` }}
          />
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-cyan-300/80 truncate max-w-[180px]">
          {activeVoiceName ? activeVoiceName : 'System voice'}
        </span>
      </div>

      {voiceNotice && (
        <div className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 px-2.5 py-2 text-xs text-amber-800 dark:text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{voiceNotice}</span>
        </div>
      )}
    </div>
  );
}
