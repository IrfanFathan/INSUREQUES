"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Home,
  Layers,
  Repeat,
  Search,
  Shield,
  Timer,
  type LucideIcon,
} from "lucide-react";

const NAV_ITEMS: Array<{ href: string; label: string; icon?: LucideIcon }> = [
  { href: "/", label: "Home", icon: Home },
  { href: "/practice", label: "Practice", icon: Layers },
  { href: "/exam", label: "Exam", icon: Timer },
  { href: "/wrong-bank", label: "Review", icon: Repeat },
  { href: "/progress", label: "Progress", icon: BarChart3 },
  { href: "/search", label: "Search", icon: Search },
  { href: "/glossary", label: "Glossary" },
  { href: "/source-issues", label: "Issues", icon: AlertTriangle },
  { href: "/admin", label: "Admin", icon: Shield },
];

export function NavBar() {
  const pathname = usePathname();
  const [isOffline, setIsOffline] = useState(false);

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

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-4xl flex-col gap-1 px-3 py-1.5 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 font-bold text-slate-900"
          >
            <span
              lang="en"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-teal-700 text-helper font-bold text-white tabular-nums"
            >
              IQ
            </span>
            <span lang="en" className="text-sm sm:text-base">
              InsureQues <span lang="ml" className="text-ml-body font-semibold text-teal-800">മലയാളം</span>
            </span>
          </Link>
          <span
            id="offline-indicator"
            lang="en"
            role="status"
            aria-live="polite"
            className={
              isOffline
                ? "rounded-full bg-amber-100 px-2.5 py-1 text-helper font-medium text-amber-900"
                : "sr-only"
            }
          >
            {isOffline ? "Offline mode" : ""}
          </span>
        </div>

        <nav
          lang="en"
          aria-label="Primary navigation"
          className="-mx-1 flex flex-nowrap items-center gap-1 overflow-x-auto px-1 py-1 whitespace-nowrap"
        >
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-2 text-helper font-medium transition-colors sm:text-sm ${
                  active
                    ? "bg-teal-700 font-semibold text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {Icon && <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />}
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

