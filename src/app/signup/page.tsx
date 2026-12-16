"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

export default function SignupPage() {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, email, password }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(
          data.error ?? "Unable to create account. Please check your details."
        );
        setLoading(false);
        return;
      }

      window.location.assign("/");
    } catch {
      setErrorMsg("Network error while creating account. Please try again.");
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
          Create Account
        </h1>
        <p className="mt-1 text-helper text-[var(--text-secondary)]">
          Create a learner account to track your progress, spaced-repetition
          queue, and timed mock exams.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="signup-display-name"
              className="block text-helper font-semibold text-[var(--text-primary)]"
            >
              Display name
            </label>
            <input
              id="signup-display-name"
              type="text"
              required
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Ananya"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-input)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block text-helper font-semibold text-[var(--text-primary)]"
            >
              Email
            </label>
            <input
              id="signup-email"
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
              htmlFor="signup-password"
              className="block text-helper font-semibold text-[var(--text-primary)]"
            >
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-input)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
            <p className="mt-1 text-helper text-[var(--text-muted)]">
              Minimum 8 characters.
            </p>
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
            {loading ? "Creating account..." : "Sign up"}
          </Button>
        </form>

        <p className="mt-4 text-center text-helper text-[var(--text-secondary)]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center font-semibold text-[var(--text-primary)] underline hover:text-[var(--action-hover)]"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}

