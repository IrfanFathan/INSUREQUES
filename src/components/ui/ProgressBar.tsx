export interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  showValue?: boolean;
  tone?: "primary" | "success" | "warning" | "error";
  className?: string;
}

const FILL_TONES = {
  primary: "bg-[var(--action)]",
  success: "bg-[var(--success)]",
  warning: "bg-[var(--warning)]",
  error: "bg-[var(--error)]",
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
      <div className="flex items-center justify-between gap-2 text-helper font-semibold text-[var(--text-secondary)]">
        <span>{label}</span>
        {showValue && (
          <span className="tabular-nums text-[var(--text-primary)]">{pct}%</span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        className="h-2.5 w-full overflow-hidden rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--border-subtle)]"
      >
        <div
          className={`h-full rounded-[var(--radius-pill)] transition-[width] duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none ${FILL_TONES[tone]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

