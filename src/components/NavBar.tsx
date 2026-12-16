"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Home,
  Layers,
  Repeat,
  Search,
  Shield,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/practice", label: "Practice", icon: Layers },
  { href: "/exam", label: "Exam", icon: ClipboardCheck },
  { href: "/wrong-bank", label: "Review", icon: Repeat },
  { href: "/progress", label: "Progress", icon: BarChart3 },
  { href: "/search", label: "Search", icon: Search },
  { href: "/glossary", label: "Glossary", icon: BookOpen },
  { href: "/source-issues", label: "Issues", icon: AlertTriangle },
  { href: "/admin", label: "Admin", icon: Shield },
];

export function NavBar() {
  const pathname = usePathname();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-4xl flex-col gap-2 px-3 py-2.5 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-slate-900"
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
            className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-helper font-medium text-amber-900"
          >
            Offline mode
          </span>
        </div>

        <nav
          lang="en"
          aria-label="Primary navigation"
          className="flex flex-wrap items-center gap-1"
        >
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 py-1 text-helper font-medium transition-colors sm:text-sm ${
                  active
                    ? "bg-teal-700 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

