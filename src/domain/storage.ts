import {
  createInitialProgress,
  type ProgressState,
} from './progress';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isProgressState(value: unknown): value is ProgressState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<ProgressState>;
  return (
    candidate.version === 2 &&
    typeof candidate.cards === 'object' &&
    candidate.cards !== null &&
    typeof candidate.groupSessions === 'object' &&
    candidate.groupSessions !== null &&
    typeof candidate.groupTypes === 'object' &&
    candidate.groupTypes !== null &&
    typeof candidate.totalReviews === 'number'
  );
}

function migrateVersionOne(value: unknown): ProgressState | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const legacy = value as {
    version?: number;
    cards?: Record<string, { lastRating?: string; [key: string]: unknown }>;
    totalReviews?: number;
    lastPlayedAt?: string;
  };
  if (legacy.version !== 1 || !legacy.cards) return undefined;

  const migrated = createInitialProgress();
  migrated.cards = Object.fromEntries(
    Object.entries(legacy.cards).map(([key, card]) => [
      key,
      {
        ...card,
        correctReviews: card.lastRating === 'good' ? 1 : 0,
      },
    ]),
  ) as ProgressState['cards'];
  migrated.totalReviews = legacy.totalReviews ?? 0;
  migrated.lastPlayedAt = legacy.lastPlayedAt;
  return migrated;
}

export function loadProgress(
  storage: StorageLike,
  key: string,
): ProgressState {
  try {
    const serialized = storage.getItem(key);
    if (!serialized) return createInitialProgress();
    const parsed: unknown = JSON.parse(serialized);
    if (isProgressState(parsed)) return parsed;
    return migrateVersionOne(parsed) ?? createInitialProgress();
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(
  storage: StorageLike,
  key: string,
  state: ProgressState,
): void {
  storage.setItem(key, JSON.stringify(state));
}
