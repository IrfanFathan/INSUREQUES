import type { HTMLAttributes, ReactNode } from "react";

export type CardTone = "default" | "subtle" | "primary" | "warning" | "error";

const TONE_CLASSES: Record<CardTone, string> = {
  default: "border-[var(--color-border-subtle)] bg-[var(--color-surface)]",
  subtle:
    "border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)]",
  primary: "border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]",
  warning: "border-[var(--color-warning-border)] bg-[var(--color-warning-soft)]",
  error: "border-[var(--color-error-border)] bg-[var(--color-surface)]",
};

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  padding?: "sm" | "md" | "lg";
  children: ReactNode;
}

const PADDING_CLASSES = {
  sm: "p-3 sm:p-4",
  md: "p-4 sm:p-5",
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
      className={`rounded-[var(--radius-xl)] border shadow-[var(--shadow-sm)] ${TONE_CLASSES[tone]} ${PADDING_CLASSES[padding]} ${className}`}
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
      className={`flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] pb-3 ${className}`}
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
    <h2 className={`text-base font-bold text-[var(--color-ink)] ${className}`}>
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
          <CardTitle>{title}</CardTitle>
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
  tone = "subtle",
  className = "",
}: {
  label: string;
  value: ReactNode;
  subvalue?: ReactNode;
  tone?: CardTone;
  className?: string;
}) {
  return (
    <Card tone={tone} padding="sm" className={className}>
      <p className="type-kpi-label text-[var(--text-secondary)]">{label}</p>
      <p className="type-kpi-value mt-1 text-[var(--text-primary)]">
        {value}
        {subvalue && (
          <span className="ml-1.5 text-helper font-normal text-[var(--text-secondary)] tabular-nums">
            {subvalue}
          </span>
        )}
      </p>
    </Card>
  );
}

