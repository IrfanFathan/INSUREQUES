import type { ReactNode } from "react";
import { AlertTriangle, Check, Info, X } from "lucide-react";

export type AlertVariant = "info" | "success" | "warning" | "error";

const ALERT_STYLES: Record<AlertVariant, string> = {
  info: "border-[var(--border-input)] bg-[var(--bg-sidebar)] text-[var(--text-primary)]",
  success:
    "border-[var(--success)] bg-[var(--success-soft)] text-[var(--success)]",
  warning:
    "border-[var(--warning)] bg-[var(--warning-soft)] text-[var(--warning)]",
  error:
    "border-[var(--error)] bg-[var(--error-soft)] text-[var(--error)]",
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
      className={`flex items-start gap-2.5 rounded-[var(--radius-card)] border p-3 text-sm ${ALERT_STYLES[variant]} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

