import './styles.css';
import { createSpeechService } from './domain/speech';
import { createApp } from './ui/app';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing #app root');

createApp(root, {
  speech: createSpeechService(),
});
