import { useCallback, useEffect, useState } from 'react';
import type {
  ChatMessage,
  Conversation,
  FeedbackState,
  ResponseStyle,
  SpeechSpeed,
  ThemeMode,
  UserPreferences,
} from '../types/chat';

const PREFS_STORAGE_KEY = 'doom_ai_preferences_v1';
const THEME_STORAGE_KEY = 'doom_ai_theme';
const CONVERSATIONS_STORAGE_KEY = 'doom_ai_conversations_v1';

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  preferredLanguage: 'auto',
  speechSpeed: 1,
  voiceProfile: 'jarvis',
  responseStyle: 'balanced',
  saveHistoryLocally: true,
};

function readStoredPreferences(): UserPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    const themeRaw = window.localStorage.getItem(THEME_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<UserPreferences>) : {};

    const theme: ThemeMode =
      parsed.theme === 'dark' || parsed.theme === 'light'
        ? parsed.theme
        : themeRaw === 'dark' || themeRaw === 'light'
          ? themeRaw
          : DEFAULT_PREFERENCES.theme;

    const speechSpeed: SpeechSpeed =
      parsed.speechSpeed === 0.75 ||
      parsed.speechSpeed === 1 ||
      parsed.speechSpeed === 1.25 ||
      parsed.speechSpeed === 1.5
        ? parsed.speechSpeed
        : 1;

    const responseStyle: ResponseStyle =
      parsed.responseStyle === 'concise' ||
      parsed.responseStyle === 'balanced' ||
      parsed.responseStyle === 'detailed'
        ? parsed.responseStyle
        : 'balanced';

    const voiceProfile =
      parsed.voiceProfile === 'standard' || parsed.voiceProfile === 'jarvis-instant'
        ? parsed.voiceProfile
        : 'jarvis';

    return {
      theme,
      preferredLanguage:
        typeof parsed.preferredLanguage === 'string' && parsed.preferredLanguage.trim()
          ? parsed.preferredLanguage
          : 'auto',
      speechSpeed,
      voiceProfile,
      responseStyle,
      saveHistoryLocally:
        typeof parsed.saveHistoryLocally === 'boolean' ? parsed.saveHistoryLocally : true,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function readStoredConversations(enabled: boolean): Conversation[] {
  if (typeof window === 'undefined' || !enabled) return [];
  try {
    const raw = window.localStorage.getItem(CONVERSATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is Conversation =>
        Boolean(c) &&
        typeof c === 'object' &&
        typeof (c as Conversation).id === 'string' &&
        Array.isArray((c as Conversation).messages)
    );
  } catch {
    return [];
  }
}

export function createNewConversation(targetLanguage: string): Conversation {
  const now = Date.now();
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `conv_${now}_${Math.random().toString(36).slice(2, 9)}`;
  return {
    id,
    title: 'New Conversation',
    createdAt: now,
    updatedAt: now,
    targetLanguage,
    messages: [],
  };
}

export function deriveConversationTitle(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return 'New Conversation';
  return normalized.length > 42 ? `${normalized.slice(0, 42).trim()}…` : normalized;
}

export function usePolyglotStore() {
  const [preferences, setPreferences] = useState<UserPreferences>(() => readStoredPreferences());
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const prefs = readStoredPreferences();
    return readStoredConversations(prefs.saveHistoryLocally);
  });
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const prefs = readStoredPreferences();
    const loaded = readStoredConversations(prefs.saveHistoryLocally);
    return loaded.length > 0 ? loaded[0].id : null;
  });

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preferences.theme);
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }
  }, [preferences]);

  // Persist or purge conversations (debounced to avoid blocking token streaming)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (preferences.saveHistoryLocally) {
          window.localStorage.setItem(
            CONVERSATIONS_STORAGE_KEY,
            JSON.stringify(conversations)
          );
        } else {
          window.localStorage.removeItem(CONVERSATIONS_STORAGE_KEY);
        }
      } catch {
        // Ignore storage quota errors
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [conversations, preferences.saveHistoryLocally]);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPreferences((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const startNewChat = useCallback(() => {
    setActiveConversationId(null);
  }, []);

  const selectConversation = useCallback((id: string) => {
    setActiveConversationId(id);
  }, []);

  const renameConversation = useCallback((id: string, nextTitle: string) => {
    const cleaned = nextTitle.trim();
    if (!cleaned) return;
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === id ? { ...conv, title: cleaned.slice(0, 80), updatedAt: Date.now() } : conv
      )
    );
  }, []);

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const filtered = prev.filter((conv) => conv.id !== id);
        if (activeConversationId === id) {
          setActiveConversationId(filtered.length > 0 ? filtered[0].id : null);
        }
        return filtered;
      });
    },
    [activeConversationId]
  );

  const clearAllHistory = useCallback(() => {
    setConversations([]);
    setActiveConversationId(null);
    try {
      window.localStorage.removeItem(CONVERSATIONS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const upsertConversationMessages = useCallback(
    (
      convId: string,
      updater: (conv: Conversation) => Conversation,
      fallbackTargetLanguage?: string
    ) => {
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === convId);
        if (!exists) {
          const fresh = createNewConversation(
            fallbackTargetLanguage ?? preferences.preferredLanguage
          );
          fresh.id = convId;
          const updated = updater(fresh);
          return [updated, ...prev];
        }
        return prev
          .map((c) => (c.id === convId ? updater(c) : c))
          .sort((a, b) => b.updatedAt - a.updatedAt);
      });
    },
    [preferences.preferredLanguage]
  );

  const setMessageFeedback = useCallback(
    (convId: string, messageId: string, feedback: FeedbackState) => {
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== convId) return conv;
          return {
            ...conv,
            messages: conv.messages.map((msg) =>
              msg.id === messageId
                ? { ...msg, feedback: msg.feedback === feedback ? null : feedback }
                : msg
            ),
          };
        })
      );
    },
    []
  );

  const updateConversationLanguage = useCallback(
    (convId: string | null, langId: string) => {
      updatePreferences({ preferredLanguage: langId });
      if (convId) {
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === convId ? { ...conv, targetLanguage: langId } : conv
          )
        );
      }
    },
    [updatePreferences]
  );

  const replaceMessageInConversation = useCallback(
    (convId: string, messageId: string, updater: (msg: ChatMessage) => ChatMessage) => {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === convId
            ? {
                ...conv,
                updatedAt: Date.now(),
                messages: conv.messages.map((m) => (m.id === messageId ? updater(m) : m)),
              }
            : conv
        )
      );
    },
    []
  );

  return {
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
  };
}
