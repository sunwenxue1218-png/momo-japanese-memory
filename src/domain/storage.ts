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
    candidate.version === 1 &&
    typeof candidate.cards === 'object' &&
    candidate.cards !== null &&
    typeof candidate.groupSessions === 'object' &&
    candidate.groupSessions !== null &&
    typeof candidate.groupTypes === 'object' &&
    candidate.groupTypes !== null &&
    typeof candidate.totalReviews === 'number'
  );
}

export function loadProgress(
  storage: StorageLike,
  key: string,
): ProgressState {
  try {
    const serialized = storage.getItem(key);
    if (!serialized) return createInitialProgress();
    const parsed: unknown = JSON.parse(serialized);
    return isProgressState(parsed) ? parsed : createInitialProgress();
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
