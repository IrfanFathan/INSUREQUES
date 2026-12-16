import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import LearnerLoginPage from "@/app/login/page";
import { loadRawQuestions } from "@/lib/questions";

(globalThis as { React?: typeof React }).React = React;

describe("Step 3.10: Learner login, reduced-motion, assets & integrity", () => {
  it("renders learner login form with visible label, local-storage notice, no account phrasing, and alert support", () => {
    const html = renderToStaticMarkup(React.createElement(LearnerLoginPage));
    expect(html).toContain("<label");
    expect(html).toContain('for="learner-name-input"');
    expect(html).toContain("stored on this device only");
    expect(html).toContain("not synced across devices unless exported");
    expect(html.toLowerCase()).not.toContain("account");

    const loginSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/login/page.tsx"),
      "utf8"
    );
    expect(loginSrc).toContain('role="alert"');
    expect(loginSrc).toContain('role="status"');
  });

  it("caches all four brand assets and /login in public/sw.js and disables animations under prefers-reduced-motion", async () => {
    const swSrc = fs.readFileSync(
      path.join(process.cwd(), "public/sw.js"),
      "utf8"
    );
    for (const asset of [
      "/login",
      "/brand/login-hero.webp",
      "/brand/login-pattern.webp",
      "/brand/welcome-empty.webp",
      "/brand/success-badge.webp",
    ]) {
      expect(swSrc).toContain(asset);
    }

    const globalsCss = fs.readFileSync(
      path.join(process.cwd(), "src/app/globals.css"),
      "utf8"
    );
    const compiled = await postcss([tailwindcss()]).process(globalsCss, {
      from: path.join(process.cwd(), "src/app/globals.css"),
    });
    expect(compiled.css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(compiled.css).toContain("animation: none !important");
  });

  it("keeps Malayalam text in raw dataset byte-identical to data/questions.corrected.json", () => {
    const diskText = fs.readFileSync(
      path.join(process.cwd(), "data/questions.corrected.json"),
      "utf8"
    );
    const diskParsed = JSON.parse(diskText) as Array<{
      id: string;
      question_ml: string;
      options: Record<"a" | "b" | "c" | "d", string>;
    }>;
    const loaded = loadRawQuestions();
    expect(loaded).toHaveLength(diskParsed.length);

    for (let i = 0; i < diskParsed.length; i++) {
      expect(
        Buffer.compare(
          Buffer.from(loaded[i].question_ml, "utf8"),
          Buffer.from(diskParsed[i].question_ml, "utf8")
        )
      ).toBe(0);
      for (const opt of ["a", "b", "c", "d"] as const) {
        expect(
          Buffer.compare(
            Buffer.from(loaded[i].options[opt], "utf8"),
            Buffer.from(diskParsed[i].options[opt], "utf8")
          )
        ).toBe(0);
      }
    }
  });
});

