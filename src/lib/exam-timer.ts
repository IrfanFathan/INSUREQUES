export interface ExamTimerGuardInput {
  examId: string | null;
  hasResult: boolean;
  submitError: string | null;
  submitting: boolean;
  secondsLeft: number;
}

/**
 * Prevents auto-submit from looping when grading fails at 00:00.
 */
export function shouldAutoSubmitExam(input: ExamTimerGuardInput): boolean {
  if (!input.examId || input.hasResult || input.submitError || input.submitting) {
    return false;
  }
  return input.secondsLeft <= 0;
}

