import type { ReactNode } from "react";

export interface EmptyStateProps {
  icon?: ReactNode;
  illustration?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  illustration,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[var(--radius-xl)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6 text-center shadow-[var(--shadow-sm)] sm:p-8 ${className}`}
    >
      {illustration && <div className="mb-4">{illustration}</div>}
      {!illustration && icon && (
        <div
          className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-[var(--radius-full)] bg-[var(--color-surface-subtle)] text-[var(--color-ink-muted)]"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <h2 className="text-base font-bold text-[var(--color-ink)]">{title}</h2>
      {description && (
        <p className="mt-1 max-w-md text-sm text-[var(--color-ink-muted)]">
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

