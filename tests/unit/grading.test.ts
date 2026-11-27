import { describe, expect, it } from "vitest";
import { gradeAnswers } from "@/lib/grading";

const items = [
  { examQuestionId: 1, subjectId: 10, correctPosition: 1, selected: 1 }, // correct
  { examQuestionId: 2, subjectId: 10, correctPosition: 2, selected: 3 }, // wrong
  { examQuestionId: 3, subjectId: 20, correctPosition: 4, selected: null }, // unanswered
  { examQuestionId: 4, subjectId: 20, correctPosition: 1, selected: 1 }, // correct
];

describe("gradeAnswers", () => {
  it("counts correct / wrong / unanswered", () => {
    const r = gradeAnswers(items, { negativeMarking: 0, coefficients: {} });
    expect(r).toMatchObject({ total: 4, correct: 2, wrong: 1, unanswered: 1 });
    expect(r.percentageX100).toBe(5000);
  });

  it("applies negative marking", () => {
    const r = gradeAnswers(items, { negativeMarking: 1 / 3, coefficients: {} });
    // (2 - 1/3) / 4 = 41.67%
    expect(r.percentageX100).toBe(4167);
  });

  it("can produce negative percentages", () => {
    const r = gradeAnswers([{ examQuestionId: 1, subjectId: 1, correctPosition: 1, selected: 2 }], {
      negativeMarking: 0.25,
      coefficients: {},
    });
    expect(r.percentageX100).toBe(-2500);
  });

  it("applies subject coefficients", () => {
    const r = gradeAnswers(items, { negativeMarking: 0, coefficients: { "10": 3, "20": 1 } });
    // earned = 3 (q1) + 1 (q4) = 4 ; max = 3+3+1+1 = 8
    expect(r.percentageX100).toBe(5000);
    const r2 = gradeAnswers(items, { negativeMarking: 0, coefficients: { "10": 1, "20": 3 } });
    // earned = 1 + 3 = 4 ; max = 1+1+3+3 = 8
    expect(r2.percentageX100).toBe(5000);
    const r3 = gradeAnswers(items.slice(0, 1), { negativeMarking: 0, coefficients: { "10": 2 } });
    expect(r3.percentageX100).toBe(10000);
  });

  it("marks each question", () => {
    const r = gradeAnswers(items, { negativeMarking: 0, coefficients: {} });
    expect(r.perQuestion.map((p) => p.isCorrect)).toEqual([true, false, null, true]);
  });

  it("handles an empty exam", () => {
    expect(gradeAnswers([], { negativeMarking: 0, coefficients: {} }).percentageX100).toBe(0);
  });
});
