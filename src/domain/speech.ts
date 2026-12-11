import { AUDIO_DATA } from '../data/audio.generated';

export interface SpeechService {
  canSpeak(contentId?: string): boolean;
  speak(contentId: string, rate?: number): boolean;
}

export function createSpeechService(): SpeechService {
  let player: HTMLAudioElement | undefined;

  return {
    canSpeak(contentId) {
      return Boolean(contentId && AUDIO_DATA[contentId]);
    },
    speak(contentId, rate = 1) {
      const source = AUDIO_DATA[contentId];
      if (!source || typeof Audio === 'undefined') return false;
      player?.pause();
      player = new Audio(source);
      player.playbackRate = rate;
      void player.play().catch(() => undefined);
      return true;
    },
  };
}
