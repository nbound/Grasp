import test from "node:test";
import assert from "node:assert/strict";
import { studyRepository, studyStreak } from "../src/study.js";

test("study streak preserves earned rewards after a missed day", () => {
  const days = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-05"];
  assert.deepEqual(studyStreak(days, new Date("2026-11-06T15:00:00Z")), {
    streak: 1,
    longest: 3,
  });
});

test("study review renders mistakes for all question formats", async () => {
  const rows = [
    {
      selected_index: 0,
      questions: { choices: ["One", "Two"], correct_index: 1 },
    },
    {
      selected_index: 1,
      questions: {
        question_type: "true_false",
        choices: ["True", "False"],
        correct_index: 0,
      },
    },
    {
      answer_text: "York",
      questions: {
        question_type: "fill_in_blank",
        choices: [],
        correct_answer: "New York",
      },
    },
  ].map((row, index) => ({
    ...row,
    question_id: String(index),
    is_correct: false,
    created_at: "2026-12-01",
  }));
  const admin = {
    from(table) {
      const query = {
        select(fields) {
          if (table === "answers") {
            assert.ok(fields.includes("answer_text"));
            assert.ok(fields.includes("question_type"));
            assert.ok(fields.includes("correct_answer"));
          }
          return query;
        },
        eq: () => query,
        order: () => query,
        limit: async () => ({ data: table === "answers" ? rows : [] }),
        maybeSingle: async () => ({ data: null }),
      };
      return query;
    },
  };
  const result = await studyRepository(admin).study({ id: "student" });
  assert.deepEqual(
    result.mistakes.map(({ answer, correctAnswer }) => [answer, correctAnswer]),
    [
      ["One", "Two"],
      ["False", "True"],
      ["York", "New York"],
    ],
  );
});
