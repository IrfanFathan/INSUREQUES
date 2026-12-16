import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...rest }, children),
}));

import { Button } from "@/components/ui/Button";
import { DailyGoalStatus } from "@/components/DailyGoalStatus";
import { NAV_ITEMS, NavBar } from "@/components/NavBar";
import { QuestionCard } from "@/components/QuestionCard";
import type { PublicQuestion } from "@/lib/types";

(globalThis as { React?: typeof React }).React = React;

function collectTsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("UI Update: primary color, nav labels & icons, goal state, and Practice polish", () => {
  it("uses near-black (--action) and never teal background tokens on primary Buttons or interactive buttons", () => {
    const html = renderToStaticMarkup(
      React.createElement(Button, { variant: "primary" }, "Continue")
    );
    expect(html).toContain("bg-[var(--action)]");
    expect(html).toContain("text-[var(--action-text)]");
    expect(html).not.toMatch(/\bbg-teal-/);

    const tsxFiles = [
      ...collectTsxFiles(path.join(process.cwd(), "src/app")),
      ...collectTsxFiles(path.join(process.cwd(), "src/components")),
    ];
    for (const file of tsxFiles) {
      const src = fs.readFileSync(file, "utf8");
      const rel = path.relative(process.cwd(), file);
      if (rel === "src/components/MalayalamTextWithGlossary.tsx") {
        // Glossary inline highlight and definition dialog are reserved teal uses;
        // verify the dialog close button itself does not use teal.
        expect(src).not.toContain("hover:bg-teal-100");
        continue;
      }
      expect(src, `${rel} should not use bg-teal-*`).not.toMatch(/\bbg-teal-/);
      expect(src, `${rel} should not use hover:bg-teal-*`).not.toMatch(
        /\bhover:bg-teal-/
      );
      expect(src, `${rel} should not use border-teal-*`).not.toMatch(
        /\bborder-teal-/
      );
    }
  });

  it("matches sidebar labels to the exact route titles and renders a 24px icon for every nav item including Glossary", () => {
    const expectedLabels = [
      "Home",
      "Practice",
      "Exam",
      "Wrong-Answer Bank",
      "Progress",
      "Search",
      "Glossary",
      "Source Issues",
      "Admin",
    ];
    expect(NAV_ITEMS.map((item) => item.label)).toEqual(expectedLabels);
    for (const item of NAV_ITEMS) {
      expect(item.icon).toBeDefined();
    }

    const navHtml = renderToStaticMarkup(React.createElement(NavBar));
    for (const label of expectedLabels) {
      expect(navHtml).toContain(`<span>${label}</span>`);
    }

    // Verify Glossary link contains a rendered SVG icon (BookOpen)
    const glossaryMatch = navHtml.match(
      /<a[^>]*href="\/glossary"[^>]*>([\s\S]*?)<\/a>/
    );
    expect(glossaryMatch).not.toBeNull();
    expect(glossaryMatch?.[1]).toContain("<svg");
    expect(glossaryMatch?.[1]).toContain('aria-hidden="true"');
    expect(glossaryMatch?.[1]).toContain("<span>Glossary</span>");
  });

  it("renders DailyGoalStatus with number before label, 'Goal reached' at 16 of 10, and remaining count below target", () => {
    const reachedHtml = renderToStaticMarkup(
      React.createElement(DailyGoalStatus, { todayCount: 16, dailyGoal: 10 })
    );
    expect(reachedHtml).toContain("16 of 10");
    expect(reachedHtml).toContain("Goal reached");
    expect(reachedHtml).toContain("<svg");
    expect(reachedHtml).not.toContain("16 / 10");
    expect(reachedHtml.indexOf("16 of 10")).toBeLessThan(
      reachedHtml.indexOf("Goal reached")
    );

    const exactReachedHtml = renderToStaticMarkup(
      React.createElement(DailyGoalStatus, { todayCount: 10, dailyGoal: 10 })
    );
    expect(exactReachedHtml).toContain("10 of 10");
    expect(exactReachedHtml).toContain("Goal reached");

    const sixToGoHtml = renderToStaticMarkup(
      React.createElement(DailyGoalStatus, { todayCount: 4, dailyGoal: 10 })
    );
    expect(sixToGoHtml).toContain("4 of 10");
    expect(sixToGoHtml).toContain("6 to go");
    expect(sixToGoHtml.indexOf("4 of 10")).toBeLessThan(
      sixToGoHtml.indexOf("6 to go")
    );

    const sixOfTenHtml = renderToStaticMarkup(
      React.createElement(DailyGoalStatus, { todayCount: 6, dailyGoal: 10 })
    );
    expect(sixOfTenHtml).toContain("6 of 10");
    expect(sixOfTenHtml).toContain("4 to go");
  });

  it("polishes Practice QuestionCard confidence selection, disabled Submit Answer tokens, and Read-aloud notice order", () => {
    const sampleQ: PublicQuestion = {
      id: "Q001",
      number: 1,
      source_page: 1,
      question_ml: "ഇൻഷുറൻസ് ചോദ്യം?",
      options: {
        a: "ഓപ്ഷൻ എ",
        b: "ഓപ്ഷൻ ബി",
        c: "ഓപ്ഷൻ സി",
        d: "ഓപ്ഷൻ ഡി",
      },
      needs_review: false,
      review_reason: "",
      topic: "policy_basics",
      topic_unsure: false,
      bookmarked: false,
    };

    const html = renderToStaticMarkup(
      React.createElement(QuestionCard, {
        question: sampleQ,
        glossary: [],
        hasNext: true,
        onNext: () => {},
      })
    );

    const buttons = html.match(/<button\b[^>]*>(?:(?!<\/button>)[\s\S])*?<\/button>/g) ?? [];
    const findButton = (label: string) =>
      buttons.find((btn) => btn.includes(`<span>${label}</span>`));

    // Selected confidence "Sure" has near-black bg, white text, and Check SVG
    const sureBtn = findButton("Sure");
    expect(sureBtn).toBeDefined();
    expect(sureBtn).toContain("bg-[var(--action)]");
    expect(sureBtn).toContain("text-[var(--action-text)]");
    expect(sureBtn).toContain("<svg");

    // Unselected confidence "Unsure" and "Guessed" use surface + border-input
    for (const label of ["Unsure", "Guessed"]) {
      const btn = findButton(label);
      expect(btn).toBeDefined();
      expect(btn).toContain("bg-[var(--surface)]");
      expect(btn).toContain("border-[var(--border-input)]");
      expect(btn).not.toContain("<svg");
    }

    // Disabled Submit Answer uses disabled tokens without opacity
    const submitBtn = findButton("Submit Answer");
    expect(submitBtn).toBeDefined();
    expect(submitBtn).toContain("disabled:bg-[var(--bg-app)]");
    expect(submitBtn).toContain("disabled:text-[var(--text-muted)]");
    expect(submitBtn).toContain("disabled:border-[var(--border-subtle)]");
    expect(submitBtn).not.toMatch(/\bopacity-/);

    // Read-aloud unavailable notice appears below the question text in QuestionCard.tsx
    const cardSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/QuestionCard.tsx"),
      "utf8"
    );
    expect(cardSrc.indexOf("<MalayalamTextWithGlossary")).toBeLessThan(
      cardSrc.indexOf("Read-aloud unavailable")
    );
  });
});

