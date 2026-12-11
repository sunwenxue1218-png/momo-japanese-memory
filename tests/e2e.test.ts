import { beforeEach, describe, expect, it } from 'vitest';
import { SENTENCE_ENTRIES, WORD_ENTRIES } from '../src/data/content';
import {
  createLearningSequence,
  createTypingSession,
} from '../src/domain/session';
import { createApp, type AppDependencies } from '../src/ui/app';

class MemoryStorage {
  private values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

function createDependencies(storage = new MemoryStorage()): AppDependencies {
  return {
    storage,
    speech: {
      canSpeak: () => false,
      speak: () => false,
    },
    now: () => new Date('2026-12-11T12:00:00+08:00'),
    seed: () => 42,
  };
}

function clickButtonByText(root: HTMLElement, text: string): void {
  const button = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (candidate) => candidate.textContent?.includes(text),
  );
  if (!button) throw new Error(`Button not found: ${text}`);
  button.click();
}

function answerCurrentQuestion(root: HTMLElement): void {
  const typingInput = root.querySelector<HTMLInputElement>('.typing-input');
  if (typingInput) {
    const contentKey = typingInput.dataset.contentKey;
    const word = WORD_ENTRIES.find((entry) => entry.id === contentKey);
    const sentence = SENTENCE_ENTRIES.find((entry) => entry.id === contentKey);
    const answer = word?.japanese ?? sentence?.japanese;
    if (!answer) throw new Error(`Missing typing answer for ${contentKey}`);
    typingInput.value = answer;
    typingInput.dispatchEvent(new Event('input', { bubbles: true }));
    clickButtonByText(root, '检查答案');
    if (root.textContent?.includes('写对了')) return;
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const choices = [
      ...root.querySelectorAll<HTMLButtonElement>('.choice-button'),
    ].filter((button) => !button.disabled);
    if (choices.length === 0) break;
    choices[0].click();
    if (root.textContent?.includes('答对了')) return;
  }
  throw new Error('Could not answer current question');
}

describe('kitchen browser flow', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('learns one word at a time and continues without a fixed limit', () => {
    const root = document.createElement('div');
    document.body.append(root);
    createApp(root, createDependencies());

    expect(root.textContent).toContain('MOMO 日语记忆所');
    expect(root.textContent).toContain('不限数量');
    expect(root.textContent).toContain('练习中译日');

    clickButtonByText(root, '按顺序学习');
    expect(root.querySelector('[data-screen="study"]')).not.toBeNull();
    clickButtonByText(root, '开始回忆');
    expect(root.querySelector('[data-screen="practice"]')).not.toBeNull();
    expect(root.querySelectorAll('.choice-button')).toHaveLength(4);

    const firstQuestion = createLearningSequence({
      seed: 43,
      words: WORD_ENTRIES,
    })[0];
    const wrongChoice = firstQuestion.choices.find(
      (choice) => choice.id !== firstQuestion.answerId,
    );
    if (!wrongChoice) throw new Error('Expected a wrong choice');
    root
      .querySelector<HTMLButtonElement>(
        `[data-choice-id="${wrongChoice.id}"]`,
      )
      ?.click();
    expect(root.textContent).toContain('差一点，再看这里');
    expect(root.querySelector('[data-screen="practice"]')).not.toBeNull();

    answerCurrentQuestion(root);
    clickButtonByText(root, '继续下一个词');
    expect(root.querySelector('[data-screen="study"]')).not.toBeNull();
    expect(root.textContent).toContain('02');
  });

  it('offers a dedicated Chinese-to-Japanese writing mode', () => {
    const root = document.createElement('div');
    document.body.append(root);
    createApp(root, createDependencies());

    clickButtonByText(root, '练习中译日');

    expect(root.querySelector('[data-screen="practice"]')).not.toBeNull();
    expect(root.querySelector('.typing-input')).not.toBeNull();
    expect(root.textContent).toContain('写出对应的日语');
  });

  it('preserves a wrong Japanese input and shows a reading hint', () => {
    const root = document.createElement('div');
    document.body.append(root);
    createApp(root, createDependencies());

    clickButtonByText(root, '练习中译日');
    const question = createTypingSession({
      now: new Date('2026-12-11T12:00:00+08:00'),
      seed: 43,
      dueContentIds: [],
    })[0];
    const input = root.querySelector<HTMLInputElement>('.typing-input');
    if (!input) throw new Error('Typing input missing');
    input.value = 'ちがう';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    clickButtonByText(root, '检查答案');

    expect(root.textContent).toContain('差一点，再看这里');
    expect(root.textContent).toContain('读音提示');
    expect(
      root.querySelector<HTMLInputElement>('.typing-input')?.value,
    ).toBe('ちがう');
    expect(question.answerText).toBeTruthy();
  });

  it('checks a correct Japanese answer with Enter', () => {
    const root = document.createElement('div');
    document.body.append(root);
    createApp(root, createDependencies());

    clickButtonByText(root, '练习中译日');
    const input = root.querySelector<HTMLInputElement>('.typing-input');
    if (!input) throw new Error('Typing input missing');
    const contentKey = input.dataset.contentKey;
    const answer =
      WORD_ENTRIES.find((entry) => entry.id === contentKey)?.japanese ??
      SENTENCE_ENTRIES.find((entry) => entry.id === contentKey)?.japanese;
    if (!answer) throw new Error(`Missing answer for ${contentKey}`);

    input.value = answer;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );

    expect(root.textContent).toContain('写对了');
  });

  it('keeps the home screen usable when stored data is malformed', () => {
    const storage = new MemoryStorage();
    storage.setItem('ichiichi-progress-v1', '{bad json');
    const root = document.createElement('div');
    document.body.append(root);

    createApp(root, createDependencies(storage));

    expect(root.textContent).toContain('MOMO 日语记忆所');
    expect(root.textContent).toContain('按顺序学习');
  });

  it('shows keyword-rich memory cards before immediate retrieval', () => {
    const root = document.createElement('div');
    document.body.append(root);
    createApp(root, createDependencies());

    clickButtonByText(root, '按顺序学习');

    expect(root.querySelector('[data-screen="study"]')).not.toBeNull();
    expect(root.textContent).toContain('记忆钩子');
    expect(root.querySelector('.memory-card')).not.toBeNull();

    clickButtonByText(root, '开始回忆');

    expect(root.querySelector('[data-screen="practice"]')).not.toBeNull();
  });

  it('plays a bundled audio asset instead of relying on system speech', () => {
    const spoken: string[] = [];
    const root = document.createElement('div');
    document.body.append(root);
    createApp(root, {
      ...createDependencies(),
      speech: {
        canSpeak: () => true,
        speak: (contentId) => {
          spoken.push(contentId);
          return true;
        },
      },
    });

    clickButtonByText(root, '按顺序学习');
    root.querySelector<HTMLElement>('[data-action="speak"]')?.click();

    expect(spoken.length).toBeGreaterThan(0);
    expect(spoken[0]).toMatch(/^word-/);
  });

  it('lets the learner choose a topic without locking other topics', () => {
    const root = document.createElement('div');
    document.body.append(root);
    createApp(root, createDependencies());

    clickButtonByText(root, '日期');
    expect(root.querySelector('[data-screen="study"]')).not.toBeNull();
    expect(root.textContent).toContain('日期');
    clickButtonByText(root, '开始回忆');
    expect(root.querySelector('[data-screen="practice"]')).not.toBeNull();
    expect(root.textContent).toContain('一');
  });

  it('studies all ten PDF sentences with reading, meaning and writing', () => {
    const root = document.createElement('div');
    document.body.append(root);
    createApp(root, createDependencies());

    clickButtonByText(root, '学习 10 个短句');
    expect(root.querySelector('[data-screen="study"]')).not.toBeNull();
    expect(root.textContent).toContain('短句学习');
    expect(root.querySelector('.sentence-memory-card')).not.toBeNull();

    for (let index = 0; index < 10; index += 1) {
      clickButtonByText(root, '开始回忆');
      answerCurrentQuestion(root);
      clickButtonByText(root, index === 9 ? '完成本轮' : '继续');
    }

    expect(root.querySelector('[data-screen="summary"]')).not.toBeNull();
    expect(root.textContent).toContain('短句学习完成');
  });
});
