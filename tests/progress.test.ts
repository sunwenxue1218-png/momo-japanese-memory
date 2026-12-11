import { describe, expect, it } from 'vitest';
import {
  createInitialProgress,
  getDueContentKeys,
  getGroupProgress,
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

  it('unlocks a recipe after two sessions with different question types', () => {
    let state = recordSession(
      createInitialProgress(),
      'introduction',
      ['ja-to-cn', 'kana'],
      now,
    );
    expect(getGroupProgress(state, 'introduction').unlocked).toBe(false);

    state = recordSession(
      state,
      'introduction',
      ['cn-to-ja', 'ja-to-cn'],
      now,
    );
    expect(getGroupProgress(state, 'introduction')).toMatchObject({
      sessions: 2,
      unlocked: true,
    });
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

  it('resets every progress field', () => {
    const changed = recordSession(
      createInitialProgress(),
      'city',
      ['audio'],
      now,
    );
    expect(resetProgress()).toEqual(createInitialProgress());
    expect(changed.groupSessions.city).toBe(1);
  });
});
