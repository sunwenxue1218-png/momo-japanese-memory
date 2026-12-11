import {
  createEmptyCard,
  fsrs,
  Rating,
  type Card,
} from 'ts-fsrs';
import {
  RECIPE_GROUPS,
  getWordsForGroup,
  type GroupId,
} from '../data/content';
import type { QuestionType } from './session';

export interface StoredCard
  extends Omit<Card, 'due' | 'last_review'> {
  due: string;
  last_review?: string;
  lastRating: 'again' | 'good';
}

export interface ProgressState {
  version: 1;
  cards: Record<string, StoredCard>;
  groupSessions: Record<GroupId, number>;
  groupTypes: Record<GroupId, QuestionType[]>;
  totalReviews: number;
  lastPlayedAt?: string;
}

export interface GroupProgress {
  sessions: number;
  unlocked: boolean;
  practicedWords: number;
  dueWords: number;
}

const scheduler = fsrs({
  enable_fuzz: false,
  maximum_interval: 365,
});

function emptyGroupCounts(): Record<GroupId, number> {
  return {
    introduction: 0,
    city: 0,
    weekend: 0,
    dates: 0,
  };
}

function emptyGroupTypes(): Record<GroupId, QuestionType[]> {
  return {
    introduction: [],
    city: [],
    weekend: [],
    dates: [],
  };
}

export function createInitialProgress(): ProgressState {
  return {
    version: 1,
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

  return {
    ...state,
    cards: {
      ...state.cards,
      [contentKey]: storeCard(
        nextCard,
        result.firstAttemptCorrect ? 'good' : 'again',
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
  const mergedTypes = Array.from(
    new Set([...state.groupTypes[groupId], ...types]),
  );

  return {
    ...state,
    groupSessions: {
      ...state.groupSessions,
      [groupId]: state.groupSessions[groupId] + 1,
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
  const sessions = state.groupSessions[groupId];
  const types = new Set(state.groupTypes[groupId]);
  const words = getWordsForGroup(groupId);

  return {
    sessions,
    unlocked: sessions >= 2 && types.size >= 2,
    practicedWords: words.filter((word) => state.cards[word.id]?.reps > 0).length,
    dueWords: words.filter((word) => {
      const card = state.cards[word.id];
      return card ? new Date(card.due).getTime() <= now.getTime() : false;
    }).length,
  };
}

export function resetProgress(): ProgressState {
  return createInitialProgress();
}

export function getUnlockedRecipeCount(state: ProgressState): number {
  return RECIPE_GROUPS.filter(
    (group) => getGroupProgress(state, group.id).unlocked,
  ).length;
}
