export const SRS_INTERVALS_DAYS = [1, 3, 7, 14] as const;
export const GRADUATION_STREAK = 2;

export interface SrsState {
  consecutiveCorrect: number;
  intervalDays: number;
  nextReviewAt: string;
  removed: boolean;
}

export function addDaysIso(baseDate: Date, days: number): string {
  const next = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  return next.toISOString();
}

export function getNextSrsInterval(currentIntervalDays: number): number {
  const idx = SRS_INTERVALS_DAYS.indexOf(
    currentIntervalDays as (typeof SRS_INTERVALS_DAYS)[number]
  );
  if (idx === -1) {
    const larger = SRS_INTERVALS_DAYS.find((d) => d > currentIntervalDays);
    return larger ?? SRS_INTERVALS_DAYS[SRS_INTERVALS_DAYS.length - 1];
  }
  return SRS_INTERVALS_DAYS[Math.min(idx + 1, SRS_INTERVALS_DAYS.length - 1)];
}

export function computeNextSrsState(
  current: { consecutiveCorrect: number; intervalDays: number } | null,
  isCorrect: boolean,
  now: Date = new Date()
): SrsState {
  if (!isCorrect) {
    const intervalDays = SRS_INTERVALS_DAYS[0];
    return {
      consecutiveCorrect: 0,
      intervalDays,
      nextReviewAt: addDaysIso(now, intervalDays),
      removed: false,
    };
  }

  if (!current) {
    return {
      consecutiveCorrect: 1,
      intervalDays: SRS_INTERVALS_DAYS[0],
      nextReviewAt: addDaysIso(now, SRS_INTERVALS_DAYS[0]),
      removed: false,
    };
  }

  const consecutiveCorrect = current.consecutiveCorrect + 1;
  const intervalDays = getNextSrsInterval(current.intervalDays);
  const removed = consecutiveCorrect >= GRADUATION_STREAK;

  return {
    consecutiveCorrect,
    intervalDays,
    nextReviewAt: addDaysIso(now, intervalDays),
    removed,
  };
}

