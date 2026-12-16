import { Check } from "lucide-react";

export interface DailyGoalStatusProps {
  todayCount: number;
  dailyGoal: number;
}

export function DailyGoalStatus({
  todayCount,
  dailyGoal,
}: DailyGoalStatusProps) {
  const reached = todayCount >= dailyGoal;
  const remaining = Math.max(0, dailyGoal - todayCount);

  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-lg font-bold text-[var(--text-primary)] tabular-nums">
      <span>
        {todayCount} of {dailyGoal}
      </span>
      {reached ? (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--success)] bg-[var(--success-soft)] px-2 py-0.5 text-helper font-semibold text-[var(--success)]">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Goal reached</span>
        </span>
      ) : (
        <span className="text-helper font-medium text-[var(--text-secondary)]">
          {remaining} to go
        </span>
      )}
    </p>
  );
}

