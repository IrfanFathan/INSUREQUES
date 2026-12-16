export interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  showValue?: boolean;
  tone?: "primary" | "success" | "warning" | "error";
  className?: string;
}

const FILL_TONES = {
  primary: "bg-[var(--color-primary)]",
  success: "bg-[var(--color-success)]",
  warning: "bg-[var(--color-warning)]",
  error: "bg-[var(--color-error)]",
};

export function ProgressBar({
  value,
  max = 100,
  label,
  showValue = true,
  tone = "primary",
  className = "",
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.max(0, Math.min(safeMax, value));
  const pct = Math.round((clamped / safeMax) * 100);

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-center justify-between gap-2 text-helper font-semibold text-[var(--color-ink-muted)]">
        <span>{label}</span>
        {showValue && (
          <span className="tabular-nums text-[var(--color-ink)]">{pct}%</span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        className="h-2.5 w-full overflow-hidden rounded-[var(--radius-full)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)]"
      >
        <div
          className={`h-full rounded-[var(--radius-full)] transition-[width] duration-150 motion-reduce:transition-none ${FILL_TONES[tone]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

