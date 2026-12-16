"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";

export const LEARNER_NAME_KEY = "insureques_learner_name";

export default function LearnerLoginPage() {
  const [name, setName] = useState("");
  const [savedName, setSavedName] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const existing = window.localStorage.getItem(LEARNER_NAME_KEY);
      if (existing) {
        setName(existing);
        setSavedName(existing);
      }
    } catch {
      // Ignore storage access failures in restricted environments
    }
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg("Please enter a name or nickname to save on this device.");
      return;
    }
    setErrorMsg(null);
    try {
      window.localStorage.setItem(LEARNER_NAME_KEY, trimmed);
    } catch {
      setErrorMsg("Unable to save to localStorage on this browser.");
      return;
    }
    setSavedName(trimmed);
  }

  function handleClear() {
    setErrorMsg(null);
    setName("");
    setSavedName(null);
    try {
      window.localStorage.removeItem(LEARNER_NAME_KEY);
    } catch {
      // Ignore storage removal errors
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
      <div className="anim-card-enter mx-auto max-w-lg rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]/95 p-5 shadow-sm backdrop-blur-sm sm:p-6">
        <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/login-hero.webp"
            srcSet="/brand/login-hero-400.webp 400w, /brand/login-hero.webp 1344w"
            sizes="(max-width: 640px) 400px, 512px"
            alt=""
            aria-hidden="true"
            className="anim-hero-float h-auto w-full object-cover"
          />
        </div>

        <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
          Learner Name
        </h1>
        <p className="mt-1 text-helper text-[var(--text-secondary)]">
          Your name or nickname is stored on this device only. Progress is not
          synced across devices unless exported as a JSON backup on the Progress
          page.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
          <div>
            <label
              htmlFor="learner-name-input"
              className="block text-helper font-semibold text-[var(--text-primary)]"
            >
              Name or nickname (stored on this device only)
            </label>
            <input
              id="learner-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ananya"
              autoComplete="nickname"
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="min-h-[44px] flex-1 rounded-lg bg-[var(--action)] px-4 py-2 text-sm font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
            >
              Save Name on This Device
            </button>
            {savedName && (
              <button
                type="button"
                onClick={handleClear}
                className="min-h-[44px] rounded-lg border border-[var(--border-input)] bg-[var(--surface)] px-4 py-2 text-helper font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)]"
              >
                Clear
              </button>
            )}
          </div>
        </form>

        {savedName && (
          <div
            role="status"
            className="mt-4 flex items-center gap-3 rounded-lg border border-[var(--success)] bg-[var(--success-soft)] p-3 text-sm text-[var(--text-primary)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/success-badge-400.webp"
              alt=""
              aria-hidden="true"
              className="anim-success-badge h-11 w-11 shrink-0 rounded-full object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 font-semibold text-[var(--success)]">
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Saved locally for {savedName}</span>
              </p>
              <p className="text-helper text-[var(--text-secondary)]">
                Stored on this device only. Export a backup on Progress to move
                between devices.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex min-h-[44px] shrink-0 items-center rounded-md bg-[var(--action)] px-3 py-2 text-helper font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
            >
              Study Home
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

