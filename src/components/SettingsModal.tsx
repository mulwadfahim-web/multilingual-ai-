import { Globe, Info, Moon, Palette, Play, Shield, Sun, Volume2, X } from 'lucide-react';
import {
  SPEECH_SPEEDS,
  SUPPORTED_LANGUAGES,
  type ResponseStyle,
  type SpeechSpeed,
  type UserPreferences,
} from '../types/chat';

interface SettingsModalProps {
  isOpen: boolean;
  activeTab: 'language' | 'appearance' | 'about';
  onChangeTab: (tab: 'language' | 'appearance' | 'about') => void;
  onClose: () => void;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onPreviewJarvisVoice: () => void;
  onRequestClearHistory: () => void;
}

export function SettingsModal({
  isOpen,
  activeTab,
  onChangeTab,
  onClose,
  preferences,
  onUpdatePreferences,
  onPreviewJarvisVoice,
  onRequestClearHistory,
}: SettingsModalProps) {
  if (!isOpen) return null;

  const tabs: Array<{ id: 'language' | 'appearance' | 'about'; label: string; icon: typeof Globe }> =
    [
      { id: 'language', label: 'Language & Voice', icon: Globe },
      { id: 'appearance', label: 'Appearance & Data', icon: Palette },
      { id: 'about', label: 'About', icon: Info },
    ];

  const responseStyles: Array<{ id: ResponseStyle; label: string; desc: string }> = [
    { id: 'concise', label: 'Concise', desc: 'Short, direct answers' },
    { id: 'balanced', label: 'Balanced', desc: 'Structured clarity & depth' },
    { id: 'detailed', label: 'Detailed', desc: 'Thorough steps & examples' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 dark:border-cyan-500/25 bg-white dark:bg-[#0B1219] shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-cyan-500/20 px-5 py-4">
          <h2
            id="settings-modal-title"
            className="font-display text-base font-bold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            DOOM AI Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 border-b border-slate-100 dark:border-cyan-500/15 px-5 pt-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-cyan-600 text-cyan-700 dark:border-cyan-400 dark:text-cyan-400'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="max-h-[70vh] overflow-y-auto polyglot-scroll p-5 space-y-5">
          {activeTab === 'language' && (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Volume2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                    <span>Read Aloud Voice Profile</span>
                  </div>
                  <button
                    type="button"
                    onClick={onPreviewJarvisVoice}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 transition-colors"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Preview J.A.R.V.I.S.</span>
                  </button>
                </div>
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ voiceProfile: 'jarvis' })}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      preferences.voiceProfile === 'jarvis'
                        ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/50 text-cyan-950 dark:text-cyan-100'
                        : 'border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-cyan-950/30'
                    }`}
                  >
                    <div className="text-xs font-semibold">J.A.R.V.I.S. Neural</div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      Streamed British AI voice via Gemini
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ voiceProfile: 'jarvis-instant' })}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      preferences.voiceProfile === 'jarvis-instant'
                        ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/50 text-cyan-950 dark:text-cyan-100'
                        : 'border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-cyan-950/30'
                    }`}
                  >
                    <div className="text-xs font-semibold">J.A.R.V.I.S. Instant</div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      0ms local British browser voice
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ voiceProfile: 'standard' })}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      preferences.voiceProfile === 'standard'
                        ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/50 text-cyan-950 dark:text-cyan-100'
                        : 'border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-cyan-950/30'
                    }`}
                  >
                    <div className="text-xs font-semibold">Multilingual Auto</div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      Matches each response language locally
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="pref-language"
                  className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  Preferred Language
                </label>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Choose Auto-Detect to respond in whatever language you write, or lock a preferred
                  response language.
                </p>
                <select
                  id="pref-language"
                  value={preferences.preferredLanguage}
                  onChange={(e) => onUpdatePreferences({ preferredLanguage: e.target.value })}
                  className="mt-2.5 w-full rounded-xl border border-slate-200 dark:border-cyan-500/25 bg-slate-50 dark:bg-[#070C12] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.id === 'auto'
                        ? 'Auto-Detect Language'
                        : `${lang.name} — ${lang.nativeName}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Volume2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                  <span>Default Read Aloud Speed</span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Adjust playback speed for spoken responses.
                </p>
                <div className="mt-2.5 grid grid-cols-4 gap-2">
                  {SPEECH_SPEEDS.map((spd: SpeechSpeed) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onUpdatePreferences({ speechSpeed: spd })}
                      className={`rounded-xl border py-2 text-xs font-mono tabular-nums font-medium transition-colors ${
                        preferences.speechSpeed === spd
                          ? 'border-cyan-600 bg-cyan-600 text-white'
                          : 'border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-cyan-950/40'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Response Depth
                </span>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {responseStyles.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdatePreferences({ responseStyle: item.id })}
                      className={`rounded-xl border p-2.5 text-left transition-colors ${
                        preferences.responseStyle === item.id
                          ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/50 text-cyan-950 dark:text-cyan-100'
                          : 'border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-[#070C12] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-cyan-950/30'
                      }`}
                    >
                      <div className="text-xs font-semibold">{item.label}</div>
                      <div className="mt-0.5 text-[11px] opacity-80">{item.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'appearance' && (
            <>
              <div>
                <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Theme
                </span>
                <div className="mt-2.5 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ theme: 'light' })}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                      preferences.theme === 'light'
                        ? 'border-cyan-600 bg-cyan-50 text-cyan-950'
                        : 'border-slate-200 dark:border-cyan-500/20 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-cyan-950/30'
                    }`}
                  >
                    <Sun className="h-5 w-5 text-amber-500" />
                    <div>
                      <div className="text-sm font-semibold">Light Mode</div>
                      <div className="text-xs opacity-75">Daylight tactical surface</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ theme: 'dark' })}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                      preferences.theme === 'dark'
                        ? 'border-cyan-500 bg-cyan-950/50 text-cyan-100'
                        : 'border-slate-200 dark:border-cyan-500/20 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-cyan-950/30'
                    }`}
                  >
                    <Moon className="h-5 w-5 text-cyan-400" />
                    <div>
                      <div className="text-sm font-semibold">Orbital Dark</div>
                      <div className="text-xs opacity-75">Obsidian HUD command view</div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-cyan-500/20 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Shield className="h-4.5 w-4.5 text-cyan-600 dark:text-cyan-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Save Chat History Locally
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Store conversations in your browser’s local storage for convenience.
                        Microphone audio and API credentials are never saved locally.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.saveHistoryLocally}
                    onClick={() =>
                      onUpdatePreferences({
                        saveHistoryLocally: !preferences.saveHistoryLocally,
                      })
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      preferences.saveHistoryLocally
                        ? 'bg-cyan-600'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                        preferences.saveHistoryLocally ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-cyan-500/15 flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Remove all saved conversations from this device
                  </span>
                  <button
                    type="button"
                    onClick={onRequestClearHistory}
                    className="rounded-lg border border-rose-200 dark:border-rose-900/60 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  >
                    Clear History
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'about' && (
            <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
              <div>
                <h3 className="font-display text-base font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  DOOM AI
                </h3>
                <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
                  One AI. Every Language. Endless Possibilities.
                </p>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                DOOM AI is a multilingual conversational command assistant powered by Google Gemini
                serverless APIs, supporting automatic language detection, real-time switching,
                mixed-language understanding, right-to-left script rendering (Urdu, Arabic, Persian),
                Web Speech API voice input, and multi-language Read Aloud.
              </p>
              <div className="rounded-xl border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-[#070C12] p-3.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Supported Languages ({SUPPORTED_LANGUAGES.length - 1}+)
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {SUPPORTED_LANGUAGES.filter((l) => l.id !== 'auto')
                    .map((l) => `${l.name} (${l.nativeName})`)
                    .join(' · ')}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
