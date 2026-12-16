import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import type axe from "axe-core";

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      if (!addr || typeof addr === "string") {
        srv.close(() => reject(new Error("Failed to get free port")));
        return;
      }
      const { port } = addr;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForHttpOk(url: string, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server not listening yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CdpClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (v: unknown) => void; reject: (e: Error) => void }
  >();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data)) as {
        id?: number;
        result?: unknown;
        error?: { message?: string };
      };
      if (msg.id !== undefined) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(new Error(msg.error.message ?? "CDP error"));
          } else {
            entry.resolve(msg.result);
          }
        }
      }
    });
  }

  static async connect(wsUrl: string): Promise<CdpClient> {
    const ws = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve(), { once: true });
      ws.addEventListener(
        "error",
        () => reject(new Error("WebSocket connection failed")),
        { once: true }
      );
    });
    return new CdpClient(ws);
  }

  send<T = unknown>(
    method: string,
    params: Record<string, unknown> = {}
  ): Promise<T> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate<T>(expression: string): Promise<T> {
    const res = await this.send<{
      result?: { value?: T };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    }>("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ??
          res.exceptionDetails.text ??
          "Evaluation failed"
      );
    }
    return res.result?.value as T;
  }

  close(): void {
    this.ws.close();
  }
}

async function waitUntilCondition(
  cdp: CdpClient,
  predicateExpr: string,
  timeoutMs = 45_000
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await cdp.evaluate<boolean>(`Boolean(${predicateExpr})`);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  const snap = await cdp
    .evaluate<{ href: string; text: string }>(
      `({ href: location.href, text: (document.body?.innerText || "").slice(0, 300) })`
    )
    .catch(() => ({ href: "unknown", text: "" }));
  throw new Error(
    `Timed out waiting for condition: ${predicateExpr} (at ${snap.href}, text=${JSON.stringify(snap.text)})`
  );
}

const PUBLIC_ROUTES_TO_AUDIT = [
  {
    name: "Learner login",
    path: "/login",
    readyExpr: `document.body.innerText.includes("Log in to InsureQues")`,
  },
  {
    name: "Learner signup",
    path: "/signup",
    readyExpr: `document.body.innerText.includes("Create Account")`,
  },
] as const;

const PROTECTED_ROUTES_TO_AUDIT = [
  {
    name: "Home",
    path: "/",
    readyExpr: `document.body.innerText.includes("Usable Pool") && !document.body.innerText.includes("Loading your question pool")`,
  },
  {
    name: "Practice",
    path: "/practice",
    readyExpr: `document.body.innerText.includes("Practice Mode") && document.body.innerText.includes("Question 1 of") && !document.body.innerText.includes("Loading questions")`,
  },
  {
    name: "Exam",
    path: "/exam",
    readyExpr: `document.body.innerText.includes("Timed Mock Exam") && document.body.innerText.includes("Start Timed Exam")`,
  },
  {
    name: "Progress",
    path: "/progress",
    readyExpr: `document.body.innerText.includes("Learning Progress") && !document.body.innerText.includes("Loading progress")`,
  },
  {
    name: "Wrong Bank",
    path: "/wrong-bank",
    readyExpr: `document.body.innerText.includes("Wrong-Answer Bank") && !document.body.innerText.includes("Loading wrong-answer bank")`,
  },
  {
    name: "Glossary",
    path: "/glossary",
    readyExpr: `document.body.innerText.includes("Insurance Glossary") && !document.body.innerText.includes("Loading glossary terms")`,
  },
  {
    name: "Search",
    path: "/search",
    readyExpr: `document.body.innerText.includes("Search Questions")`,
  },
  {
    name: "Source Issues",
    path: "/source-issues",
    readyExpr: `document.body.innerText.includes("Source-Incomplete Questions") && !document.body.innerText.includes("Loading source issues")`,
  },
  {
    name: "Admin login",
    path: "/admin",
    readyExpr: `document.body.innerText.includes("Admin Sign In")`,
  },
] as const;

describe("Accessibility coverage (axe-core across all screens)", () => {
  let tmpDir: string;
  let nextProc: ChildProcess | null = null;
  let chromeProc: ChildProcess | null = null;
  let cdp: CdpClient | null = null;
  let baseUrl = "";

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insureques-axe-"));
    const dbPath = path.join(tmpDir, "axe-test.db");
    const chromeProfileDir = path.join(tmpDir, "chrome-profile");
    fs.mkdirSync(chromeProfileDir, { recursive: true });

    const appPort = await getFreePort();
    const cdpPort = await getFreePort();
    baseUrl = `http://127.0.0.1:${appPort}`;

    const nextBin = path.resolve(process.cwd(), "node_modules/.bin/next");
    nextProc = spawn(
      nextBin,
      ["dev", "-H", "127.0.0.1", "-p", String(appPort)],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          SQLITE_DB_PATH: dbPath,
          NEXT_TELEMETRY_DISABLED: "1",
        },
        stdio: "ignore",
        detached: true,
      }
    );

    await waitForHttpOk(`${baseUrl}/login`, 45_000);

    chromeProc = spawn(
      "google-chrome",
      [
        "--headless",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${chromeProfileDir}`,
        "--window-size=1280,900",
        "about:blank",
      ],
      {
        stdio: "ignore",
        detached: true,
      }
    );

    await waitForHttpOk(`http://127.0.0.1:${cdpPort}/json/version`, 15_000);
    const targetsRes = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
    const targets = (await targetsRes.json()) as Array<{
      type: string;
      webSocketDebuggerUrl: string;
    }>;
    const pageTarget = targets.find((t) => t.type === "page");
    if (!pageTarget) {
      throw new Error("No Chrome page target found");
    }

    cdp = await CdpClient.connect(pageTarget.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
  }, 60_000);

  afterAll(async () => {
    cdp?.close();
    if (chromeProc?.pid) {
      try {
        process.kill(-chromeProc.pid, "SIGKILL");
      } catch {
        // Ignore already-exited process
      }
    }
    if (nextProc?.pid) {
      try {
        process.kill(-nextProc.pid, "SIGKILL");
      } catch {
        // Ignore already-exited process
      }
    }
    if (tmpDir) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("has zero serious or critical axe violations on all screens", async () => {
    if (!cdp) throw new Error("CDP client not initialized");

    const axeSource = fs.readFileSync(
      path.resolve(process.cwd(), "node_modules/axe-core/axe.min.js"),
      "utf8"
    );

    const summaryLines: string[] = ["=== AXE ALL-SCREENS RESULTS ==="];
    const blocking: Array<{
      screen: string;
      id: string;
      impact: string;
      help: string;
      elements: string[];
    }> = [];

    const auditRoute = async (
      route: (typeof PUBLIC_ROUTES_TO_AUDIT)[number] | (typeof PROTECTED_ROUTES_TO_AUDIT)[number]
    ) => {
      await cdp!.send("Page.navigate", { url: `${baseUrl}${route.path}` });
      await waitUntilCondition(
        cdp!,
        `document.readyState === "complete" && (${route.readyExpr})`,
        45_000
      );
      await cdp!.evaluate<void>(axeSource);
      const results = await cdp!.evaluate<axe.AxeResults>(
        `window.axe.run(document, { resultTypes: ["violations"] })`
      );

      if (results.violations.length === 0) {
        summaryLines.push(`${route.name} (${route.path}): 0 violations`);
      } else {
        for (const v of results.violations) {
          const elements = v.nodes.map((n) => n.target.join(" "));
          summaryLines.push(
            `[${route.name}] (${v.impact ?? "unknown"}) ${v.id}: ${v.help} -> ${elements.join(" | ")}`
          );
          if (v.impact === "serious" || v.impact === "critical") {
            blocking.push({
              screen: `${route.name} (${route.path})`,
              id: v.id,
              impact: v.impact,
              help: v.help,
              elements,
            });
          }
        }
      }
    };

    // Audit public routes while logged out
    for (const route of PUBLIC_ROUTES_TO_AUDIT) {
      await auditRoute(route);
    }

    // Create an authenticated learner session in Chrome before auditing protected routes
    await cdp.evaluate<void>(`(async () => {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "Axe Tester",
          email: "axe@example.com",
          password: "axe-password-123",
        }),
      });
      if (!res.ok) throw new Error("Signup failed in axe test: " + res.status);
    })()`);

    for (const route of PROTECTED_ROUTES_TO_AUDIT) {
      await auditRoute(route);
    }

    console.info(summaryLines.join("\n"));

    expect(
      blocking,
      blocking
        .map(
          (b) =>
            `[${b.screen}] (${b.impact}) ${b.id}: ${b.help} -> ${b.elements.join(", ")}`
        )
        .join("\n")
    ).toEqual([]);
  }, 180_000);
});
