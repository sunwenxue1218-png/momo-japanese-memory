export interface SpeechService {
  canSpeak(): boolean;
  speak(text: string): boolean;
}

function findJapaneseVoice(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | undefined {
  return voices.find((voice) => voice.lang.toLowerCase().startsWith('ja'));
}

export function createSpeechService(): SpeechService {
  const canUseSpeech =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;

  return {
    canSpeak() {
      if (!canUseSpeech) return false;
      return Boolean(findJapaneseVoice(window.speechSynthesis.getVoices()));
    },
    speak(text: string) {
      if (!canUseSpeech) return false;
      const voice = findJapaneseVoice(window.speechSynthesis.getVoices());
      if (!voice) return false;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = 'ja-JP';
      utterance.rate = 0.82;
      window.speechSynthesis.speak(utterance);
      return true;
    },
  };
}
