import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, Menu, Moon, PanelRight, Sun } from 'lucide-react';
import {
  createNewConversation,
  deriveConversationTitle,
  usePolyglotStore,
} from './hooks/usePolyglotStore';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { useSpeechSynthesis } from './hooks/useSpeechSynthesis';
import { streamChatCompletion, type ApiChatMeta } from './services/chatApi';
import {
  detectRtlText,
  getLanguageOption,
  type ChatMessage,
  type SpeechSpeed,
} from './types/chat';
import { ChatInput } from './components/ChatInput';
import { ConfirmModal } from './components/ConfirmModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HudInspector } from './components/HudInspector';
import { MessageItem } from './components/MessageItem';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';

function createMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function DoomAiWorkspace() {
  const {
    preferences,
    conversations,
    activeConversation,
    activeConversationId,
    setActiveConversationId,
    updatePreferences,
    toggleTheme,
    startNewChat,
    selectConversation,
    renameConversation,
    deleteConversation,
    clearAllHistory,
    upsertConversationMessages,
    setMessageFeedback,
    updateConversationLanguage,
    replaceMessageInConversation,
  } = usePolyglotStore();

  const [draft, setDraft] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [inspectorVisible, setInspectorVisible] = useState(true);
  const [settingsModal, setSettingsModal] = useState<{
    open: boolean;
    tab: 'language' | 'appearance' | 'about';
  }>({ open: false, tab: 'language' });
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [bootSequenceMessageId, setBootSequenceMessageId] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  const speech = useSpeechSynthesis(preferences.speechSpeed, preferences.voiceProfile);
  const mic = useSpeechRecognition();

  const handlePreviewJarvisVoice = useCallback(() => {
    const previewProfile =
      preferences.voiceProfile === 'jarvis-instant' ? 'jarvis-instant' : 'jarvis';
    if (preferences.voiceProfile === 'standard') {
      updatePreferences({ voiceProfile: 'jarvis' });
    }
    speech.play(
      'jarvis-preview',
      'At your service. DOOM AI systems are online and ready to assist you in every language.',
      'en-GB',
      'English (UK)',
      previewProfile
    );
  }, [preferences.voiceProfile, speech, updatePreferences]);

  const activeLanguage =
    activeConversation?.targetLanguage ?? preferences.preferredLanguage;

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    bottomAnchorRef.current?.scrollIntoView({ behavior, block: 'end' });
  }, []);

  useEffect(() => {
    scrollToBottom('smooth');
  }, [activeConversation?.messages.length, isGenerating, scrollToBottom]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 140);
  };

  const handleChangeSpeechSpeed = useCallback(
    (nextSpeed: SpeechSpeed) => {
      speech.changeSpeed(nextSpeed);
      updatePreferences({ speechSpeed: nextSpeed });
    },
    [speech, updatePreferences]
  );

  const handleSendMessage = useCallback(
    async (overridePrompt?: string) => {
      const content = (overridePrompt ?? draft).trim();
      if (!content || inFlightRef.current) return;

      if (mic.isListening) {
        mic.stopListening();
      }

      inFlightRef.current = true;
      setIsGenerating(true);
      setStreamingMessageId(null);
      if (!overridePrompt) {
        setDraft('');
      }

      const targetLang = activeLanguage;
      let convId = activeConversationId;
      let priorMessages: ChatMessage[] = [];

      if (!convId || !activeConversation) {
        const fresh = createNewConversation(targetLang);
        convId = fresh.id;
        setActiveConversationId(convId);
      } else {
        priorMessages = activeConversation.messages.filter((m) => !m.error);
      }

      const userMessage: ChatMessage = {
        id: createMessageId(),
        role: 'user',
        content,
        timestamp: Date.now(),
        isRtl: detectRtlText(content),
      };

      const nextHistory = [...priorMessages, userMessage];

      upsertConversationMessages(
        convId,
        (conv) => ({
          ...conv,
          title:
            conv.messages.length === 0 ? deriveConversationTitle(content) : conv.title,
          targetLanguage: targetLang,
          updatedAt: Date.now(),
          messages: [...conv.messages, userMessage],
        }),
        targetLang
      );

      const assistantId = createMessageId();
      const assistantTimestamp = Date.now();
      const langFallback = getLanguageOption(targetLang);
      let latestMeta: ApiChatMeta = {
        responseLanguageName: langFallback.id === 'auto' ? 'Auto-detected' : langFallback.name,
        responseLanguageCode: langFallback.bcp47,
        isRtl: langFallback.isRtl,
      };
      let accumulated = '';
      let inserted = false;
      let rafId: number | null = null;

      const flushToStore = () => {
        rafId = null;
        if (!inserted) {
          inserted = true;
          setStreamingMessageId(assistantId);
          if (priorMessages.length === 0) {
            setBootSequenceMessageId(assistantId);
          }
          const initialAssistant: ChatMessage = {
            id: assistantId,
            role: 'assistant',
            content: accumulated,
            timestamp: assistantTimestamp,
            responseLanguageName: latestMeta.responseLanguageName,
            responseLanguageCode: latestMeta.responseLanguageCode,
            isRtl: latestMeta.isRtl,
            feedback: null,
          };
          upsertConversationMessages(convId, (conv) => ({
            ...conv,
            updatedAt: Date.now(),
            messages: [...conv.messages, initialAssistant],
          }));
          return;
        }

        replaceMessageInConversation(convId, assistantId, (prev) => ({
          ...prev,
          content: accumulated,
          responseLanguageName: latestMeta.responseLanguageName,
          responseLanguageCode: latestMeta.responseLanguageCode,
          isRtl: latestMeta.isRtl,
        }));
      };

      const scheduleFlush = () => {
        if (rafId !== null) return;
        rafId = window.requestAnimationFrame(flushToStore);
      };

      try {
        await streamChatCompletion(
          {
            messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
            targetLanguage: targetLang,
            responseStyle: preferences.responseStyle,
          },
          {
            onMeta: (meta) => {
              latestMeta = meta;
              if (!inserted) {
                flushToStore();
              } else {
                scheduleFlush();
              }
            },
            onDelta: (delta) => {
              accumulated += delta;
              if (!inserted) {
                flushToStore();
              } else {
                scheduleFlush();
              }
            },
          }
        );

        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }

        if (!accumulated.trim()) {
          throw new Error('Empty response received from DOOM AI. Please retry.');
        }

        flushToStore();
      } catch (err) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        const errorText =
          err instanceof Error
            ? err.message
            : 'Unable to reach DOOM AI. Please try again.';

        if (!inserted) {
          const failedMessage: ChatMessage = {
            id: assistantId,
            role: 'assistant',
            content: '',
            timestamp: assistantTimestamp,
            error: errorText,
          };

          upsertConversationMessages(convId, (conv) => ({
            ...conv,
            updatedAt: Date.now(),
            messages: [...conv.messages, failedMessage],
          }));
        } else {
          replaceMessageInConversation(convId, assistantId, (prev) => ({
            ...prev,
            error: errorText,
          }));
        }
      } finally {
        inFlightRef.current = false;
        setStreamingMessageId(null);
        setIsGenerating(false);
      }
    },
    [
      activeConversation,
      activeConversationId,
      activeLanguage,
      draft,
      mic,
      preferences.responseStyle,
      replaceMessageInConversation,
      setActiveConversationId,
      upsertConversationMessages,
    ]
  );

  const handleRegenerateOrRetry = useCallback(
    async (assistantMessageId: string) => {
      if (!activeConversation || inFlightRef.current) return;

      const idx = activeConversation.messages.findIndex(
        (m) => m.id === assistantMessageId
      );
      if (idx === -1) return;

      const contextSlice = activeConversation.messages
        .slice(0, idx)
        .filter((m) => !m.error && m.content.trim().length > 0);

      if (contextSlice.length === 0) return;

      if (speech.activeMessageId === assistantMessageId) {
        speech.stop();
      }

      inFlightRef.current = true;
      setIsGenerating(true);
      setStreamingMessageId(assistantMessageId);

      const convId = activeConversation.id;
      const regenTimestamp = Date.now();
      const langFallback = getLanguageOption(activeLanguage);
      let latestMeta: ApiChatMeta = {
        responseLanguageName: langFallback.id === 'auto' ? 'Auto-detected' : langFallback.name,
        responseLanguageCode: langFallback.bcp47,
        isRtl: langFallback.isRtl,
      };
      let accumulated = '';
      let rafId: number | null = null;

      if (contextSlice.length === 1) {
        setBootSequenceMessageId(assistantMessageId);
      }

      replaceMessageInConversation(convId, assistantMessageId, (prev) => ({
        ...prev,
        content: '',
        timestamp: regenTimestamp,
        error: undefined,
        feedback: null,
      }));

      const flushRegen = () => {
        rafId = null;
        replaceMessageInConversation(convId, assistantMessageId, (prev) => ({
          ...prev,
          content: accumulated,
          detectedUserLanguage: latestMeta.detectedUserLanguage,
          responseLanguageName: latestMeta.responseLanguageName,
          responseLanguageCode: latestMeta.responseLanguageCode,
          isRtl: latestMeta.isRtl,
          error: undefined,
          feedback: null,
        }));
      };

      const scheduleRegenFlush = () => {
        if (rafId !== null) return;
        rafId = window.requestAnimationFrame(flushRegen);
      };

      try {
        await streamChatCompletion(
          {
            messages: contextSlice.map((m) => ({ role: m.role, content: m.content })),
            targetLanguage: activeLanguage,
            responseStyle: preferences.responseStyle,
          },
          {
            onMeta: (meta) => {
              latestMeta = meta;
              scheduleRegenFlush();
            },
            onDelta: (delta) => {
              accumulated += delta;
              scheduleRegenFlush();
            },
          }
        );

        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }

        if (!accumulated.trim()) {
          throw new Error('Empty response received from DOOM AI. Please retry.');
        }

        flushRegen();
      } catch (err) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        const errorText =
          err instanceof Error ? err.message : 'Retry failed. Please try again.';
        replaceMessageInConversation(convId, assistantMessageId, (prev) => ({
          ...prev,
          error: errorText,
        }));
      } finally {
        inFlightRef.current = false;
        setStreamingMessageId(null);
        setIsGenerating(false);
      }
    },
    [
      activeConversation,
      activeLanguage,
      preferences.responseStyle,
      replaceMessageInConversation,
      speech,
    ]
  );

  const handleToggleMic = useCallback(() => {
    if (mic.isListening) {
      mic.stopListening();
      return;
    }

    const langOption = getLanguageOption(activeLanguage);
    const recognitionLang =
      activeLanguage === 'auto'
        ? typeof navigator !== 'undefined' && navigator.language
          ? navigator.language
          : 'en-US'
        : langOption.bcp47;

    mic.startListening(recognitionLang, (spokenText) => {
      setDraft((prev) => {
        const trimmedPrev = prev.trimEnd();
        return trimmedPrev ? `${trimmedPrev} ${spokenText}` : spokenText;
      });
    });
  }, [activeLanguage, mic]);

  const handleNewChat = useCallback(() => {
    speech.stop();
    setBootSequenceMessageId(null);
    startNewChat();
  }, [speech, startNewChat]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      speech.stop();
      setBootSequenceMessageId(null);
      selectConversation(id);
    },
    [selectConversation, speech]
  );

  const messages = activeConversation?.messages ?? [];
  const currentLangOption = getLanguageOption(activeLanguage);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-slate-50 dark:bg-[#05090E] text-slate-900 dark:text-slate-100">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        isOpenMobile={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onRenameConversation={renameConversation}
        onDeleteConversation={(id) => {
          if (activeConversationId === id) {
            speech.stop();
          }
          deleteConversation(id);
        }}
        onRequestClearHistory={() => setConfirmClearOpen(true)}
        onOpenSettings={(tab) => setSettingsModal({ open: true, tab })}
      />

      {/* Center Command Viewport */}
      <div className="flex min-w-0 flex-1 flex-col h-full doom-grid-bg">
        {/* Clean Tactical Top Header Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 dark:border-cyan-500/20 bg-white/85 dark:bg-[#070C12]/90 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-cyan-950/40"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <h1 className="font-display text-sm sm:text-base font-bold tracking-wide text-slate-900 dark:text-white truncate">
                {activeConversation ? activeConversation.title : 'DOOM AI'}
              </h1>
              <span
                className="hidden sm:inline text-slate-300 dark:text-cyan-500/40"
                aria-hidden="true"
              >
                ·
              </span>
              <span className="hidden sm:inline font-mono text-xs text-slate-500 dark:text-cyan-400/80 whitespace-nowrap">
                {currentLangOption.id === 'auto'
                  ? 'AUTO-DETECT'
                  : currentLangOption.name.toUpperCase()}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setInspectorVisible((v) => !v)}
              aria-label={inspectorVisible ? 'Hide command panel' : 'Show command panel'}
              className="hidden xl:inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-[#0B1219] px-3 text-xs font-medium text-slate-700 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-cyan-950/40 transition-colors whitespace-nowrap shrink-0"
            >
              <PanelRight className="h-3.5 w-3.5" />
              <span>HUD</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                preferences.theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-[#0B1219] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-cyan-950/40 transition-colors whitespace-nowrap shrink-0"
            >
              {preferences.theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-cyan-600" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Chat Viewport */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="relative flex-1 overflow-y-auto polyglot-scroll"
        >
          {messages.length === 0 ? (
            <WelcomeScreen
              selectedLanguage={activeLanguage}
              onChangeLanguage={(langId) =>
                updateConversationLanguage(activeConversationId, langId)
              }
              onSelectPrompt={(prompt) => handleSendMessage(prompt)}
            />
          ) : (
            <div className="mx-auto w-full max-w-4xl space-y-5 px-3 sm:px-6 py-6">
              {messages.map((msg, idx) => {
                const isLastAssistant =
                  msg.role === 'assistant' && idx === messages.length - 1;
                const speechActive = speech.activeMessageId === msg.id;
                const playBootSequence = bootSequenceMessageId === msg.id;

                return (
                  <MessageItem
                    key={msg.role === 'assistant' ? `${msg.id}_${msg.timestamp}` : msg.id}
                    message={msg}
                    isLastAssistant={isLastAssistant}
                    playBootSequence={playBootSequence}
                    isGenerating={isGenerating}
                    speechActive={speechActive}
                    speechStatus={speech.status}
                    speechRate={speech.rate}
                    speechProgress={speech.progress}
                    activeVoiceName={speech.activeVoiceName}
                    voiceNotice={speech.voiceNotice}
                    speechSupported={speech.isSupported}
                    onSpeak={() =>
                      speech.play(
                        msg.id,
                        msg.content,
                        msg.responseLanguageCode || 'en-US',
                        msg.responseLanguageName || 'English'
                      )
                    }
                    onPauseSpeech={speech.pause}
                    onResumeSpeech={speech.resume}
                    onStopSpeech={speech.stop}
                    onReplaySpeech={speech.replay}
                    onChangeSpeechSpeed={handleChangeSpeechSpeed}
                    onRegenerate={() => handleRegenerateOrRetry(msg.id)}
                    onRetryFailed={() => handleRegenerateOrRetry(msg.id)}
                    onFeedback={(fb) => {
                      if (activeConversation) {
                        setMessageFeedback(activeConversation.id, msg.id, fb);
                      }
                    }}
                  />
                );
              })}

              {/* Typing indicator before first streamed token arrives */}
              {isGenerating &&
                (!streamingMessageId ||
                  !messages.some((m) => m.id === streamingMessageId)) && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border border-slate-200 dark:border-cyan-500/20 bg-white dark:bg-[#0B1219] p-4 shadow-xs"
                  >
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-display font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                        DOOM AI
                      </span>
                      <div className="flex items-center gap-1" aria-label="DOOM AI is typing">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 animate-bounce [animation-delay:-0.3s]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:-0.15s]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce" />
                      </div>
                    </div>
                  </motion.div>
                )}

              <div ref={bottomAnchorRef} className="h-2" />
            </div>
          )}

          {showScrollBottom && messages.length > 0 && (
            <div className="sticky bottom-3 flex justify-center pointer-events-none">
              <button
                type="button"
                onClick={() => scrollToBottom('smooth')}
                aria-label="Scroll to latest message"
                className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-cyan-500/30 bg-white/95 dark:bg-[#0B1219]/95 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-cyan-300 shadow-md hover:bg-slate-50 dark:hover:bg-cyan-950/60"
              >
                <ArrowDown className="h-3.5 w-3.5" />
                <span>Latest</span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom Chat Input */}
        <ChatInput
          value={draft}
          onChange={setDraft}
          onSend={() => handleSendMessage()}
          isLoading={isGenerating}
          selectedLanguage={activeLanguage}
          onChangeLanguage={(langId) =>
            updateConversationLanguage(activeConversationId, langId)
          }
          micSupported={mic.isSupported}
          isListening={mic.isListening}
          interimText={mic.interimText}
          micError={mic.error}
          onToggleMic={handleToggleMic}
          onClearMicError={mic.clearError}
        />
      </div>

      {/* Right Tactical HUD Inspector (Desktop XL) */}
      {inspectorVisible && (
        <HudInspector
          selectedLanguage={activeLanguage}
          onChangeLanguage={(langId) =>
            updateConversationLanguage(activeConversationId, langId)
          }
          speechSpeed={preferences.speechSpeed}
          onChangeSpeechSpeed={handleChangeSpeechSpeed}
          voiceProfile={preferences.voiceProfile}
          onChangeVoiceProfile={(voiceProfile) => {
            speech.stop();
            updatePreferences({ voiceProfile });
          }}
          onPreviewJarvisVoice={handlePreviewJarvisVoice}
          responseStyle={preferences.responseStyle}
          onChangeResponseStyle={(style) =>
            updatePreferences({ responseStyle: style })
          }
          messageCount={messages.length}
        />
      )}

      {/* Modals */}
      <SettingsModal
        isOpen={settingsModal.open}
        activeTab={settingsModal.tab}
        onChangeTab={(tab) => setSettingsModal((prev) => ({ ...prev, tab }))}
        onClose={() => setSettingsModal((prev) => ({ ...prev, open: false }))}
        preferences={preferences}
        onUpdatePreferences={(patch) => {
          updatePreferences(patch);
          if (patch.speechSpeed) {
            speech.changeSpeed(patch.speechSpeed);
          }
          if (patch.voiceProfile) {
            speech.stop();
          }
        }}
        onPreviewJarvisVoice={handlePreviewJarvisVoice}
        onRequestClearHistory={() => {
          setSettingsModal((prev) => ({ ...prev, open: false }));
          setConfirmClearOpen(true);
        }}
      />

      <ConfirmModal
        isOpen={confirmClearOpen}
        title="Clear chat history?"
        message="This will permanently remove all saved conversations from this browser. Your language and theme preferences will stay intact."
        confirmLabel="Clear History"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          speech.stop();
          clearAllHistory();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DoomAiWorkspace />
    </ErrorBoundary>
  );
}
