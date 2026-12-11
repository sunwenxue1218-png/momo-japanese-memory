import { describe, expect, it } from 'vitest';
import {
  createInitialProgress,
  getDueContentKeys,
  getGroupProgress,
  getNextLearningIndex,
  rateContent,
  recordSession,
  resetProgress,
} from '../src/domain/progress';
import {
  loadProgress,
  saveProgress,
  type StorageLike,
} from '../src/domain/storage';

class MemoryStorage implements StorageLike {
  private values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

const now = new Date('2026-12-11T12:00:00+08:00');

describe('FSRS progress', () => {
  it('schedules a first-try success as Good', () => {
    const state = rateContent(
      createInitialProgress(),
      'word-1',
      { firstAttemptCorrect: true },
      now,
    );
    const card = state.cards['word-1'];

    expect(card.lastRating).toBe('good');
    expect(new Date(card.due).getTime()).toBeGreaterThan(now.getTime());
    expect(state.totalReviews).toBe(1);
  });

  it('brings a wrong answer back as Again', () => {
    const state = rateContent(
      createInitialProgress(),
      'word-1',
      { firstAttemptCorrect: false },
      now,
    );
    const card = state.cards['word-1'];

    expect(card.lastRating).toBe('again');
    expect(card.reps).toBeGreaterThan(0);
  });

  it('revives serialized dates before another review', () => {
    const initial = rateContent(
      createInitialProgress(),
      'word-1',
      { firstAttemptCorrect: true },
      now,
    );
    const storage = new MemoryStorage();
    saveProgress(storage, 'progress', initial);

    const loaded = loadProgress(storage, 'progress');
    const reviewed = rateContent(
      loaded,
      'word-1',
      { firstAttemptCorrect: true },
      new Date('2026-12-13T12:00:00+08:00'),
    );

    expect(reviewed.cards['word-1'].reps).toBeGreaterThan(
      initial.cards['word-1'].reps,
    );
  });

  it('tracks topic mastery without locking other topics', () => {
    let state = createInitialProgress();
    for (let number = 1; number <= 9; number += 1) {
      state = rateContent(
        state,
        `word-${number}`,
        { firstAttemptCorrect: true },
        now,
      );
    }
    expect(getGroupProgress(state, 'group-1')).toMatchObject({
      mastered: false,
      masteredWords: 9,
    });
    expect(getGroupProgress(state, 'group-2').masteredWords).toBe(0);

    state = rateContent(
      state,
      'word-10',
      { firstAttemptCorrect: true },
      now,
    );
    expect(getGroupProgress(state, 'group-1')).toMatchObject({
      mastered: true,
      masteredWords: 10,
    });
    expect(getNextLearningIndex(state)).toBe(10);
  });

  it('does not master a word when answers follow a mistake', () => {
    let state = createInitialProgress();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      state = rateContent(
        state,
        'word-1',
        { firstAttemptCorrect: false },
        now,
      );
    }
    expect(getGroupProgress(state, 'group-1').masteredWords).toBe(0);
  });

  it('lists due content keys for review', () => {
    const state = rateContent(
      createInitialProgress(),
      'word-1',
      { firstAttemptCorrect: false },
      now,
    );
    expect(
      getDueContentKeys(state, new Date('2027-12-11T12:00:00+08:00')),
    ).toContain('word-1');
  });

  it('falls back safely from corrupted storage', () => {
    const storage = new MemoryStorage();
    storage.setItem('progress', '{broken json');
    expect(loadProgress(storage, 'progress')).toEqual(createInitialProgress());
  });

  it('preserves old word progress when upgrading the storage format', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'progress',
      JSON.stringify({
        version: 1,
        cards: { 'word-1': { lastRating: 'good' } },
        totalReviews: 1,
      }),
    );

    const loaded = loadProgress(storage, 'progress');

    expect(loaded.version).toBe(2);
    expect(getGroupProgress(loaded, 'group-1').masteredWords).toBe(1);
  });

  it('resets every progress field', () => {
    const changed = recordSession(
      createInitialProgress(),
      'group-2',
      ['audio'],
      now,
    );
    expect(resetProgress()).toEqual(createInitialProgress());
    expect(changed.groupSessions['group-2']).toBe(1);
  });
});
