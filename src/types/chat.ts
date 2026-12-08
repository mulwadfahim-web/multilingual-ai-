export type ThemeMode = 'light' | 'dark';
export type ResponseStyle = 'concise' | 'balanced' | 'detailed';
export type SpeechSpeed = 0.75 | 1 | 1.25 | 1.5;
export type VoiceProfile = 'jarvis' | 'jarvis-instant' | 'standard';
export type FeedbackState = 'up' | 'down' | null;

export interface LanguageOption {
  id: string;
  name: string;
  nativeName: string;
  bcp47: string;
  isRtl: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  detectedUserLanguage?: string;
  responseLanguageName?: string;
  responseLanguageCode?: string;
  isRtl?: boolean;
  feedback?: FeedbackState;
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  targetLanguage: string;
  messages: ChatMessage[];
}

export interface UserPreferences {
  theme: ThemeMode;
  preferredLanguage: string;
  speechSpeed: SpeechSpeed;
  voiceProfile: VoiceProfile;
  responseStyle: ResponseStyle;
  saveHistoryLocally: boolean;
}

export const SPEECH_SPEEDS: SpeechSpeed[] = [0.75, 1, 1.25, 1.5];

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { id: 'auto', name: 'Auto-Detect', nativeName: 'Smart Language Detection', bcp47: 'en-US', isRtl: false },
  { id: 'English', name: 'English', nativeName: 'English', bcp47: 'en-US', isRtl: false },
  { id: 'Hindi', name: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN', isRtl: false },
  { id: 'Urdu', name: 'Urdu', nativeName: 'اردو', bcp47: 'ur-PK', isRtl: true },
  { id: 'Kannada', name: 'Kannada', nativeName: 'ಕನ್ನಡ', bcp47: 'kn-IN', isRtl: false },
  { id: 'Arabic', name: 'Arabic', nativeName: 'العربية', bcp47: 'ar-SA', isRtl: true },
  { id: 'Spanish', name: 'Spanish', nativeName: 'Español', bcp47: 'es-ES', isRtl: false },
  { id: 'French', name: 'French', nativeName: 'Français', bcp47: 'fr-FR', isRtl: false },
  { id: 'German', name: 'German', nativeName: 'Deutsch', bcp47: 'de-DE', isRtl: false },
  { id: 'Japanese', name: 'Japanese', nativeName: '日本語', bcp47: 'ja-JP', isRtl: false },
  { id: 'Korean', name: 'Korean', nativeName: '한국어', bcp47: 'ko-KR', isRtl: false },
  { id: 'Chinese', name: 'Chinese', nativeName: '中文', bcp47: 'zh-CN', isRtl: false },
  { id: 'Bengali', name: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-IN', isRtl: false },
  { id: 'Tamil', name: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN', isRtl: false },
  { id: 'Telugu', name: 'Telugu', nativeName: 'తెలుగు', bcp47: 'te-IN', isRtl: false },
  { id: 'Malayalam', name: 'Malayalam', nativeName: 'മലയാളം', bcp47: 'ml-IN', isRtl: false },
  { id: 'Marathi', name: 'Marathi', nativeName: 'मराठी', bcp47: 'mr-IN', isRtl: false },
  { id: 'Portuguese', name: 'Portuguese', nativeName: 'Português', bcp47: 'pt-BR', isRtl: false },
  { id: 'Russian', name: 'Russian', nativeName: 'Русский', bcp47: 'ru-RU', isRtl: false },
  { id: 'Italian', name: 'Italian', nativeName: 'Italiano', bcp47: 'it-IT', isRtl: false },
  { id: 'Turkish', name: 'Turkish', nativeName: 'Türkçe', bcp47: 'tr-TR', isRtl: false },
  { id: 'Persian', name: 'Persian', nativeName: 'فارسی', bcp47: 'fa-IR', isRtl: true },
  { id: 'Indonesian', name: 'Indonesian', nativeName: 'Bahasa Indonesia', bcp47: 'id-ID', isRtl: false },
  { id: 'Vietnamese', name: 'Vietnamese', nativeName: 'Tiếng Việt', bcp47: 'vi-VN', isRtl: false },
  { id: 'Thai', name: 'Thai', nativeName: 'ไทย', bcp47: 'th-TH', isRtl: false },
];

export function getLanguageOption(id: string): LanguageOption {
  return SUPPORTED_LANGUAGES.find((lang) => lang.id === id) ?? SUPPORTED_LANGUAGES[0];
}

export function detectRtlText(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0590-\u05FF]/.test(text);
}
