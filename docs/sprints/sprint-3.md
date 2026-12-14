# Sprint 3 — results, recovery, and verification

| Backlog tickets | What changed |
| --- | --- |
| GR-30 | Added question progress and a correct-answer streak indicator to the student play screen. [Game screen](../../frontend/src/features/game/GamePage.jsx) |
| GR-31, GR-32, GR-33 | Added student results and personal CSV downloads, class CSV exports for teachers, and a teacher session history page. Exports include one row per student and question within the viewer's access scope. [Results and study](../product/results-and-study.md#session-history-and-exports) |
| GR-34 | Added game sync after refresh or reconnect so students keep the same player ID, team, and accepted responses. Added recovery controls and tests for reloads in the lobby, during questions, and during feedback. [Live games](../product/live-games.md#reconnect-or-resume), [browser coverage](../../frontend/e2e/ammar-gameplay.spec.js) |
| GR-35 | Added a 40-player integration test for concurrent play, burst scoring, room isolation, and restart recovery. Added a standalone load runner that checks scores against the database and host scoreboard. [Game integration test](../../server/tests/game.integration.mjs), [load runner](../../server/scripts/loadTest.mjs) |
| GR-36 | Improved mobile layouts, added automated accessibility checks for the dashboard and feedback screen, and made results and history tables keyboard-accessible. [Browser suite](../../frontend/e2e/game.spec.js), [history UI](../../frontend/src/features/results/History.jsx) |
| GR-37 | Documented results and recovery and updated the system diagrams. [Architecture diagram](../engineering/diagrams/architecture-diagram.png), [domain model](../engineering/diagrams/domain-model-diagram.png), [gameplay sequence](../engineering/diagrams/gameplay-sequence-diagram.png) |
