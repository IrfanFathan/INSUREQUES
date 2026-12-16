"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Home,
  Layers,
  LogOut,
  Repeat,
  Search,
  Shield,
  Timer,
  type LucideIcon,
} from "lucide-react";

export const NAV_ITEMS: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/", label: "Home", icon: Home },
  { href: "/practice", label: "Practice", icon: Layers },
  { href: "/exam", label: "Exam", icon: Timer },
  { href: "/wrong-bank", label: "Wrong-Answer Bank", icon: Repeat },
  { href: "/progress", label: "Progress", icon: BarChart3 },
  { href: "/search", label: "Search", icon: Search },
  { href: "/glossary", label: "Glossary", icon: BookOpen },
  { href: "/source-issues", label: "Source Issues", icon: AlertTriangle },
  { href: "/admin", label: "Admin", icon: Shield },
];

export interface NavUser {
  id: string;
  email: string;
  displayName: string;
}

export function NavBar({ user = null }: { user?: NavUser | null }) {
  const pathname = usePathname();
  const [isOffline, setIsOffline] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const syncStatus = () => {
      setIsOffline(!navigator.onLine);
    };
    syncStatus();
    window.addEventListener("online", syncStatus);
    window.addEventListener("offline", syncStatus);
    return () => {
      window.removeEventListener("online", syncStatus);
      window.removeEventListener("offline", syncStatus);
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  }

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] md:h-screen md:w-[185px] md:shrink-0 md:border-b-0 md:border-r">
      <div className="mx-auto flex max-w-4xl flex-col gap-1 px-3 py-1.5 md:h-full md:gap-3 md:px-3 md:py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 md:contents">
          <div className="flex items-center justify-between gap-2 md:order-1 md:flex-col md:items-start">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-2 font-bold text-[var(--text-primary)]"
            >
              <span
                lang="en"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--action)] text-helper font-bold text-[var(--action-text)] tabular-nums"
              >
                IQ
              </span>
              <span lang="en" className="text-sm">
                InsureQues{" "}
                <span lang="ml" className="text-ml-body font-semibold text-[var(--text-primary)]">
                  മലയാളം
                </span>
              </span>
            </Link>
            <span
              id="offline-indicator"
              lang="en"
              role="status"
              aria-live="polite"
              className={
                isOffline
                  ? "rounded-full border border-[var(--warning)] bg-[var(--warning-soft)] px-2.5 py-1 text-helper font-medium text-[var(--warning)]"
                  : "sr-only"
              }
            >
              {isOffline ? "Offline mode" : ""}
            </span>
          </div>

          {user && (
            <div className="flex items-center gap-2 md:order-3 md:mt-auto md:flex-col md:items-stretch md:border-t md:border-[var(--border-subtle)] md:pt-3">
              <span
                lang="en"
                title={user.displayName}
                className="max-w-[110px] truncate text-helper font-semibold text-[var(--text-primary)] md:max-w-full"
              >
                {user.displayName}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-input)] bg-[var(--surface)] px-3 py-2 text-helper font-semibold text-[var(--text-primary)] transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none hover:bg-[var(--bg-frame)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
              >
                <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{loggingOut ? "Logging out..." : "Log out"}</span>
              </button>
            </div>
          )}
        </div>

        <nav
          lang="en"
          aria-label="Primary navigation"
          className="-mx-1.5 flex flex-nowrap items-center gap-1 overflow-x-auto px-1.5 py-1.5 whitespace-nowrap md:order-2 md:mx-0 md:flex-col md:items-stretch md:overflow-y-auto md:px-0 md:py-0"
        >
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap md:whitespace-normal md:leading-tight rounded-[var(--radius-control)] px-2.5 py-2 text-helper font-medium transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none sm:text-sm ${
                  active
                    ? "bg-[var(--action)] font-semibold text-[var(--action-text)]"
                    : "text-[var(--text-primary)] hover:bg-[var(--surface)]"
                }`}
              >
                <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
