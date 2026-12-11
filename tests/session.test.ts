import { describe, expect, it } from 'vitest';
import {
  createDailySession,
  createMemoryCards,
  createTypingSession,
  isTypingAnswerCorrect,
} from '../src/domain/session';
import { AUDIO_DATA } from '../src/data/audio.generated';
import { WORD_MNEMONICS } from '../src/data/mnemonics';

const options = {
  now: new Date('2026-12-11T12:00:00+08:00'),
  seed: 42,
  preferredGroupId: 'introduction' as const,
  dueContentIds: ['word-1'],
};

describe('daily mixed session', () => {
  it('creates eight deterministic questions', () => {
    const first = createDailySession(options);
    const second = createDailySession(options);

    expect(first).toHaveLength(8);
    expect(first).toEqual(second);
  });

  it('uses at least three question types', () => {
    const questions = createDailySession(options);
    expect(new Set(questions.map((question) => question.type)).size).toBeGreaterThanOrEqual(3);
    expect(questions.some((question) => question.type === 'typing')).toBe(true);
  });

  it('does not repeat a word within one session', () => {
    const questions = createDailySession(options);
    const wordIds = questions.flatMap((question) => question.contentIds);
    expect(new Set(wordIds).size).toBe(wordIds.length);
  });

  it('has one unambiguous answer and unique choice labels', () => {
    const questions = createDailySession(options);

    for (const question of questions) {
      if (question.type === 'typing') {
        expect(question.choices).toHaveLength(0);
        expect(question.answerText?.length).toBeGreaterThan(0);
        continue;
      }
      expect(question.choices).toHaveLength(4);
      expect(question.choices.filter((choice) => choice.id === question.answerId)).toHaveLength(1);
      expect(new Set(question.choices.map((choice) => choice.label)).size).toBe(
        question.choices.length,
      );
    }
  });

  it('brings due preferred-group content into the session', () => {
    const questions = createDailySession(options);
    expect(questions.some((question) => question.contentIds.includes(1))).toBe(true);
  });

  it('can build sessions for every recipe group', () => {
    for (const groupId of ['introduction', 'city', 'weekend', 'dates'] as const) {
      const questions = createDailySession({
        now: options.now,
        seed: 7,
        preferredGroupId: groupId,
        dueContentIds: [],
      });
      expect(questions).toHaveLength(8);
      expect(
        questions.every(
          (question) =>
            question.type === 'typing' || question.choices.length === 4,
        ),
      ).toBe(true);
    }
  });

  it('creates a six-question Chinese-to-Japanese writing session', () => {
    const questions = createTypingSession({
      now: options.now,
      seed: 12,
      dueContentIds: [],
    });

    expect(questions).toHaveLength(6);
    expect(questions.every((question) => question.type === 'typing')).toBe(true);
    expect(questions.every((question) => question.answerText)).toBe(true);
    expect(
      questions.some((question) => question.answerId.startsWith('sentence-')),
    ).toBe(true);
  });

  it('accepts equivalent optional and punctuation variants', () => {
    expect(isTypingAnswerCorrect('お名前。', '（お）名前')).toBe(true);
    expect(isTypingAnswerCorrect('名前', '（お）名前')).toBe(true);
    expect(isTypingAnswerCorrect('よん', '四')).toBe(true);
    expect(isTypingAnswerCorrect(' し ', '四')).toBe(true);
    expect(isTypingAnswerCorrect('ご', '四')).toBe(false);
  });

  it('builds three unique keyword-and-retrieval memory cards', () => {
    const questions = createDailySession(options);
    const cards = createMemoryCards(questions, 3);

    expect(cards).toHaveLength(3);
    expect(new Set(cards.map((card) => card.wordId)).size).toBe(3);
    expect(cards.every((card) => card.mnemonic.length > 4)).toBe(true);
    expect(cards.every((card) => AUDIO_DATA[card.wordId])).toBe(true);
  });

  it('has a mnemonic and pronunciation asset for every word', () => {
    expect(Object.keys(WORD_MNEMONICS)).toHaveLength(70);
    expect(
      Array.from({ length: 70 }, (_, index) => `word-${index + 1}`).every(
        (id) => Boolean(WORD_MNEMONICS[id]) && Boolean(AUDIO_DATA[id]),
      ),
    ).toBe(true);
    expect(
      Array.from({ length: 10 }, (_, index) => `sentence-${index + 1}`).every(
        (id) => Boolean(AUDIO_DATA[id]),
      ),
    ).toBe(true);
  });
});
