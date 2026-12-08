import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: ((ev: Event) => void) | null;
  onend: ((ev: Event) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function useSpeechRecognition() {
  const ctor = getSpeechRecognitionCtor();
  const isSupported = Boolean(ctor);

  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const startListening = useCallback(
    (langCode: string, onFinalTranscript: (transcript: string) => void) => {
      const Recognition = getSpeechRecognitionCtor();
      if (!Recognition) {
        setError(
          'Voice input is not supported in this browser. Try Chrome, Edge, or Safari.'
        );
        return;
      }

      if (isListening) {
        stopListening();
        return;
      }

      setError(null);
      setInterimText('');

      try {
        const recognition = new Recognition();
        recognition.lang = langCode;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setIsListening(true);
        };

        recognition.onresult = (event) => {
          let interim = '';
          let finalized = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            const transcript = result[0]?.transcript ?? '';
            if (result.isFinal) {
              finalized += transcript;
            } else {
              interim += transcript;
            }
          }

          setInterimText(interim.trim());
          if (finalized.trim()) {
            onFinalTranscript(finalized.trim());
          }
        };

        recognition.onerror = (event) => {
          if (event.error === 'aborted') {
            setIsListening(false);
            setInterimText('');
            return;
          }
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setError(
              'Microphone access was denied. Allow microphone permissions in your browser settings to use voice input.'
            );
          } else if (event.error === 'audio-capture') {
            setError('No microphone device was detected.');
          } else if (event.error === 'no-speech') {
            setError('No speech detected. Try speaking clearly closer to your microphone.');
          } else if (event.error === 'network') {
            setError('Speech recognition network error. Please check your connection.');
          } else {
            setError(`Voice input error: ${event.error}`);
          }
          setIsListening(false);
          setInterimText('');
        };

        recognition.onend = () => {
          setIsListening(false);
          setInterimText('');
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setError('Unable to start microphone recording. Check browser permissions.');
        setIsListening(false);
      }
    },
    [isListening, stopListening]
  );

  return {
    isSupported,
    isListening,
    interimText,
    error,
    startListening,
    stopListening,
    clearError,
  };
}
