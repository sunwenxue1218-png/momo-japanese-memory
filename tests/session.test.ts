import { describe, expect, it } from 'vitest';
import {
  createLearningSequence,
  createMemoryCards,
  createSentenceMemoryCards,
  createSentenceSequence,
  createTypingSession,
  isTypingAnswerCorrect,
} from '../src/domain/session';
import { AUDIO_DATA } from '../src/data/audio.generated';
import { WORD_MNEMONICS } from '../src/data/mnemonics';
import { WORD_ENTRIES, getWordsForGroup } from '../src/data/content';

const options = {
  seed: 42,
  words: WORD_ENTRIES,
};

describe('continuous ordered learning sequence', () => {
  it('creates deterministic questions in source order', () => {
    const first = createLearningSequence(options);
    const second = createLearningSequence(options);

    expect(first).toHaveLength(70);
    expect(first).toEqual(second);
  });

  it('uses at least four question types', () => {
    const questions = createLearningSequence(options);
    expect(new Set(questions.map((question) => question.type)).size).toBeGreaterThanOrEqual(4);
    expect(questions.some((question) => question.type === 'typing')).toBe(true);
  });

  it('cycles valid question types across the full sequence', () => {
    const questions = createLearningSequence(options);
    const validTypes = new Set(['ja-to-cn', 'cn-to-ja', 'kana', 'typing', 'audio']);
    expect(questions).toHaveLength(70);
    expect(questions.every((question) => validTypes.has(question.type))).toBe(true);
    expect(new Set(questions.map((question) => question.type))).toEqual(validTypes);
  });

  it('covers every word exactly once in order', () => {
    const questions = createLearningSequence(options);
    const wordIds = questions.flatMap((question) => question.contentIds);
    expect(new Set(wordIds).size).toBe(wordIds.length);
    expect(wordIds.sort((left, right) => left - right)).toEqual(
      Array.from({ length: 70 }, (_, index) => index + 1),
    );
    expect(questions.map((question) => question.contentIds[0])).toEqual(
      Array.from({ length: 70 }, (_, index) => index + 1),
    );
  });

  it('has one unambiguous answer and unique choice labels', () => {
    const questions = createLearningSequence(options);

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

  it('can build a chosen-topic sequence without changing word order', () => {
    for (const groupId of ['group-1', 'group-2', 'group-3', 'group-4', 'group-5', 'group-6', 'group-7'] as const) {
      const words = getWordsForGroup(groupId);
      const questions = createLearningSequence({ seed: 7, words });
      expect(questions).toHaveLength(10);
      expect(questions.map((question) => question.contentIds[0])).toEqual(
        words.map((word) => word.number),
      );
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
      now: new Date('2026-12-11T12:00:00+08:00'),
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

  it('builds unique keyword-and-retrieval memory cards', () => {
    const questions = createLearningSequence(options);
    const cards = createMemoryCards(questions, 10);

    expect(cards).toHaveLength(10);
    expect(new Set(cards.map((card) => card.wordId)).size).toBe(10);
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

  it('covers all ten PDF sentences with learning and writing questions', () => {
    const questions = createSentenceSequence({ seed: 21 });
    expect(questions).toHaveLength(10);
    expect(questions.map((question) => question.answerId)).toEqual(
      Array.from({ length: 10 }, (_, index) => `sentence-${index + 1}`),
    );
    expect(new Set(questions.map((question) => question.type))).toEqual(
      new Set(['sentence', 'typing']),
    );
  });

  it('creates listen-read-say cards for every PDF sentence', () => {
    const questions = createSentenceSequence({ seed: 21 });
    const cards = createSentenceMemoryCards(questions);
    expect(cards).toHaveLength(10);
    expect(cards.every((card) => card.reading.length > 0)).toBe(true);
    expect(cards.every((card) => AUDIO_DATA[card.sentenceId])).toBe(true);
  });
});
