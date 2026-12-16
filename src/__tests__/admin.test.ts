import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { createDb, resetDbForTests } from "@/lib/db";
import { clearQuestionCachesForTests, getMergedQuestionById } from "@/lib/questions";
import { GET as adminGetQuestions, PATCH as adminPatchQuestion } from "@/app/api/admin/questions/route";
import { GET as adminGetReports } from "@/app/api/reports/route";
import { PUT as adminPutGlossary } from "@/app/api/glossary/route";
import { PATCH as adminPatchReport } from "@/app/api/admin/reports/[id]/route";

describe("Phase 2 Step 6: Admin routes & SQLite overrides", () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;
  const prevPassword = process.env.ADMIN_PASSWORD;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insureques-admin-"));
    dbPath = path.join(tmpDir, "test.db");
    process.env.SQLITE_DB_PATH = dbPath;
    process.env.ADMIN_PASSWORD = "test-secret-password";
    resetDbForTests();
    clearQuestionCachesForTests();
    db = createDb(dbPath);
  });

  afterEach(() => {
    db.close();
    resetDbForTests();
    delete process.env.SQLITE_DB_PATH;
    if (prevPassword === undefined) {
      delete process.env.ADMIN_PASSWORD;
    } else {
      process.env.ADMIN_PASSWORD = prevPassword;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("rejects all admin routes without valid ADMIN_PASSWORD", async () => {
    const r1 = await adminGetQuestions(
      new Request("http://localhost:3000/api/admin/questions")
    );
    expect(r1.status).toBe(401);

    const r2 = await adminPatchQuestion(
      new Request("http://localhost:3000/api/admin/questions", {
        method: "PATCH",
        headers: { "x-admin-password": "wrong-password" },
        body: JSON.stringify({ questionId: "Q001" }),
      })
    );
    expect(r2.status).toBe(401);

    const r3 = await adminGetReports(
      new Request("http://localhost:3000/api/reports")
    );
    expect(r3.status).toBe(401);

    const r4 = await adminPutGlossary(
      new Request("http://localhost:3000/api/glossary", {
        method: "PUT",
        body: JSON.stringify({ terms: [] }),
      })
    );
    expect(r4.status).toBe(401);

    const r5 = await adminPatchReport(
      new Request("http://localhost:3000/api/admin/reports/1", {
        method: "PATCH",
        body: JSON.stringify({ status: "resolved" }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(r5.status).toBe(401);
  });

  it("merges SQLite overrides on read without altering questions.corrected.json", async () => {
    const beforeJson = fs.readFileSync(
      path.resolve(process.cwd(), "data/questions.corrected.json"),
      "utf8"
    );

    const res = await adminPatchQuestion(
      new Request("http://localhost:3000/api/admin/questions", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": "test-secret-password",
        },
        body: JSON.stringify({
          questionId: "Q001",
          explanation_ml: "വ്യവസ്ഥ വിശദീകരണം",
          explanation_status: "human-written",
          needs_review: false,
        }),
      })
    );
    expect(res.status).toBe(200);

    const merged = getMergedQuestionById(db, "Q001");
    expect(merged?.explanation_ml).toBe("വ്യവസ്ഥ വിശദീകരണം");
    expect(merged?.explanation_status).toBe("human-written");
    expect(merged?.has_override).toBe(true);

    const afterJson = fs.readFileSync(
      path.resolve(process.cwd(), "data/questions.corrected.json"),
      "utf8"
    );
    expect(afterJson).toBe(beforeJson);
  });
});

