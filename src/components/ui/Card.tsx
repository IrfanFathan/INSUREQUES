import type { HTMLAttributes, ReactNode } from "react";

export type CardTone = "default" | "subtle" | "primary" | "warning" | "error";

const TONE_CLASSES: Record<CardTone, string> = {
  default: "border-[var(--border-subtle)] bg-[var(--surface)]",
  subtle:
    "border-[var(--border-subtle)] bg-[var(--bg-sidebar)]",
  primary: "border-[var(--border-input)] bg-[var(--bg-sidebar)]",
  warning: "border-[var(--warning)] bg-[var(--warning-soft)]",
  error: "border-[var(--error)] bg-[var(--surface)]",
};

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  padding?: "sm" | "md" | "lg";
  children: ReactNode;
}

const PADDING_CLASSES = {
  sm: "p-3",
  md: "p-4",
  lg: "p-5 sm:p-6",
};

export function Card({
  tone = "default",
  padding = "md",
  className = "",
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-[var(--radius-card)] border shadow-[var(--shadow-card)] ${TONE_CLASSES[tone]} ${PADDING_CLASSES[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3 ${className}`}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <h2 className={`text-base font-bold text-[var(--text-primary)] ${className}`}>
      {children}
    </h2>
  );
}

export function CardContent({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={`mt-3 ${className}`}>{children}</div>;
}

export function SectionCard({
  title,
  subtitle,
  action,
  tone = "default",
  className = "",
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  tone?: CardTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card tone={tone} className={className}>
      <CardHeader>
        <div className="min-w-0 flex-1">
          <h2 className="type-section-label text-[var(--text-secondary)]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-helper text-[var(--text-secondary)]">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function StatCard({
  label,
  value,
  subvalue,
  tone = "default",
  className = "",
}: {
  label: string;
  value: ReactNode;
  subvalue?: ReactNode;
  tone?: CardTone;
  className?: string;
}) {
  return (
    <Card tone={tone} padding="md" className={className}>
      <p className="type-kpi-label text-[var(--text-secondary)]">{label}</p>
      <p className="type-kpi-value mt-1 text-[var(--text-primary)]">
        {value}
        {subvalue && (
          <span className="ml-1.5 text-helper font-normal text-[var(--text-muted)] tabular-nums">
            {subvalue}
          </span>
        )}
      </p>
    </Card>
  );
}

