"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(data.error ?? "Invalid email or password.");
        setLoading(false);
        return;
      }

      window.location.assign("/");
    } catch {
      setErrorMsg("Network error while signing in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div
      lang="en"
      className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] sm:p-6"
      style={{
        backgroundImage: "url('/brand/login-pattern.webp')",
        backgroundRepeat: "repeat",
        backgroundSize: "320px 320px",
      }}
    >
      <div className="anim-card-enter mx-auto max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]/95 p-5 shadow-sm backdrop-blur-sm sm:p-6">
        <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/login-hero.webp"
            srcSet="/brand/login-hero-400.webp 400w, /brand/login-hero.webp 1344w"
            sizes="(max-width: 640px) 400px, 448px"
            alt=""
            aria-hidden="true"
            className="anim-hero-float h-auto w-full object-cover"
          />
        </div>

        <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
          Log in to InsureQues
        </h1>
        <p className="mt-1 text-helper text-[var(--text-secondary)]">
          Sign in with your account email and password to sync your practice
          history, bookmarks, and mock exams.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="login-email"
              className="block text-helper font-semibold text-[var(--text-primary)]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-input)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-helper font-semibold text-[var(--text-primary)]"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-input)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-lg border border-[var(--error)] bg-[var(--error-soft)] px-3 py-2 text-helper font-medium text-[var(--error)]"
            >
              {errorMsg}
            </p>
          )}

          <Button type="submit" variant="primary" fullWidth loading={loading}>
            {loading ? "Signing in..." : "Log in"}
          </Button>
        </form>

        <p className="mt-4 text-center text-helper text-[var(--text-secondary)]">
          New to InsureQues?{" "}
          <Link
            href="/signup"
            className="inline-flex min-h-[44px] items-center font-semibold text-[var(--text-primary)] underline hover:text-[var(--action-hover)]"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
