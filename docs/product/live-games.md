# Live games

## Join and answer

1. Open the app's join page, enter the host's six-digit PIN and choose a 2–24 character nickname. Nicknames must be unique within the game.
2. Wait in the lobby for the teacher to start. In team games, Grasp assigns players to balance team sizes.
3. Submit one response per question before the host closes it or the timer reaches its deadline. Short answers accept up to 2,000 characters. Once accepted, the response is locked.

A fresh player can join while the game is in its lobby. An existing player resuming the same game keeps their original name and team.

## Feedback and scores

| Quiz setting | What students see |
| --- | --- |
| Instant | Personal feedback after submitting, then scores when the question closes |
| After each question | Feedback and scores when the question closes |
| End of game | Feedback and scores after the session ends |

Correct answers earn the points assigned to the question. Multiple-selection and matching questions can award [partial credit](teacher-workspace.md#question-types) when enabled. Missed questions earn zero. Unmatched short answers may receive points after teacher approval. Response time and answer streaks do not increase points. Team totals add member scores, and tied scores share a rank.

## Reconnect or resume

Keep the game URL and the same signed-in browser identity. Refresh or reopen `/play/:sessionId` to sync the active question, your accepted answer and the current deadline. Teachers can resume from `/teacher/sessions`. The lobby marks a disconnected player offline while PostgreSQL preserves their membership, submissions and score.

While the host is disconnected, the game can still close a timed question. The host can advance after reconnecting. Sessions transition to results at expiry, 24 hours after creation.
