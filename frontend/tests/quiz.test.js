import test from 'node:test'
import assert from 'node:assert/strict'
import { validateQuiz, emptyQuestion } from '../src/features/quizzes/model.js'
const question = () => ({
  ...emptyQuestion(),
  prompt: 'A question?',
  choices: ['A', 'B', 'C', 'D'],
})
test('quiz validation accepts fixed-points untimed and timed questions', () => {
  assert.equal(validateQuiz({ title: 'Quiz' }, [question()]), '')
  assert.equal(
    validateQuiz({ title: 'Quiz' }, [
      { ...question(), time_limit_seconds: null, points: 0 },
    ]),
    '',
  )
})
test('quiz validation rejects invalid answers, missing choices, timer bounds and empty drafts', () => {
  for (const questions of [
    [],
    [{ ...question(), correct_index: 4 }],
    [{ ...question(), choices: ['A', '', 'C', 'D'] }],
    [{ ...question(), time_limit_seconds: 1 }],
    [{ ...question(), points: -1 }],
  ])
    assert.ok(validateQuiz({ title: 'Quiz' }, questions))
})

test('typed question validation enforces matching limits and answer keys', () => {
  const typed = (question_type, patch) => ({
    ...question(),
    question_type,
    ...patch,
  })
  const valid = [
    typed('true_false', { choices: ['True', 'False'] }),
    typed('multiple_selection', { correct_indices: [0, 2] }),
    typed('matching', {
      choices: [],
      matching_pairs: [{ term: 'A', match: 'B' }],
    }),
    typed('short_answer', {
      choices: [],
      acceptable_answers: ['solar energy', 'sunlight'],
    }),
  ]
  assert.equal(validateQuiz({ title: 'Types' }, valid), '')
  for (const q of [
    typed('multiple_selection', { correct_indices: [] }),
    typed('multiple_selection', { correct_indices: [0, 0] }),
    typed('matching', {
      matching_pairs: Array.from({ length: 5 }, (_, i) => ({
        term: `T${i}`,
        match: `M${i}`,
      })),
    }),
    typed('short_answer', { acceptable_answers: ['!!!'] }),
    typed('unknown', {}),
  ])
    assert.ok(validateQuiz({ title: 'Types' }, [q]))
})

test('choice types accept 2–6 options and bound correct indices to the options', () => {
  for (const kind of ['multiple_choice', 'multiple_selection'])
    for (const n of [2, 4, 6]) {
      const q = {
        ...question(),
        question_type: kind,
        choices: Array.from({ length: n }, (_, i) => `Option ${i}`),
        correct_index: n - 1,
        correct_indices: [n - 1],
      }
      assert.equal(validateQuiz({ title: 'Quiz' }, [q]), '')
      assert.ok(
        validateQuiz({ title: 'Quiz' }, [
          { ...q, correct_index: n, correct_indices: [n] },
        ]),
      )
    }
  for (const n of [1, 7])
    assert.ok(
      validateQuiz({ title: 'Quiz' }, [
        { ...question(), choices: Array.from({ length: n }, () => 'Option') },
      ]),
    )
})
