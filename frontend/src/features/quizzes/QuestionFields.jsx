const questionTypes = {
  multiple_choice: 'Multiple Choice',
  true_false: 'True / False',
  multiple_selection: 'Multiple Selection',
  matching: 'Matching',
  short_answer: 'Short Answer',
}
export function QuestionFields({ question: q, index, onChange }) {
  const kind = q.question_type || 'multiple_choice'
  return (
    <>
      <label>
        Question Type
        <select
          aria-label="Question Type"
          value={kind}
          onChange={(e) =>
            onChange({
              question_type: e.target.value,
              choices:
                e.target.value === 'true_false'
                  ? ['True', 'False']
                  : e.target.value === 'multiple_choice' ||
                      e.target.value === 'multiple_selection'
                    ? ['', '', '', '']
                    : [],
              partial_credit: false,
              correct_index: 0,
              correct_indices: [0],
              matching_pairs: [{ term: '', match: '' }],
              acceptable_answers: [''],
            })
          }
        >
          {Object.entries(questionTypes).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {['multiple_choice', 'multiple_selection', 'true_false'].includes(
        kind,
      ) && (
        <fieldset className="stack">
          <legend>
            {kind === 'multiple_selection'
              ? 'Choices · Select All Correct Answers'
              : 'Choices · Select the Correct Answer'}
          </legend>
          {q.choices.map((choice, c) => (
            <div className="choice-editor" key={c}>
              <input
                type={kind === 'multiple_selection' ? 'checkbox' : 'radio'}
                name={`correct-${index}`}
                aria-label={`Choice ${c + 1} is correct for question ${index + 1}`}
                checked={
                  kind === 'multiple_selection'
                    ? (q.correct_indices || []).includes(c)
                    : q.correct_index === c
                }
                onChange={() =>
                  onChange(
                    kind === 'multiple_selection'
                      ? {
                          correct_indices: (q.correct_indices || []).includes(c)
                            ? q.correct_indices.filter((i) => i !== c)
                            : [...(q.correct_indices || []), c].sort(),
                        }
                      : { correct_index: c },
                  )
                }
              />
              <label>
                Choice {c + 1}
                <input
                  required
                  maxLength={1000}
                  readOnly={kind === 'true_false'}
                  value={choice}
                  onChange={(e) =>
                    onChange({
                      choices: q.choices.map((v, i) =>
                        i === c ? e.target.value : v,
                      ),
                    })
                  }
                />
              </label>
              {kind !== 'true_false' && (
                <button
                  type="button"
                  disabled={q.choices.length <= 2}
                  aria-label={`Remove choice ${c + 1}`}
                  onClick={() =>
                    onChange({
                      choices: q.choices.filter((_, i) => i !== c),
                      correct_index:
                        q.correct_index === c
                          ? 0
                          : q.correct_index > c
                            ? q.correct_index - 1
                            : q.correct_index,
                      correct_indices: (q.correct_indices || [])
                        .filter((i) => i !== c)
                        .map((i) => (i > c ? i - 1 : i)),
                    })
                  }
                >
                  Remove
                </button>
              )}
            </div>
          ))}
          {kind !== 'true_false' && (
            <button
              type="button"
              disabled={q.choices.length >= 6}
              onClick={() => onChange({ choices: [...q.choices, ''] })}
            >
              Add Choice
            </button>
          )}
        </fieldset>
      )}
      {['matching', 'multiple_selection'].includes(kind) && (
        <div>
          <label className="check">
            <input
              type="checkbox"
              checked={!!q.partial_credit}
              onChange={(e) => onChange({ partial_credit: e.target.checked })}
            />
            Allow Partial Credit
          </label>
          <p>
            {kind === 'matching'
              ? 'Points × correctly matched pairs ÷ total pairs.'
              : 'Points × (correct selections − incorrect selections) ÷ total correct options, with a minimum of zero.'}{' '}
            Points are rounded down. With partial credit off, all answers must
            be correct.
          </p>
        </div>
      )}
      {kind === 'matching' && (
        <fieldset className="stack">
          <legend>Term Pairs (1–4)</legend>
          {(q.matching_pairs || []).map((pair, i) => (
            <div key={i} className="form-grid">
              <label>
                Term {i + 1}
                <input
                  required
                  maxLength={1000}
                  value={pair.term}
                  onChange={(e) =>
                    onChange({
                      matching_pairs: q.matching_pairs.map((p, j) =>
                        i === j ? { ...p, term: e.target.value } : p,
                      ),
                    })
                  }
                />
              </label>
              <label>
                Match {i + 1}
                <input
                  required
                  maxLength={1000}
                  value={pair.match}
                  onChange={(e) =>
                    onChange({
                      matching_pairs: q.matching_pairs.map((p, j) =>
                        i === j ? { ...p, match: e.target.value } : p,
                      ),
                    })
                  }
                />
              </label>
              <button
                type="button"
                disabled={q.matching_pairs.length === 1}
                onClick={() =>
                  onChange({
                    matching_pairs: q.matching_pairs.filter((_, j) => i !== j),
                  })
                }
              >
                Remove Pair {i + 1}
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={q.matching_pairs.length >= 4}
            onClick={() =>
              onChange({
                matching_pairs: [...q.matching_pairs, { term: '', match: '' }],
              })
            }
          >
            Add Pair
          </button>
        </fieldset>
      )}
      {kind === 'short_answer' && (
        <fieldset className="stack">
          <legend>Acceptable Answers</legend>
          <p>
            One keyword or phrase per answer. Matching ignores case and
            punctuation and uses whole words. Unmatched answers can be approved
            during the quiz.
          </p>
          {(q.acceptable_answers || []).map((answer, i) => (
            <div key={i}>
              <label>
                Acceptable Answer {i + 1}
                <input
                  required
                  maxLength={1000}
                  value={answer}
                  onChange={(e) =>
                    onChange({
                      acceptable_answers: q.acceptable_answers.map((a, j) =>
                        i === j ? e.target.value : a,
                      ),
                    })
                  }
                />
              </label>
              <button
                type="button"
                disabled={q.acceptable_answers.length === 1}
                onClick={() =>
                  onChange({
                    acceptable_answers: q.acceptable_answers.filter(
                      (_, j) => i !== j,
                    ),
                  })
                }
              >
                Remove Answer {i + 1}
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={q.acceptable_answers.length >= 50}
            onClick={() =>
              onChange({ acceptable_answers: [...q.acceptable_answers, ''] })
            }
          >
            Add Acceptable Answer
          </button>
        </fieldset>
      )}
    </>
  )
}
