import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import { BookOpen } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  SectionCard,
  StatCard,
  type BadgeVariant,
  type ButtonVariant,
} from "@/components/ui";

(globalThis as { React?: typeof React }).React = React;

describe("Tasks 4-5: Shared components and interaction states", () => {
  it("renders every Button variant with an accessible name and disabled attributes/tokens", () => {
    const variants: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];
    for (const variant of variants) {
      const enabledHtml = renderToStaticMarkup(
        React.createElement(Button, { variant }, `Action ${variant}`)
      );
      expect(enabledHtml).toContain("<button");
      expect(enabledHtml).toContain(`Action ${variant}`);

      const disabledHtml = renderToStaticMarkup(
        React.createElement(Button, { variant, disabled: true }, `Disabled ${variant}`)
      );
      expect(disabledHtml).toMatch(/\bdisabled=""|\bdisabled\b/);
      expect(disabledHtml).toContain('aria-disabled="true"');
      expect(disabledHtml).toContain("disabled:bg-[var(--bg-app)]");
      expect(disabledHtml).toContain("disabled:text-[var(--text-muted)]");
      expect(disabledHtml).toContain("disabled:border-[var(--border-subtle)]");
    }
  });

  it("renders Badge with both an icon and text for each variant", () => {
    const cases: Array<{ variant: BadgeVariant; token: string }> = [
      { variant: "success", token: "var(--success)" },
      { variant: "warning", token: "var(--warning)" },
      { variant: "neutral", token: "var(--neutral-status)" },
      { variant: "primary", token: "var(--text-primary)" },
      { variant: "dark", token: "var(--action)" },
      { variant: "error", token: "var(--error)" },
    ];

    for (const { variant, token } of cases) {
      const html = renderToStaticMarkup(
        React.createElement(Badge, { variant }, `Label ${variant}`)
      );
      expect(html).toContain("<svg");
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain(`Label ${variant}`);
      expect(html).toContain(token);
    }
  });

  it("renders Alert with role=alert for error and role=status for success and info", () => {
    const errHtml = renderToStaticMarkup(
      React.createElement(Alert, { variant: "error" }, "Save failed")
    );
    expect(errHtml).toContain('role="alert"');
    expect(errHtml).toContain("<svg");
    expect(errHtml).toContain("Save failed");

    const okHtml = renderToStaticMarkup(
      React.createElement(Alert, { variant: "success" }, "Saved")
    );
    expect(okHtml).toContain('role="status"');
    expect(okHtml).toContain("<svg");
    expect(okHtml).toContain("Saved");

    const infoHtml = renderToStaticMarkup(
      React.createElement(Alert, { variant: "info" }, "Heads up")
    );
    expect(infoHtml).toContain('role="status"');
    expect(infoHtml).toContain("<svg");
    expect(infoHtml).toContain("Heads up");
  });

  it("renders ProgressBar with role=progressbar, aria-valuenow, track, action fill, and text value", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProgressBar, { value: 42, max: 100, label: "Study progress" })
    );
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="42"');
    expect(html).toContain('aria-valuemin="0"');
    expect(html).toContain('aria-valuemax="100"');
    expect(html).toContain("Study progress");
    expect(html).toContain("42%");
    expect(html).toContain("bg-[var(--border-subtle)]");
    expect(html).toContain("bg-[var(--action)]");
  });

  it("renders Card, SectionCard, StatCard, and EmptyState with design tokens", () => {
    const cardHtml = renderToStaticMarkup(
      React.createElement(Card, null, "Card body")
    );
    expect(cardHtml).toContain("bg-[var(--surface)]");
    expect(cardHtml).toContain("border-[var(--border-subtle)]");
    expect(cardHtml).toContain("rounded-[var(--radius-card)]");
    expect(cardHtml).toContain("shadow-[var(--shadow-card)]");

    const sectionHtml = renderToStaticMarkup(
      React.createElement(
        SectionCard,
        {
          title: "Overview",
          action: React.createElement(Button, { size: "sm" }, "Edit"),
        },
        "Section content"
      )
    );
    expect(sectionHtml).toContain("type-section-label");
    expect(sectionHtml).toContain("Overview");
    expect(sectionHtml).toContain("Edit");

    const statHtml = renderToStaticMarkup(
      React.createElement(StatCard, {
        label: "Accuracy",
        value: "85%",
        subvalue: "of 278",
      })
    );
    expect(statHtml).toContain("type-kpi-label");
    expect(statHtml).toContain("type-kpi-value");
    expect(statHtml).toContain("text-[var(--text-muted)]");
    expect(statHtml).toContain("85%");

    const emptyHtml = renderToStaticMarkup(
      React.createElement(EmptyState, {
        icon: React.createElement(BookOpen, { className: "h-6 w-6" }),
        title: "No items",
        description: "Try clearing filters.",
        action: React.createElement(Button, null, "Reset"),
      })
    );
    expect(emptyHtml).toContain("No items");
    expect(emptyHtml).toContain("text-[var(--text-secondary)]");
    expect(emptyHtml).toContain("Reset");
  });

  it("defines focus, border-subtle, bg-app, and Step 1 tokens in tokens.css and compiles focus/reduced-motion rules", async () => {
    const tokensCss = fs.readFileSync(
      path.join(process.cwd(), "src/styles/tokens.css"),
      "utf8"
    );
    expect(tokensCss).toContain("--focus: #1c1c1c;");
    expect(tokensCss).toContain("--focus-outline-width: 2px;");
    expect(tokensCss).toContain("--focus-outline-offset: 2px;");
    expect(tokensCss).toContain("--border-subtle: #e7e5e2;");
    expect(tokensCss).toContain("--bg-app: #f7f6f4;");
    expect(tokensCss).toContain("--border-input: #918e89;");
    expect(tokensCss).toContain("--text-muted: #6e6d69;");

    const globalsCss = fs.readFileSync(
      path.join(process.cwd(), "src/app/globals.css"),
      "utf8"
    );
    const compiled = await postcss([tailwindcss()]).process(globalsCss, {
      from: path.join(process.cwd(), "src/app/globals.css"),
    });
    expect(compiled.css).toContain(".focus-within-ring:has(:focus-visible)");
    expect(compiled.css).toContain("outline: var(--focus-outline-width) solid var(--focus)");
    expect(compiled.css).toContain("outline-offset: var(--focus-outline-offset)");
    expect(compiled.css).toContain("transition-duration: 0ms !important");
    expect(compiled.css).toContain("animation: none !important");
  });
});

