import type { ReactNode } from "react";

export type BadgeVariant =
  | "neutral"
  | "dark"
  | "primary"
  | "success"
  | "warning"
  | "error";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    "border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] text-[var(--color-ink)]",
  dark: "border border-transparent bg-[var(--color-ink)] text-white",
  primary:
    "border border-teal-200 bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]",
  success:
    "border border-emerald-300 bg-[var(--color-success-soft)] text-[var(--color-success-ink)]",
  warning:
    "border border-amber-300 bg-[var(--color-warning-soft)] text-[var(--color-warning-ink)]",
  error:
    "border border-rose-300 bg-[var(--color-error-soft)] text-[var(--color-error-ink)]",
};

export interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Badge({
  variant = "neutral",
  icon,
  className = "",
  children,
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 text-helper font-semibold ${BADGE_CLASSES[variant]} ${className}`}
    >
      {icon && (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {icon}
        </span>
      )}
      <span>{children}</span>
    </span>
  );
}

