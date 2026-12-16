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
  timeoutMs = 20_000
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await cdp.evaluate<boolean>(`Boolean(${predicateExpr})`);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for condition: ${predicateExpr}`);
}

function formatViolations(
  pageName: string,
  violations: axe.Result[]
): string {
  if (violations.length === 0) return `${pageName}: 0 violations`;
  return violations
    .map(
      (v) =>
        `[${pageName}] (${v.impact ?? "unknown"}) ${v.id}: ${v.help} — nodes: ${v.nodes
          .map((n) => n.target.join(" "))
          .join(" | ")}`
    )
    .join("\n");
}

describe("Accessibility baseline (axe-core on Home and Practice)", () => {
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

    await waitForHttpOk(`${baseUrl}/api/progress?localDate=2026-12-16`, 45_000);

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

  it("has zero serious or critical axe violations on Home and Practice", async () => {
    if (!cdp) throw new Error("CDP client not initialized");

    const axeSource = fs.readFileSync(
      path.resolve(process.cwd(), "node_modules/axe-core/axe.min.js"),
      "utf8"
    );

    const runAxeOnPath = async (routePath: string, readyExpr: string) => {
      await cdp!.send("Page.navigate", { url: `${baseUrl}${routePath}` });
      await waitUntilCondition(
        cdp!,
        `document.readyState === "complete" && (${readyExpr})`,
        30_000
      );
      await cdp!.evaluate<void>(axeSource);
      return cdp!.evaluate<axe.AxeResults>(
        `window.axe.run(document, { resultTypes: ["violations"] })`
      );
    };

    const homeResults = await runAxeOnPath(
      "/",
      `document.body.innerText.includes("Malayalam Insurance Exam Prep") && document.body.innerText.includes("Daily Goal")`
    );

    const practiceResults = await runAxeOnPath(
      "/practice",
      `document.body.innerText.includes("Practice Mode") && document.body.innerText.includes("Question 1 of") && !document.body.innerText.includes("Loading questions...")`
    );

    const allViolations = [
      ...homeResults.violations.map((v) => ({ page: "Home (/)", ...v })),
      ...practiceResults.violations.map((v) => ({
        page: "Practice (/practice)",
        ...v,
      })),
    ];

    console.info(
      [
        "=== AXE BASELINE RESULTS ===",
        formatViolations("Home (/)", homeResults.violations),
        formatViolations("Practice (/practice)", practiceResults.violations),
      ].join("\n")
    );

    const seriousOrCritical = allViolations.filter(
      (v) => v.impact === "serious" || v.impact === "critical"
    );

    expect(
      seriousOrCritical,
      seriousOrCritical
        .map(
          (v) =>
            `[${v.page}] (${v.impact}) ${v.id}: ${v.help} -> ${v.nodes
              .map((n) => n.target.join(" "))
              .join(", ")}`
        )
        .join("\n")
    ).toEqual([]);
  }, 60_000);
});

