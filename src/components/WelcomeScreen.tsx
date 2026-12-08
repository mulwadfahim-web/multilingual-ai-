import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  Languages,
  Lightbulb,
} from 'lucide-react';
import { getLanguageOption } from '../types/chat';

interface WelcomeScreenProps {
  selectedLanguage: string;
  onChangeLanguage: (langId: string) => void;
  onSelectPrompt: (prompt: string) => void;
}

const ORBIT_LANGUAGE_IDS = [
  'auto',
  'English',
  'Hindi',
  'Urdu',
  'Kannada',
  'Arabic',
  'Spanish',
  'French',
  'Japanese',
];

export function WelcomeScreen({
  selectedLanguage,
  onChangeLanguage,
  onSelectPrompt,
}: WelcomeScreenProps) {
  const currentOption = getLanguageOption(selectedLanguage);
  const currentOrbitIndex = ORBIT_LANGUAGE_IDS.indexOf(selectedLanguage);
  const activeIndex = currentOrbitIndex === -1 ? 0 : currentOrbitIndex;

  const prevLangId =
    ORBIT_LANGUAGE_IDS[(activeIndex - 1 + ORBIT_LANGUAGE_IDS.length) % ORBIT_LANGUAGE_IDS.length];
  const nextLangId = ORBIT_LANGUAGE_IDS[(activeIndex + 1) % ORBIT_LANGUAGE_IDS.length];
  const prevLang = getLanguageOption(prevLangId);
  const nextLang = getLanguageOption(nextLangId);

  const languageHint =
    selectedLanguage === 'auto' ? 'English, Hindi, Urdu, Kannada, or Spanish' : selectedLanguage;

  const suggestions = [
    {
      index: '01.',
      title: 'Translate a sentence.',
      description: 'Convert phrases across scripts with cultural nuance and pronunciation.',
      icon: Languages,
      prompt:
        'Translate "Knowledge opens every door in the world" into Urdu, Hindi, Kannada, Arabic, Spanish, and Japanese with pronunciation notes.',
    },
    {
      index: '02.',
      title: 'Explain a difficult topic.',
      description: 'Break down science, math, or engineering ideas into clear steps.',
      icon: Lightbulb,
      prompt:
        selectedLanguage === 'auto'
          ? 'Explain how quantum computing differs from classical computing in simple terms with a real-world analogy.'
          : `Explain how quantum computing differs from classical computing simply in ${languageHint}.`,
    },
    {
      index: '03.',
      title: 'Ask a general knowledge question.',
      description: 'Explore history, astronomy, geography, or everyday curiosity.',
      icon: Compass,
      prompt:
        selectedLanguage === 'auto'
          ? 'Why do different languages read left-to-right or right-to-left, and how did writing systems evolve?'
          : `Answer in ${languageHint}: Why do different languages read left-to-right or right-to-left, and how did writing systems evolve?`,
    },
    {
      index: '04.',
      title: 'Learn a new language.',
      description: 'Practice conversational phrases, grammar rules, and vocabulary.',
      icon: BookOpen,
      prompt:
        selectedLanguage === 'auto'
          ? 'Teach me 8 essential everyday polite phrases in Japanese with Romaji pronunciation and a quick dialogue example.'
          : `Teach me 8 essential everyday polite phrases in ${languageHint} with pronunciation guidance and a short dialogue.`,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col items-center px-4 pt-6 pb-8 sm:pt-10">
      {/* Centered Hero Header echoing the planetary showcase */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="text-center max-w-2xl"
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-cyan-600 dark:text-cyan-400">
          One AI. Every Language. Endless Possibilities.
        </p>

        <h1 className="mt-2 font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-[0.14em] text-slate-900 dark:text-white text-balance">
          DOOM AI
        </h1>

        <p className="mx-auto mt-3 max-w-xl text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
          Hello! Welcome to DOOM AI. Your world of languages starts here. Ask anything in your
          language and get intelligent answers instantly.
        </p>
      </motion.div>

      {/* Orbital Planetary Horizon + CAD Wireframe Reticle */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="relative mt-5 w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-cyan-500/20 bg-slate-950 text-white shadow-lg"
      >
        {/* Subtle corner crosshair ticks */}
        <span className="pointer-events-none absolute top-2 left-2.5 font-mono text-[10px] text-cyan-400/50">
          +
        </span>
        <span className="pointer-events-none absolute top-2 right-2.5 font-mono text-[10px] text-cyan-400/50">
          +
        </span>

        {/* Planetary horizon + CAD concentric reticle */}
        <div className="relative flex flex-col items-center justify-end px-4 pt-8 pb-6 sm:pt-10 sm:pb-7 overflow-hidden">
          {/* Wireframe orbital rings SVG */}
          <svg
            viewBox="0 0 800 300"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="planetHorizonGlow" cx="50%" cy="100%" r="72%">
                <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.45" />
                <stop offset="48%" stopColor="#1e3a8a" stopOpacity="0.28" />
                <stop offset="85%" stopColor="#020617" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="horizonRim" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
                <stop offset="30%" stopColor="#38bdf8" stopOpacity="0.7" />
                <stop offset="50%" stopColor="#e0f2fe" stopOpacity="0.95" />
                <stop offset="70%" stopColor="#38bdf8" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Concentric tactical CAD rings */}
            <circle
              cx="400"
              cy="280"
              r="245"
              fill="none"
              stroke="rgba(34, 211, 238, 0.22)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            <circle
              cx="400"
              cy="280"
              r="205"
              fill="none"
              stroke="rgba(56, 189, 248, 0.18)"
              strokeWidth="1"
            />
            <circle
              cx="400"
              cy="280"
              r="165"
              fill="url(#planetHorizonGlow)"
              stroke="url(#horizonRim)"
              strokeWidth="1.5"
            />
            {/* Latitude / longitude mesh arcs */}
            <ellipse
              cx="400"
              cy="280"
              rx="165"
              ry="52"
              fill="none"
              stroke="rgba(34, 211, 238, 0.2)"
              strokeWidth="0.9"
            />
            <ellipse
              cx="400"
              cy="280"
              rx="95"
              ry="165"
              fill="none"
              stroke="rgba(34, 211, 238, 0.16)"
              strokeWidth="0.9"
            />
            <line
              x1="120"
              y1="280"
              x2="680"
              y2="280"
              stroke="rgba(34, 211, 238, 0.18)"
              strokeWidth="1"
            />
            <line
              x1="400"
              y1="30"
              x2="400"
              y2="280"
              stroke="rgba(34, 211, 238, 0.14)"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
          </svg>

          {/* Left / Center / Right Orbital Controls */}
          <div className="relative z-10 flex w-full items-center justify-between gap-4 px-2 sm:px-6 pt-4 pb-6">
            <button
              type="button"
              onClick={() => onChangeLanguage(prevLang.id)}
              className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-400 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
              title={`Switch to ${prevLang.name}`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{prevLang.name}</span>
              <span className="sm:hidden">Prev</span>
            </button>

            <div className="text-center">
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-cyan-400">
                Active Language Node
              </div>
              <div className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                {currentOption.name}
              </div>
              <div className="mt-0.5 text-xs text-slate-300 font-mono tabular-nums">
                {currentOption.nativeName} · {currentOption.bcp47}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onChangeLanguage(nextLang.id)}
              className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-slate-400 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
              title={`Switch to ${nextLang.name}`}
            >
              <span className="hidden sm:inline">{nextLang.name}</span>
              <span className="sm:hidden">Next</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Horizontal Language Orbit Bar (Pic 1 bottom selector strip) */}
          <div className="relative z-10 w-full border-t border-cyan-500/20 pt-3">
            <div className="flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto pb-1 polyglot-scroll">
              {ORBIT_LANGUAGE_IDS.map((id) => {
                const opt = getLanguageOption(id);
                const isSelected = selectedLanguage === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeLanguage(id)}
                    className={`rounded-full px-3 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {id === 'auto' ? 'Auto' : opt.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Four Clickable Suggestion Cards */}
      <div className="mt-5 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        {suggestions.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.title}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: 0.04 * idx, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => onSelectPrompt(item.prompt)}
              className="group relative flex flex-col justify-between rounded-xl border border-slate-200 dark:border-cyan-500/20 bg-white dark:bg-[#0B1219] p-4 text-left hover:border-cyan-500/60 dark:hover:border-cyan-400/60 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-cyan-500/25 bg-slate-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-400">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-xs text-amber-600 dark:text-amber-400 tabular-nums">
                      {item.index}
                    </span>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors" />
                </div>
                <h2 className="mt-3 font-display text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.description}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
