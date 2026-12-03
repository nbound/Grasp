# Gameplay protocol v1

All sockets authenticate with `auth: { accessToken }`. The server verifies the token
using Supabase Auth for the handshake, every operation, and idle revalidation.
Never send a user ID, player ID, score, correctness, team assignment or response time
as authority. Existing lobby events are documented in `student-socket-contract.md`.

Every request below requires an acknowledgement. Success is `{ ok: true, data }`;
failure is `{ ok: false, error: { code } }`. Do not buffer operations while offline.
On reconnect or uncertain delivery, request `game_sync` before retrying.

| Event         | Request                                                               | Success data                                                      |
| ------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `host_create` | `quizId`, optional `maxPlayers`, `teamCount`, stable UUID `requestId` | `sessionId`, `lobby` (or recovered `state`)                       |
| `game_sync`   | `sessionId`                                                           | `state`; also subscribes the verified host/player to that session |
| `game_start`  | `sessionId`, current `revision`                                       | `{}`                                                              |
| `game_reveal` | `sessionId`, current `revision`                                       | `{}`                                                              |
| `game_next`   | `sessionId`, current `revision`                                       | `{}`                                                              |
| `game_end`    | `sessionId`, current `revision`                                       | `{}`                                                              |
| `game_answer` | `sessionId`, `questionId`, zero-based `choice`, UUID `requestId`      | `accepted: true`, `duplicate: boolean`                            |

`game_update` pushes the complete audience-filtered state. It includes protocol
`version: 1`, session ID, revision, phase, roster/presence, own player/team IDs,
current public question, own submission status, deadline/server clock, and only
the currently releasable feedback, scoreboard and result rows. Clients discard
older revisions. Equal revisions may carry updated connection presence.

Phases: `lobby -> question -> feedback -> question ... -> results`. The feedback
transition locks answers atomically. A timer closes the question at the database
deadline even if the interval scheduler was interrupted; sync recovers overdue state.
Ending early includes unanswered questions in reports with zero attempts/points.

Host operations use revision checks to prevent repeated transitions. A stale request
returns `STALE_VERSION`; sync and review before retrying. Answer identity is the
durable `(player_id, question_id)` uniqueness constraint. A same-choice retry succeeds
without rescoring even after the phase advances; a different choice returns
`ALREADY_ANSWERED`. Accepted answers commit before acknowledgements. Attempt count is
one; missing answers are zero. Client-supplied time and score fields are ignored.

Correct answers award the question's fixed points. Wrong/missing answers award zero.
Consecutive correct answers create a visual streak; a wrong or missed question resets
it. Team totals are sums of member points. Duel requires exactly two players; free for
all ranks individuals. Ties share rank. No speed/streak/cosmetic multiplier exists.

Instant feedback discloses only the submitting player's outcome while the question
is open. After-question feedback is released at lock. End-of-game feedback keeps keys,
outcomes and scoreboards hidden until results. Raw player scores and answers are not
available to students through PostgREST. Teachers may read their own answer keys.

Errors include `UNAUTHORIZED`, `FORBIDDEN`, `INVALID_INPUT`, `BAD_PIN`,
`DUPLICATE_NICKNAME`, `SESSION_FULL`, `SESSION_CLOSED`, `SERVER_BUSY`, `RATE_LIMITED`,
`STALE_VERSION`, `INVALID_PHASE`, `EMPTY_QUIZ`, `NEED_PLAYERS`, `WRONG_QUESTION`,
`ANSWER_CLOSED`, `ALREADY_ANSWERED`, `NOT_FOUND`, and `SERVER_ERROR`.
Database/provider details and credentials are never returned in socket errors.

## HTTP

All `/api/*` endpoints require a Bearer access token. Exact frontend origins only;
responses use `Cache-Control: no-store`. Validation failures use a JSON `error.code`.

- `POST /api/teacher/enroll { code }`: confirmed permanent account + administrator invitation.
- `GET /api/history?role=teacher`: owned sessions, up to 100. Omit role for own player history.
- `GET /api/sessions/:id/results.csv`: finished session, host gets class rows; player gets only own rows.
- `GET /api/study`: own completed-game mistakes, recent accuracy, persistent study-day rewards.
- `POST /api/study/cosmetics { theme, avatar }`: select only earned inventory.

AI drafting, slide extraction, tutoring and generated-practice routes have been removed.
Historical practice records remain in the database and continue to count toward own
study totals; the application cannot create or answer new practice sets.

## Additional question types

Apply `20261202000000_question_types.sql` and
`20261203000000_question_credit_options.sql` before deploying the updated frontend
and server. Existing questions default to `multiple_choice`.

`save_quiz` accepts `question_type` on each question:

- `multiple_choice`: 2–6 `choices` (default 4) and `correct_index`.
- `true_false`: `choices: ["True", "False"]`, with `correct_index` 0 or 1.
- `multiple_selection`: 2–6 `choices` (default 4) and nonempty, unique
  `correct_indices`. With `partial_credit: false` (default), students must select
  the exact correct set. When enabled, points are rounded down from
  `points × max(0, correct selections − incorrect selections) / total correct options`.
- `matching`: 1–4 `matching_pairs`, each with a unique `term` and `match`.
  Every pairing must be correct for points by default. With `partial_credit: true`,
  points are rounded down from `points × correct pairs / total pairs`. Student snapshots contain the terms
  and a separately sorted `matchingOptions` list, never the answer mapping.
- `short_answer`: 1–50 `acceptable_answers` keywords or phrases. Any one entry
  matches when its complete normalized words appear together in the response.
  Case, punctuation, and repeated whitespace are ignored. For example, `solar
  energy` matches `It uses SOLAR, ENERGY!`, but `cat` does not match `category`.
  Matching is keyword based, not semantic or negation aware.

For new types, `game_answer` takes `answer`: an integer for true/false, an array
of choice indices for multiple selection, an array of match strings in term
order for matching, or text (up to 2000 characters) for short answer. Legacy
`choice` remains supported. Command acknowledgements also include an updated,
audience-filtered `state` so clients do not need a second sync request. Answer identity and the first submission remain
immutable across reconnects.

Unmatched short answers receive `review_status: pending`. Only the session host
receives `reviewQueue`, including responses from earlier questions. The host can
send `game_approve` with `sessionId`, current `revision`, and `answerId` during
the quiz or on results before expiry. Approval atomically updates the stored
answer, player score, and streak; retries cannot award points twice. Unapproved
answers keep zero points. Student correctness, review status, and totals follow
the quiz's configured feedback timing. Results, exports, and study history use
the approved answer state.

Host snapshots include live `answerCount` for the current question. For choice
questions, `distribution[i]` counts submitted answers containing option `i`,
including every selection in a multiple-selection response. These counts are
host-only and available before reveal, without changing student feedback timing.
The host displays per-option count bars against total joined students. Matching
and short-answer questions display only a total-response progress bar in the
answer summary; the separate short-answer review queue remains available.
