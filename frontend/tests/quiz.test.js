import test from 'node:test'
import assert from 'node:assert/strict'
import {
  changeQuestionType,
  validateQuiz,
  emptyQuestion,
} from '../src/features/quizzes/model.js'
const question = () => ({
  ...emptyQuestion(),
  prompt: 'A question?',
  choices: ['A', 'B', 'C', 'D'],
})

test('mixed formats validate and switching types resets incompatible answers', () => {
  const legacy = question()
  delete legacy.question_type
  const tf = {
    ...question(),
    ...changeQuestionType('true_false'),
    correct_index: 1,
  }
  const blank = {
    ...question(),
    ...changeQuestionType('fill_in_blank'),
    correct_answer: 'New York',
  }
  assert.equal(emptyQuestion().question_type, 'multiple_choice')
  assert.equal(validateQuiz({ title: 'Mixed' }, [legacy, tf, blank]), '')
  assert.equal(
    validateQuiz({ title: 'Mixed' }, [
      {
        ...blank,
        ...changeQuestionType('multiple_choice'),
        choices: legacy.choices,
      },
    ]),
    '',
  )
  for (const invalid of [
    { ...tf, correct_index: 2 },
    { ...tf, choices: ['Yes', 'No'] },
    { ...blank, correct_answer: ' \t\n' },
    { ...blank, correct_answer: 'x'.repeat(1001) },
    { ...blank, correct_answer: null },
    { ...legacy, question_type: 'unknown' },
  ])
    assert.ok(validateQuiz({ title: 'Mixed' }, [invalid]))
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
