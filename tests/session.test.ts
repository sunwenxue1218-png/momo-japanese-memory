import { describe, expect, it } from 'vitest';
import { createDailySession } from '../src/domain/session';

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
  });

  it('does not repeat a word within one session', () => {
    const questions = createDailySession(options);
    const wordIds = questions.flatMap((question) => question.contentIds);
    expect(new Set(wordIds).size).toBe(wordIds.length);
  });

  it('has one unambiguous answer and unique choice labels', () => {
    const questions = createDailySession(options);

    for (const question of questions) {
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
      expect(questions.every((question) => question.choices.length === 4)).toBe(true);
    }
  });
});
