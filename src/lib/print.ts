import type { PublicQuestion, QuestionOptions } from "./types";

export interface PrintableQuestionItem {
  number: number;
  id: string;
  question_ml: string;
  options: QuestionOptions;
}

export function buildPrintablePaperChunks(
  questions: PublicQuestion[],
  chunkSize: number = 25
): PrintableQuestionItem[][] {
  const chunks: PrintableQuestionItem[][] = [];
  for (let i = 0; i < questions.length; i += chunkSize) {
    const slice = questions.slice(i, i + chunkSize).map((q, idx) => ({
      number: i + idx + 1,
      id: q.id,
      question_ml: q.question_ml,
      options: {
        a: q.options.a,
        b: q.options.b,
        c: q.options.c,
        d: q.options.d,
      },
    }));
    chunks.push(slice);
  }
  return chunks;
}

