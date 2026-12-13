# Teacher workspace

Open `/teacher` and select **Create Quiz +**. Add a title and at least one question, choose the correct answers, and enter any explanation students should see in feedback or study. Set question order and points before saving. A quiz supports 1–100 questions, and each question supports 0–10,000 points.

## Question types

| Type | Authoring and grading |
| --- | --- |
| Multiple choice | Add 2–6 options and select one correct answer. |
| True or false | Choose which of the two fixed options is correct. |
| Multiple selection | Add 2–6 options and mark at least one correct. Full credit requires the exact set. With partial credit enabled, subtract the number of incorrect selections from the number of correct selections, with a minimum of zero. Divide by the total number of correct options, multiply by the question's points, and round down. |
| Matching | Add 1–4 pairs with unique terms and unique matches. Full credit requires every pair. Optional partial credit awards the proportion of correctly matched pairs, rounded down to a whole point. |
| Short answer | Enter 1–50 acceptable words or phrases. A response earns full credit when it includes any complete entry after case, punctuation and whitespace normalization. For example, `solar energy` matches `It uses SOLAR, ENERGY!`. Grading uses literal words and phrases, so the teacher can approve unmatched responses from the review queue. |

## Game settings and quiz management

- **Teams** totals points by team. **1v1** requires exactly two joined students. **Free for All** ranks individual scores.
- Pick **Instant, After Submitting**, **After Each Question**, or **End of Game** to control when students see feedback. See [feedback and scores](live-games.md#feedback-and-scores).
- Enable the timer to set per-question limits from 5 to 600 seconds. The default limit is 30 seconds. With the timer off, the host closes each question.
- Once a quiz has been hosted, its questions become read-only to preserve past results. Use **Duplicate** to make an editable copy. **Archive** hides a hosted quiz from the dashboard and preserves its sessions. **Delete** is available for unhosted quizzes.

## Host a session

1. Select **Host** on a saved quiz with questions and share the six-digit PIN. Wait for students to appear in the lobby, then start.
2. Track answer counts and, for choice questions, the distribution by option. Close the question manually or wait for its timer. Advance when the class is ready.
3. Use **Review Short Answers** to approve a pending response and award full points. The session host can review submissions from earlier questions and can still approve them from results before the session expires.
4. Advance after the last question or end the game early to open results. Reopen past games from `/teacher/sessions` and download the class CSV. See [results and study](results-and-study.md).
