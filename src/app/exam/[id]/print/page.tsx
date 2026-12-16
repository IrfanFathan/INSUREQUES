import { notFound, redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getExamPublic } from "@/lib/exam";
import { OPTION_INDEX_LABEL, OPTION_KEYS } from "@/lib/labels";
import { buildPrintablePaperChunks } from "@/lib/print";
import { getServerSession } from "@/lib/server-session";
import { PrintTriggerButton } from "@/components/PrintTriggerButton";

export const dynamic = "force-dynamic";

export default async function PrintExamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  const { id } = await params;
  const db = getDb();
  const data = getExamPublic(db, id, session.user.id);
  if (!data) {
    notFound();
  }

  const { exam, questions } = data;
  const chunks = buildPrintablePaperChunks(questions, 25);

  return (
    <div lang="en" className="mx-auto max-w-3xl bg-white p-4 text-black sm:p-6">
      <div className="no-print mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-lg font-bold tabular-nums">
            Printable Mock Paper ({exam.questionCount} Questions)
          </h1>
          <p className="text-helper text-slate-600 tabular-nums">
            Time limit: {exam.timeLimitMinutes} minutes • Page break every 25
            questions • No answers or source images included
          </p>
        </div>
        <PrintTriggerButton />
      </div>

      {chunks.map((group, groupIdx) => (
        <div
          key={groupIdx}
          className={groupIdx < chunks.length - 1 ? "print-page-break" : ""}
        >
          <div className="mb-4 border-b border-black pb-2">
            <h2 className="text-base font-bold tabular-nums">
              InsureQues Malayalam Mock Exam — Section {groupIdx + 1} (Q
              {groupIdx * 25 + 1}–{groupIdx * 25 + group.length})
            </h2>
            <p className="text-helper tabular-nums">
              Exam ID: {exam.id} | Time: {exam.timeLimitMinutes} min
            </p>
          </div>

          <ol className="space-y-4">
            {group.map((q) => (
              <li key={q.id} className="break-inside-avoid text-sm">
                <p className="font-semibold tabular-nums">
                  {q.number}.{" "}
                  <span className="text-helper font-normal tabular-nums">({q.id})</span>{" "}
                  <span lang="ml" className="whitespace-pre-line text-ml-body font-normal">
                    {q.question_ml}
                  </span>
                </p>
                <div className="mt-1.5 grid grid-cols-1 gap-1 pl-5 sm:grid-cols-2">
                  {OPTION_KEYS.map((key) => (
                    <div key={key} className="text-helper">
                      <span className="font-semibold tabular-nums">
                        ({OPTION_INDEX_LABEL[key]})
                      </span>{" "}
                      <span lang="ml" className="text-ml-body">{q.options[key]}</span>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
