import { useEffect, useRef } from 'react';
import { AlertCircle, Globe, Mic, MicOff, Send, Square, X } from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
  getLanguageOption,
  type LanguageOption,
} from '../types/chat';

interface ChatInputProps {
  value: string;
  onChange: (next: string) => void;
  onSend: () => void;
  isLoading: boolean;
  selectedLanguage: string;
  onChangeLanguage: (langId: string) => void;
  micSupported: boolean;
  isListening: boolean;
  interimText: string;
  micError: string | null;
  onToggleMic: () => void;
  onClearMicError: () => void;
}

export function ChatInput({
  value,
  onChange,
  onSend,
  isLoading,
  selectedLanguage,
  onChangeLanguage,
  micSupported,
  isListening,
  interimText,
  micError,
  onToggleMic,
  onClearMicError,
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const currentLang: LanguageOption = getLanguageOption(selectedLanguage);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [value, interimText]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && value.trim()) {
        onSend();
      }
    }
  };

  return (
    <div className="border-t border-slate-200 dark:border-cyan-500/20 bg-white/90 dark:bg-[#070C12]/95 backdrop-blur-md px-3 sm:px-6 py-3">
      <div className="mx-auto max-w-4xl">
        {isListening && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
            <div className="flex items-center gap-2 min-w-0">
              <Mic className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
              <span className="font-medium shrink-0">
                Listening ({currentLang.name === 'Auto-Detect' ? 'Browser default' : currentLang.name})
              </span>
              {interimText && (
                <span className="truncate italic opacity-85">“{interimText}”</span>
              )}
            </div>
            <button
              type="button"
              onClick={onToggleMic}
              className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-rose-700 shrink-0"
            >
              <Square className="h-2.5 w-2.5 fill-current" />
              <span>Stop</span>
            </button>
          </div>
        )}

        {micError && (
          <div className="mb-2 flex items-start justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{micError}</span>
            </div>
            <button
              type="button"
              onClick={onClearMicError}
              aria-label="Dismiss microphone notice"
              className="rounded-md p-0.5 hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-cyan-500/25 bg-slate-50 dark:bg-[#0B1219] p-2 shadow-xs focus-within:border-cyan-500 dark:focus-within:border-cyan-400 transition-colors">
          <textarea
            ref={textareaRef}
            rows={1}
            dir={currentLang.isRtl ? 'rtl' : 'auto'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              currentLang.id === 'auto'
                ? 'Ask DOOM AI in any language — English, हिन्दी, اردو, ಕನ್ನಡ, العربية, Español...'
                : `Type or speak in ${currentLang.name} (${currentLang.nativeName})...`
            }
            aria-label="Message DOOM AI"
            className="w-full resize-none bg-transparent px-2.5 py-2 text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none max-h-42"
          />

          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-cyan-500/15">
            <div className="flex items-center gap-1.5 min-w-0">
              <Globe className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0 ml-1" />
              <select
                value={selectedLanguage}
                onChange={(e) => onChangeLanguage(e.target.value)}
                aria-label="Select response language"
                className="max-w-[190px] sm:max-w-[230px] truncate rounded-lg bg-white dark:bg-[#070C12] border border-slate-200 dark:border-cyan-500/20 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.id === 'auto'
                      ? 'Auto-Detect Language'
                      : `${lang.name} (${lang.nativeName})`}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleMic}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                title={
                  !micSupported
                    ? 'Voice input is not supported in this browser'
                    : isListening
                      ? 'Stop voice input'
                      : 'Speak your message'
                }
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                  !micSupported
                    ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#070C12] text-slate-400 cursor-not-allowed'
                    : isListening
                      ? 'border-rose-500 bg-rose-600 text-white hover:bg-rose-700'
                      : 'border-slate-200 dark:border-cyan-500/25 bg-white dark:bg-[#070C12] text-slate-700 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-cyan-950/50'
                }`}
              >
                {micSupported ? (
                  isListening ? (
                    <Square className="h-4 w-4 fill-current" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )
                ) : (
                  <MicOff className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={onSend}
                disabled={isLoading || !value.trim()}
                aria-label="Send message"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-cyan-400/40 bg-gradient-to-r from-sky-600 via-cyan-600 to-blue-600 px-4 text-sm font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed transition-opacity whitespace-nowrap shrink-0"
              >
                <span>Send</span>
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
