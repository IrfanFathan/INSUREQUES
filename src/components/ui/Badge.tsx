import type { ReactNode } from "react";
import { AlertTriangle, Check, Minus, X } from "lucide-react";

export type BadgeVariant =
  | "neutral"
  | "dark"
  | "primary"
  | "success"
  | "warning"
  | "error";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    "border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--neutral-status)]",
  dark: "border border-transparent bg-[var(--action)] text-[var(--action-text)]",
  primary:
    "border border-[var(--border-input)] bg-[var(--bg-sidebar)] text-[var(--text-primary)]",
  success:
    "border border-[var(--success)] bg-[var(--success-soft)] text-[var(--success)]",
  warning:
    "border border-[var(--warning)] bg-[var(--warning-soft)] text-[var(--warning)]",
  error:
    "border border-[var(--error)] bg-[var(--error-soft)] text-[var(--error)]",
};

const DEFAULT_BADGE_ICONS: Record<BadgeVariant, typeof Minus> = {
  neutral: Minus,
  dark: Minus,
  primary: Minus,
  success: Check,
  warning: AlertTriangle,
  error: X,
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
  const DefaultIcon = DEFAULT_BADGE_ICONS[variant];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 text-helper font-semibold ${BADGE_CLASSES[variant]} ${className}`}
    >
      <span className="inline-flex shrink-0 items-center" aria-hidden="true">
        {icon ?? <DefaultIcon className="h-4 w-4" aria-hidden="true" />}
      </span>
      <span>{children}</span>
    </span>
  );
}

