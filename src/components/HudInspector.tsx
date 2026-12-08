import { Play, Volume2 } from 'lucide-react';
import {
  SPEECH_SPEEDS,
  getLanguageOption,
  type ResponseStyle,
  type SpeechSpeed,
  type VoiceProfile,
} from '../types/chat';

interface HudInspectorProps {
  selectedLanguage: string;
  onChangeLanguage: (langId: string) => void;
  speechSpeed: SpeechSpeed;
  onChangeSpeechSpeed: (speed: SpeechSpeed) => void;
  voiceProfile: VoiceProfile;
  onChangeVoiceProfile: (profile: VoiceProfile) => void;
  onPreviewJarvisVoice: () => void;
  responseStyle: ResponseStyle;
  onChangeResponseStyle: (style: ResponseStyle) => void;
  messageCount: number;
}

const QUICK_LANGUAGES = [
  'auto',
  'English',
  'Hindi',
  'Urdu',
  'Kannada',
  'Arabic',
  'Spanish',
  'French',
  'Japanese',
  'Korean',
];

export function HudInspector({
  selectedLanguage,
  onChangeLanguage,
  speechSpeed,
  onChangeSpeechSpeed,
  voiceProfile,
  onChangeVoiceProfile,
  onPreviewJarvisVoice,
  responseStyle,
  onChangeResponseStyle,
  messageCount,
}: HudInspectorProps) {
  const currentLang = getLanguageOption(selectedLanguage);

  return (
    <aside
      aria-label="Language and audio command controls"
      className="hidden xl:flex h-full w-[264px] shrink-0 flex-col border-l border-slate-200 dark:border-cyan-500/20 bg-white dark:bg-[#070C12] p-3.5 space-y-4 overflow-y-auto polyglot-scroll"
    >
      {/* Orbital Reticle Readout */}
      <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-cyan-500/25 bg-slate-950 p-4 text-white">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-cyan-400">
          <span>Language Vector</span>
          <span className="tabular-nums">{currentLang.bcp47}</span>
        </div>

        <div className="relative my-3 flex items-center justify-center">
          <svg viewBox="0 0 160 160" className="h-32 w-32" aria-hidden="true">
            <circle
              cx="80"
              cy="80"
              r="70"
              fill="none"
              stroke="rgba(34, 211, 238, 0.25)"
              strokeWidth="1"
              strokeDasharray="6 4"
            />
            <circle
              cx="80"
              cy="80"
              r="52"
              fill="none"
              stroke="rgba(56, 189, 248, 0.35)"
              strokeWidth="1.2"
            />
            <circle
              cx="80"
              cy="80"
              r="28"
              fill="rgba(14, 165, 233, 0.12)"
              stroke="rgba(34, 211, 238, 0.5)"
              strokeWidth="1"
            />
            <line x1="6" y1="80" x2="26" y2="80" stroke="#22d3ee" strokeWidth="1" />
            <line x1="134" y1="80" x2="154" y2="80" stroke="#22d3ee" strokeWidth="1" />
            <line x1="80" y1="6" x2="80" y2="26" stroke="#22d3ee" strokeWidth="1" />
            <line x1="80" y1="134" x2="80" y2="154" stroke="#22d3ee" strokeWidth="1" />
          </svg>
          <div className="absolute text-center">
            <div className="font-display text-sm font-bold text-white">
              {currentLang.id === 'auto' ? 'AUTO' : currentLang.name}
            </div>
            <div className="mt-0.5 text-[11px] text-cyan-300">
              {currentLang.isRtl ? 'RTL Script' : 'LTR Script'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-cyan-500/20 pt-2.5 font-mono text-[11px]">
          <div>
            <div className="text-[10px] text-slate-400">MESSAGES</div>
            <div className="text-amber-400 font-semibold tabular-nums">
              {String(messageCount).padStart(2, '0')}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-slate-400">VOICE SPEED</div>
            <div className="text-cyan-300 font-semibold tabular-nums">{speechSpeed}x</div>
          </div>
        </div>
      </div>

      {/* Voice Profile (J.A.R.V.I.S. Neural vs Browser Auto) */}
      <div className="rounded-xl border border-slate-200 dark:border-cyan-500/20 bg-slate-50/70 dark:bg-[#0B1219] p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-cyan-400/90">
            <Volume2 className="h-3.5 w-3.5" />
            <span>Voice Engine</span>
          </div>
          <button
            type="button"
            onClick={onPreviewJarvisVoice}
            className="inline-flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 transition-colors"
            title="Test J.A.R.V.I.S. voice"
          >
            <Play className="h-2.5 w-2.5 fill-current" />
            <span>Test</span>
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-1.5">
          <button
            type="button"
            onClick={() => onChangeVoiceProfile('jarvis')}
            className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
              voiceProfile === 'jarvis'
                ? 'border-cyan-500 bg-cyan-600 text-white font-semibold'
                : 'border-slate-200 dark:border-cyan-500/15 bg-white dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:border-cyan-400/50'
            }`}
          >
            <span>J.A.R.V.I.S. Neural</span>
            <span className="text-[10px] opacity-80">UK Stream</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeVoiceProfile('jarvis-instant')}
            className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
              voiceProfile === 'jarvis-instant'
                ? 'border-cyan-500 bg-cyan-600 text-white font-semibold'
                : 'border-slate-200 dark:border-cyan-500/15 bg-white dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:border-cyan-400/50'
            }`}
          >
            <span>J.A.R.V.I.S. Instant</span>
            <span className="text-[10px] opacity-80">0ms UK</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeVoiceProfile('standard')}
            className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
              voiceProfile === 'standard'
                ? 'border-cyan-500 bg-cyan-600 text-white font-semibold'
                : 'border-slate-200 dark:border-cyan-500/15 bg-white dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:border-cyan-400/50'
            }`}
          >
            <span>Multilingual</span>
            <span className="text-[10px] opacity-80">Auto Lang</span>
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          {SPEECH_SPEEDS.map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => onChangeSpeechSpeed(spd)}
              className={`rounded-lg border py-1.5 font-mono text-xs tabular-nums transition-colors ${
                speechSpeed === spd
                  ? 'border-cyan-500 bg-cyan-600 text-white font-semibold'
                  : 'border-slate-200 dark:border-cyan-500/15 bg-white dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:border-cyan-400/50'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>
      </div>

      {/* Quick Language Switcher */}
      <div className="rounded-xl border border-slate-200 dark:border-cyan-500/20 bg-slate-50/70 dark:bg-[#0B1219] p-3">
        <div className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-cyan-400/90">
          Quick Language
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          {QUICK_LANGUAGES.map((id) => {
            const opt = getLanguageOption(id);
            const active = selectedLanguage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeLanguage(id)}
                className={`rounded-lg border px-2 py-1.5 text-left text-xs transition-colors truncate ${
                  active
                    ? 'border-cyan-500 bg-cyan-600 text-white font-medium'
                    : 'border-slate-200 dark:border-cyan-500/15 bg-white dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:border-cyan-400/50'
                }`}
              >
                {id === 'auto' ? 'Auto-Detect' : opt.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Response Depth */}
      <div className="rounded-xl border border-slate-200 dark:border-cyan-500/20 bg-slate-50/70 dark:bg-[#0B1219] p-3">
        <div className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-cyan-400/90">
          Response Depth
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          {(['concise', 'balanced', 'detailed'] as ResponseStyle[]).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => onChangeResponseStyle(style)}
              className={`rounded-lg border py-1.5 text-[11px] capitalize font-medium transition-colors ${
                responseStyle === style
                  ? 'border-cyan-500 bg-cyan-600 text-white'
                  : 'border-slate-200 dark:border-cyan-500/15 bg-white dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:border-cyan-400/50'
              }`}
            >
              {style}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
