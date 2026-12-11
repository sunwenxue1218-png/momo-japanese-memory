import { describe, expect, it } from 'vitest';
import {
  RECIPE_GROUPS,
  SENTENCE_ENTRIES,
  WORD_ENTRIES,
  getSentencesForGroup,
  getWordsForGroup,
} from '../src/data/content';

describe('PDF content integrity', () => {
  it('contains exactly 70 sequential word entries', () => {
    expect(WORD_ENTRIES).toHaveLength(70);
    expect(WORD_ENTRIES.map((entry) => entry.number)).toEqual(
      Array.from({ length: 70 }, (_, index) => index + 1),
    );
    expect(new Set(WORD_ENTRIES.map((entry) => entry.id)).size).toBe(70);
  });

  it('contains exactly 10 usable sentence prompts', () => {
    expect(SENTENCE_ENTRIES).toHaveLength(10);
    expect(new Set(SENTENCE_ENTRIES.map((entry) => entry.id)).size).toBe(10);
    expect(
      SENTENCE_ENTRIES.every(
        (entry) =>
          entry.chinese.trim().length > 0 &&
          entry.japanese.trim().length > 0 &&
          entry.reading.trim().length > 0,
      ),
    ).toBe(true);
  });

  it('keeps every word learnable without blank fields', () => {
    expect(
      WORD_ENTRIES.every(
        (entry) =>
          entry.japanese.trim().length > 0 &&
          entry.reading.trim().length > 0 &&
          entry.chinese.trim().length > 0,
      ),
    ).toBe(true);
  });

  it('normalizes PDF entry 52 while preserving its reading', () => {
    expect(WORD_ENTRIES[51]).toMatchObject({
      number: 52,
      japanese: '二',
      reading: 'に',
      chinese: '二',
    });
  });

  it('covers all words across seven selectable topics', () => {
    expect(RECIPE_GROUPS).toHaveLength(7);
    expect(
      RECIPE_GROUPS.every((group) => getWordsForGroup(group.id).length === 10),
    ).toBe(true);
    const coveredNumbers = RECIPE_GROUPS.flatMap((group) =>
      getWordsForGroup(group.id).map((entry) => entry.number),
    );
    expect(coveredNumbers).toEqual(
      Array.from({ length: 70 }, (_, index) => index + 1),
    );
    expect(
      RECIPE_GROUPS.reduce(
        (total, group) => total + getSentencesForGroup(group.id).length,
        0,
      ),
    ).toBe(10);
  });
});
