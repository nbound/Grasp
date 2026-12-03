import test from "node:test";
import assert from "node:assert/strict";
import {
  database,
  teacherA,
  teacherB,
  studentA,
  studentB,
  quizA,
  question,
} from "./game-fixture.mjs";
import { gameView, resultRows } from "../../server/src/game/state.js";

test("typed quizzes: validation, scoring, answer privacy, and host approval", async (t) => {
  const f = await database();
  t.after(() => f.close());
  const base = question();
  const qs = [
    {
      ...base,
      question_type: "true_false",
      choices: ["True", "False"],
      correct_index: 0,
    },
    { ...base, question_type: "multiple_selection", correct_indices: [0, 2] },
    {
      ...base,
      question_type: "matching",
      choices: [],
      matching_pairs: [
        { term: "France", match: "Paris" },
        { term: "Italy", match: "Rome" },
      ],
    },
    {
      ...base,
      question_type: "short_answer",
      choices: [],
      acceptable_answers: ["solar energy", "sunlight"],
    },
    {
      ...base,
      question_type: "short_answer",
      choices: [],
      acceptable_answers: ["cat"],
    },
  ];
  const save = (questions) =>
    f.as(teacherA, "select public.save_quiz($1,0,$2,$3)", [
      quizA,
      JSON.stringify({ title: "All types", feedback_mode: "end" }),
      JSON.stringify(questions),
    ]);
  for (const invalid of [
    {
      ...qs[2],
      matching_pairs: Array.from({ length: 5 }, (_, i) => ({
        term: `t${i}`,
        match: `m${i}`,
      })),
    },
    { ...qs[3], acceptable_answers: ["!!!"] },
    { ...qs[1], correct_indices: [0, 0] },
    { ...qs[1], correct_indices: [4] },
    {
      ...qs[2],
      matching_pairs: [
        { term: "X", match: "Y" },
        { term: "X", match: "Z" },
      ],
    },
  ])
    await assert.rejects(save([invalid]));
  await save(qs);
  const sid = await f.host();
  await f.join();
  await f.join(studentB, "Other student");
  const command = async (action, extra = {}) => {
    const d = await f.data(sid);
    return f.command(teacherA, sid, action, {
      revision: d.session.revision,
      ...extra,
    });
  };
  await command("start");
  const answers = [
    0,
    [2, 0],
    ["Paris", "Rome"],
    "It uses SOLAR, energy.",
    "category",
  ];
  for (let i = 0; i < qs.length; i++) {
    const d = await f.data(sid),
      q = d.questions[i];
    const payload = { questionId: q.id, answer: answers[i] };
    if (i === 1) {
      await assert.rejects(
        f.command(studentA, sid, "answer", {
          questionId: q.id,
          answer: [0, 0],
        }),
      );
    }
    if (i === 2) {
      const view = gameView(d, studentA);
      assert.deepEqual(view.question.matchingOptions, ["Paris", "Rome"]);
      assert.equal(view.question.matching_pairs, undefined);
    }
    // Exact sets and pair mappings are required; partial or swapped answers earn no points.
    if (i === 1 || i === 2)
      await f.command(studentB, sid, "answer", {
        questionId: q.id,
        answer: i === 1 ? [0] : ["Rome", "Paris"],
      });
    await f.command(studentA, sid, "answer", payload);
    await f.command(studentA, sid, "answer", payload); // reconnect retry cannot score twice
    const updated = await f.data(sid);
    assert.equal(
      updated.answers.find(
        (a) =>
          a.question_id === q.id &&
          a.player_id ===
            updated.players.find((p) => p.user_id === studentA).id,
      ).is_correct,
      i !== 4,
    );
    const view = gameView(updated, studentA);
    assert.equal(view.feedback, null);
    assert.equal(view.reviewQueue, undefined);
    await command("reveal");
    if (i < qs.length - 1) await command("next");
  }
  let d = await f.data(sid);
  assert.equal(d.players[0].score, 4000);
  assert.equal(d.players.find((p) => p.user_id === studentB).score, 0);
  const host = gameView(d, teacherA);
  assert.equal(host.reviewQueue.length, 1);
  const pending = host.reviewQueue[0];
  await assert.rejects(
    f.command(studentA, sid, "approve", {
      revision: d.session.revision,
      answerId: pending.id,
    }),
    /FORBIDDEN/,
  );
  await assert.rejects(
    f.command(teacherB, sid, "approve", {
      revision: d.session.revision,
      answerId: pending.id,
    }),
    /FORBIDDEN/,
  );
  await command("approve", { answerId: pending.id });
  await command("approve", { answerId: pending.id });
  d = await f.data(sid);
  assert.equal(d.players[0].score, 5000);
  assert.equal(d.players[0].streak, 5);
  assert.equal(gameView(d, teacherA).reviewQueue.length, 0);
  await command("next");
  d = await f.data(sid);
  const rows = resultRows(d);
  assert.equal(rows[2].answer, "France: Paris; Italy: Rome");
  assert.equal(rows[4].answer, "category");
  assert.equal(rows[4].correct, true);
  assert.equal(rows[4].points, 1000);
});

test("2–6 choices and optional partial credit are persisted and scored atomically", async (t) => {
  const f = await database();
  t.after(() => f.close());
  const base = { ...question(), points: 1001 };
  const multi = {
    ...base,
    question_type: "multiple_selection",
    choices: ["A", "B", "C", "D", "E", "F"],
    correct_indices: [0, 5],
  };
  const match = {
    ...base,
    question_type: "matching",
    choices: [],
    matching_pairs: [
      { term: "a", match: "A" },
      { term: "b", match: "B" },
      { term: "c", match: "C" },
      { term: "d", match: "D" },
    ],
  };
  const qs = [
    multi,
    { ...multi, partial_credit: true },
    { ...multi, partial_credit: true },
    { ...multi, partial_credit: true },
    match,
    { ...match, partial_credit: true },
    { ...match, partial_credit: true },
    { ...base, choices: ["A", "B"], correct_index: 1 },
  ];
  const save = (questions) =>
    f.as(teacherA, "select public.save_quiz($1,0,$2,$3)", [
      quizA,
      JSON.stringify({ title: "Partial credit" }),
      JSON.stringify(questions),
    ]);
  for (const choices of [["A"], ["A", "B", "C", "D", "E", "F", "G"]])
    await assert.rejects(save([{ ...multi, choices }]));
  await assert.rejects(save([{ ...multi, correct_indices: [6] }]));
  await save(qs);
  const sid = await f.host();
  await f.join();
  const command = async (action) =>
    f.command(teacherA, sid, action, {
      revision: (await f.data(sid)).session.revision,
    });
  await command("start");
  const responses = [
    [0],
    [0],
    [0, 1, 5],
    [0, 1, 2, 3, 4, 5],
    ["A", "B", "D", "C"],
    ["A", "B", "D", "C"],
    ["A", "B", "C", "D"],
    1,
  ];
  const points = [0, 500, 500, 0, 0, 500, 1001, 1001];
  let total = 0;
  for (let i = 0; i < qs.length; i++) {
    const d = await f.data(sid),
      q = d.questions[i];
    assert.equal(q.partial_credit, !!qs[i].partial_credit);
    const payload = { questionId: q.id, answer: responses[i] };
    await f.command(studentA, sid, "answer", payload);
    await f.command(studentA, sid, "answer", payload);
    const next = await f.data(sid);
    const answer = next.answers.find((a) => a.question_id === q.id);
    assert.equal(answer.points_awarded, points[i]);
    total += points[i];
    assert.equal(next.players[0].score, total);
    assert.equal(gameView(next, teacherA).answerCount, 1);
    await command("reveal");
    await command("next");
  }
  assert.equal((await f.data(sid)).session.phase, "results");
});
