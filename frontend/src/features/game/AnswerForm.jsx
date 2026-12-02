import { useState } from 'react'
export function AnswerForm({
  question,
  disabled,
  submitted,
  response,
  onSubmit,
}) {
  const [draft, setDraft] = useState(
    question.type === 'matching'
      ? question.choices.map(() => '')
      : question.type === 'multiple_selection'
        ? []
        : '',
  )
  const value = submitted ? response : draft
  return (
    <form
      className="grasp-card stack"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(draft)
      }}
    >
      {question.type === 'short_answer' && (
        <label>
          Your Answer
          <textarea
            required
            maxLength={2000}
            disabled={disabled}
            value={value || ''}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
      )}
      {question.type === 'multiple_selection' && (
        <fieldset className="stack">
          <legend>Select All Correct Answers</legend>
          {question.choices.map((choice, i) => (
            <label className="check" key={i}>
              <input
                type="checkbox"
                checked={(value || []).includes(i)}
                disabled={disabled}
                onChange={() =>
                  setDraft(
                    draft.includes(i)
                      ? draft.filter((v) => v !== i)
                      : [...draft, i].sort(),
                  )
                }
              />
              {choice}
            </label>
          ))}
        </fieldset>
      )}
      {question.type === 'matching' && (
        <fieldset className="stack">
          <legend>Match Each Term</legend>
          {question.choices.map((term, i) => (
            <label key={i}>
              {term}
              <select
                aria-label={term}
                required
                disabled={disabled}
                value={value?.[i] || ''}
                onChange={(e) =>
                  setDraft(draft.map((v, j) => (i === j ? e.target.value : v)))
                }
              >
                <option value="">Choose a match</option>
                {question.matchingOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </fieldset>
      )}
      <button
        className="grasp-button"
        disabled={
          disabled || (question.type === 'multiple_selection' && !draft.length)
        }
      >
        {submitted ? 'Answer Submitted' : 'Submit Answer'}
      </button>
    </form>
  )
}
