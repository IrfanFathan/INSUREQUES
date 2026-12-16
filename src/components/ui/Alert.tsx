import type { ReactNode } from "react";
import { AlertTriangle, Check, Info, X } from "lucide-react";

export type AlertVariant = "info" | "success" | "warning" | "error";

const ALERT_STYLES: Record<AlertVariant, string> = {
  info: "border-teal-300 bg-[var(--color-primary-soft)] text-[var(--color-ink)]",
  success:
    "border-[var(--color-success-border)] bg-[var(--color-success-soft)] text-[var(--color-success-ink)]",
  warning:
    "border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] text-[var(--color-warning-ink)]",
  error:
    "border-[var(--color-error-border)] bg-[var(--color-error-soft)] text-[var(--color-error-ink)]",
};

const ALERT_ICONS: Record<AlertVariant, typeof Info> = {
  info: Info,
  success: Check,
  warning: AlertTriangle,
  error: X,
};

export interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  role?: "status" | "alert" | "note";
  className?: string;
  children: ReactNode;
}

export function Alert({
  variant = "info",
  title,
  role,
  className = "",
  children,
}: AlertProps) {
  const Icon = ALERT_ICONS[variant];
  const resolvedRole =
    role ?? (variant === "error" || variant === "warning" ? "alert" : "status");

  return (
    <div
      role={resolvedRole}
      className={`flex items-start gap-2.5 rounded-[var(--radius-lg)] border p-3 text-sm ${ALERT_STYLES[variant]} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

