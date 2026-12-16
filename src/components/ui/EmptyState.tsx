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
      className={`flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow-card)] sm:p-8 ${className}`}
    >
      {illustration && <div className="mb-4">{illustration}</div>}
      {!illustration && icon && (
        <div
          className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <h2 className="text-base font-bold text-[var(--text-primary)]">{title}</h2>
      {description && (
        <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

