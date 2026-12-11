import {
  createEmptyCard,
  fsrs,
  Rating,
  type Card,
} from 'ts-fsrs';
import {
  RECIPE_GROUPS,
  WORD_ENTRIES,
  getWordsForGroup,
  type GroupId,
} from '../data/content';
import type { QuestionType } from './session';

export interface StoredCard extends Omit<Card, 'due' | 'last_review'> {
  due: string;
  last_review?: string;
  lastRating: 'again' | 'good';
  correctReviews: number;
}

export interface ProgressState {
  version: 2;
  cards: Record<string, StoredCard>;
  groupSessions: Record<GroupId, number>;
  groupTypes: Record<GroupId, QuestionType[]>;
  totalReviews: number;
  lastPlayedAt?: string;
}

export interface GroupProgress {
  sessions: number;
  practicedWords: number;
  dueWords: number;
  masteredWords: number;
  totalWords: number;
  mastered: boolean;
}

const scheduler = fsrs({
  enable_fuzz: false,
  maximum_interval: 365,
});

const MASTERY_CORRECT_REVIEWS = 1;

function emptyGroupCounts(): Record<GroupId, number> {
  return {
    'group-1': 0,
    'group-2': 0,
    'group-3': 0,
    'group-4': 0,
    'group-5': 0,
    'group-6': 0,
    'group-7': 0,
  };
}

function emptyGroupTypes(): Record<GroupId, QuestionType[]> {
  return {
    'group-1': [],
    'group-2': [],
    'group-3': [],
    'group-4': [],
    'group-5': [],
    'group-6': [],
    'group-7': [],
  };
}

export function createInitialProgress(): ProgressState {
  return {
    version: 2,
    cards: {},
    groupSessions: emptyGroupCounts(),
    groupTypes: emptyGroupTypes(),
    totalReviews: 0,
  };
}

function reviveCard(stored: StoredCard): Card {
  return {
    due: new Date(stored.due),
    stability: stored.stability,
    difficulty: stored.difficulty,
    scheduled_days: stored.scheduled_days,
    learning_steps: stored.learning_steps,
    reps: stored.reps,
    lapses: stored.lapses,
    state: stored.state,
    last_review: stored.last_review
      ? new Date(stored.last_review)
      : undefined,
  };
}

function storeCard(
  card: Card,
  lastRating: StoredCard['lastRating'],
  correctReviews: number,
): StoredCard {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review?.toISOString(),
    lastRating,
    correctReviews,
  };
}

export function rateContent(
  state: ProgressState,
  contentKey: string,
  result: { firstAttemptCorrect: boolean },
  now: Date,
): ProgressState {
  const previous = state.cards[contentKey];
  const card = previous ? reviveCard(previous) : createEmptyCard(now);
  const rating = result.firstAttemptCorrect ? Rating.Good : Rating.Again;
  const nextCard = scheduler.next(card, now, rating).card;
  const correctReviews =
    (previous?.correctReviews ?? 0) +
    (result.firstAttemptCorrect ? 1 : 0);

  return {
    ...state,
    cards: {
      ...state.cards,
      [contentKey]: storeCard(
        nextCard,
        result.firstAttemptCorrect ? 'good' : 'again',
        correctReviews,
      ),
    },
    totalReviews: state.totalReviews + 1,
    lastPlayedAt: now.toISOString(),
  };
}

export function recordSession(
  state: ProgressState,
  groupId: GroupId,
  types: QuestionType[],
  now: Date,
): ProgressState {
  const previousTypes = state.groupTypes[groupId] ?? [];
  const mergedTypes = Array.from(new Set([...previousTypes, ...types]));

  return {
    ...state,
    groupSessions: {
      ...state.groupSessions,
      [groupId]: (state.groupSessions[groupId] ?? 0) + 1,
    },
    groupTypes: {
      ...state.groupTypes,
      [groupId]: mergedTypes,
    },
    lastPlayedAt: now.toISOString(),
  };
}

export function getDueContentKeys(
  state: ProgressState,
  now: Date,
): string[] {
  return Object.entries(state.cards)
    .filter(([, card]) => new Date(card.due).getTime() <= now.getTime())
    .map(([key]) => key);
}

export function getGroupProgress(
  state: ProgressState,
  groupId: GroupId,
  now = new Date(),
): GroupProgress {
  const words = getWordsForGroup(groupId);
  const masteredWords = words.filter(
    (word) =>
      (state.cards[word.id]?.correctReviews ?? 0) >=
      MASTERY_CORRECT_REVIEWS,
  ).length;

  return {
    sessions: state.groupSessions[groupId] ?? 0,
    practicedWords: words.filter((word) => state.cards[word.id]?.reps > 0)
      .length,
    dueWords: words.filter((word) => {
      const card = state.cards[word.id];
      return card ? new Date(card.due).getTime() <= now.getTime() : false;
    }).length,
    masteredWords,
    totalWords: words.length,
    mastered: masteredWords === words.length,
  };
}

export function getNextLearningIndex(state: ProgressState): number {
  return WORD_ENTRIES.findIndex(
    (word) =>
      (state.cards[word.id]?.correctReviews ?? 0) <
      MASTERY_CORRECT_REVIEWS,
  );
}

export function resetProgress(): ProgressState {
  return createInitialProgress();
}

export function getCompletedGroupCount(state: ProgressState): number {
  return RECIPE_GROUPS.filter(
    (group) => getGroupProgress(state, group.id).mastered,
  ).length;
}
