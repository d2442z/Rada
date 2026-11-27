/**
 * Pure grading logic (no I/O) so it can be unit-tested.
 * Negative marking and subject coefficients come from per-exam settings.
 */
import type { ExamSettings } from "@/db/schema";

export type GradeItem = {
  examQuestionId: number;
  subjectId: number | null;
  correctPosition: number;
  selected: number | null;
};

export type GradeResult = {
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  /** percentage * 100 as an integer; may be negative with negative marking */
  percentageX100: number;
  perQuestion: { examQuestionId: number; isCorrect: boolean | null }[];
};

export function gradeAnswers(items: GradeItem[], settings: ExamSettings): GradeResult {
  let correct = 0;
  let wrong = 0;
  let unanswered = 0;
  let earned = 0;
  let max = 0;
  const perQuestion: GradeResult["perQuestion"] = [];

  for (const it of items) {
    const coef = settings.coefficients[String(it.subjectId)] ?? 1;
    max += coef;
    if (it.selected === null || it.selected === undefined) {
      unanswered++;
      perQuestion.push({ examQuestionId: it.examQuestionId, isCorrect: null });
    } else if (it.selected === it.correctPosition) {
      correct++;
      earned += coef;
      perQuestion.push({ examQuestionId: it.examQuestionId, isCorrect: true });
    } else {
      wrong++;
      earned -= coef * settings.negativeMarking;
      perQuestion.push({ examQuestionId: it.examQuestionId, isCorrect: false });
    }
  }

  const pct = max > 0 ? (earned / max) * 100 : 0;
  return {
    total: items.length,
    correct,
    wrong,
    unanswered,
    percentageX100: Math.round(pct * 100),
    perQuestion,
  };
}
