export const emptyQuestion = () => ({
  question_type: 'multiple_choice',
  correct_answer: null,
  prompt: '',
  choices: ['', '', '', ''],
  correct_index: 0,
  explanation: '',
  points: 1000,
  time_limit_seconds: 30,
})
export function changeQuestionType(question_type) {
  return {
    question_type,
    choices:
      question_type === 'true_false'
        ? ['True', 'False']
        : question_type === 'fill_in_blank'
          ? []
          : ['', '', '', ''],
    correct_index: question_type === 'fill_in_blank' ? null : 0,
    correct_answer: question_type === 'fill_in_blank' ? '' : null,
  }
}
export function validateQuiz(quiz, questions) {
  if (!quiz.title.trim() || quiz.title.length > 200)
    return 'Give your quiz a title of 1–200 characters.'
  if (!questions.length || questions.length > 100)
    return 'Include 1–100 questions.'
  for (const [i, q] of questions.entries()) {
    const prefix = `Question ${i + 1}: `
    if (!q.prompt.trim() || q.prompt.length > 5000)
      return prefix + 'enter a prompt of 1–5000 characters.'
    const type = q.question_type ?? 'multiple_choice'
    if (!['multiple_choice', 'true_false', 'fill_in_blank'].includes(type))
      return prefix + 'choose a supported question type.'
    if (type === 'fill_in_blank') {
      if (
        typeof q.correct_answer !== 'string' ||
        !q.correct_answer.trim() ||
        q.correct_answer.length > 1000
      )
        return prefix + 'provide a correct answer of 1–1000 characters.'
    } else {
      const count = type === 'true_false' ? 2 : 4
      if (
        !Array.isArray(q.choices) ||
        q.choices.length !== count ||
        q.choices.some(
          (c) => typeof c !== 'string' || !c.trim() || c.length > 1000,
        )
      )
        return (
          prefix +
          `provide ${count === 4 ? 'four' : 'two'} nonempty choices (up to 1000 characters each).`
        )
      if (
        type === 'true_false' &&
        (q.choices[0] !== 'True' || q.choices[1] !== 'False')
      )
        return prefix + 'True/False choices must be True and False.'
      if (
        !Number.isInteger(q.correct_index) ||
        q.correct_index < 0 ||
        q.correct_index >= count
      )
        return prefix + 'choose the correct answer.'
    }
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
