# Sprint 2 — core gameplay

| Backlog tickets | What changed |
| --- | --- |
| GR-19, GR-20 | Added the student question screen, locked each response after submission, and introduced correctness feedback with the correct answer, teacher explanation, and optional sound. [Live games](../product/live-games.md) |
| GR-21, GR-26 | Added the server-controlled game loop and stored accepted answers, attempts, correctness, response time, and points in PostgreSQL. Retrying an accepted answer preserves the original response and score. [Architecture and database](../engineering/architecture.md#persistence-and-access) |
| GR-22, GR-23, GR-25 | Added team scoring, host and student scoreboards, and a visual streak for consecutive correct answers. Scores use question points. [Feedback and scores](../product/live-games.md#feedback-and-scores) |
| GR-24 | Added host controls to start, reveal, advance, and end the game. The host could see the live response count and review the answer distribution after reveal. [Teacher workspace](../product/teacher-workspace.md#host-a-session) |
| GR-28, GR-29 | Added server and database coverage for scoring and lobby presence and documented the gameplay sequence. [Game tests](../../supabase/tests/game.test.mjs), [server tests](../../server/tests/server.test.js), [sequence diagram](../engineering/diagrams/gameplay-sequence-diagram.png) |
