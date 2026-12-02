export const emptyQuestion = () => ({
  question_type: 'multiple_choice',
  partial_credit: false,
  correct_indices: [],
  matching_pairs: [],
  acceptable_answers: [],
  prompt: '',
  choices: ['', '', '', ''],
  correct_index: 0,
  explanation: '',
  points: 1000,
  time_limit_seconds: 30,
})
export function validateQuiz(quiz, questions) {
  if (!quiz.title.trim() || quiz.title.length > 200)
    return 'Give your quiz a title of 1–200 characters.'
  if (!questions.length || questions.length > 100)
    return 'Include 1–100 questions.'
  for (const [i, q] of questions.entries()) {
    const prefix = `Question ${i + 1}: `
    if (!q.prompt.trim() || q.prompt.length > 5000)
      return prefix + 'enter a prompt of 1–5000 characters.'
    const kind = q.question_type || 'multiple_choice'
    if (
      ![
        'multiple_choice',
        'true_false',
        'multiple_selection',
        'matching',
        'short_answer',
      ].includes(kind)
    )
      return prefix + 'choose a supported question type.'
    if (
      ['multiple_choice', 'true_false', 'multiple_selection'].includes(kind)
    ) {
      if (
        (kind === 'true_false'
          ? q.choices.length !== 2
          : q.choices.length < 2 || q.choices.length > 6) ||
        q.choices.some((c) => !c.trim() || c.length > 1000)
      )
        return prefix + 'provide nonempty choices (up to 1000 characters each).'
      if (
        kind === 'true_false' &&
        JSON.stringify(q.choices) !== JSON.stringify(['True', 'False'])
      )
        return prefix + 'use True and False choices.'
      if (kind === 'multiple_selection') {
        if (
          !q.correct_indices?.length ||
          new Set(q.correct_indices).size !== q.correct_indices.length ||
          q.correct_indices.some(
            (i) => !Number.isInteger(i) || i < 0 || i >= q.choices.length,
          )
        )
          return prefix + 'select at least one correct choice.'
      } else if (
        !Number.isInteger(q.correct_index) ||
        q.correct_index < 0 ||
        q.correct_index >= q.choices.length
      )
        return prefix + 'choose the correct answer.'
    }
    if (kind === 'matching') {
      const pairs = q.matching_pairs
      if (
        !pairs?.length ||
        pairs.length > 4 ||
        pairs.some(
          (p) =>
            !p.term.trim() ||
            !p.match.trim() ||
            p.term.length > 1000 ||
            p.match.length > 1000,
        ) ||
        new Set(pairs.map((p) => p.term)).size !== pairs.length ||
        new Set(pairs.map((p) => p.match)).size !== pairs.length
      )
        return (
          prefix +
          'provide 1–4 unique, nonempty term pairs (up to 1000 characters each).'
        )
    }
    if (
      kind === 'short_answer' &&
      (!q.acceptable_answers?.length ||
        q.acceptable_answers.length > 50 ||
        q.acceptable_answers.some(
          (a) => !/[\p{L}\p{N}]/u.test(a) || a.length > 1000,
        ))
    )
      return (
        prefix +
        'provide 1–50 acceptable keywords or phrases (up to 1000 characters each).'
      )
    if (q.explanation.length > 5000)
      return prefix + 'shorten the explanation to 5000 characters.'
    if (!Number.isInteger(q.points) || q.points < 0 || q.points > 10000)
      return prefix + 'points must be 0–10000.'
    if (
      q.time_limit_seconds !== null &&
      (!Number.isInteger(q.time_limit_seconds) ||
        q.time_limit_seconds < 5 ||
        q.time_limit_seconds > 600)
    )
      return prefix + 'timer must be 5–600 seconds.'
  }
  return ''
}
