# Sprint 2 — core gameplay

Sprint 2 targeted the live question-and-answer loop. The repository first shows an authenticated lobby on November 5, 2026. The first implementation that plays a complete game appears on November 9, in a commit that also delivers work targeted for Sprints 3 and 4. The supplied *Grasp Product Backlog*, rows GR-19–GR-29, supplies the planned scope. The workbook assigns deployment (GR-27) to Sprint 4.

## What landed

| Date | Repository milestone |
| --- | --- |
| Nov 4–5 | The student join and lobby frontend and initial schema were integrated. The backend then connected the lobby to Supabase Auth and PostgreSQL for PINs, joins, and balanced teams. [Student frontend merge](https://github.com/nbound/Grasp/commit/9fb902e), [schema merge](https://github.com/nbound/Grasp/commit/b322cd3), [backend merge](https://github.com/nbound/Grasp/commit/c0f47c7b6e98d8804f84ea76e575a043d22744ca) |
| Nov 9 | The shared implementation commit added teacher enrollment, the quiz editor and host lobby, and the complete host-to-student game loop. It also added results, reconnect, timers, and feedback settings in the same change. [Game implementation](https://github.com/nbound/Grasp/commit/1b17bf05f561cc58fbfb58b1b3d0cf72ef120da0) |
| Nov 15–16 | Follow-up browser tests exercised scoreboard totals and streak behavior through a full game. These tests arrived alongside Sprint 3 and Sprint 4 verification. [Gameplay browser tests](https://github.com/nbound/Grasp/commit/e378030e695fe6fbc97ae5beb16a1e76f56dc1e6), [verification merge](https://github.com/nbound/Grasp/commit/cf22f51d22230dcc84b20ae6d462dd5f68e3b94d) |

## Backlog outcomes

| Tickets | Implementation |
| --- | --- |
| GR-19, GR-20 | Students received a multiple-choice question screen with one accepted submission per question. Feedback showed correctness, the answer and teacher explanation, with optional sound. The selected quiz setting controls when feedback appears. [Game screen](../frontend/src/features/game/GamePage.jsx) |
| GR-21, GR-26 | The server validated identity, game phase and response. PostgreSQL committed the answer, correctness, attempts, response time and points before acknowledgement. An identical retry preserved the original answer and score. [Game migration](../supabase/migrations/20261106000000_game_creation.sql) |
| GR-22, GR-23, GR-25 | Team scores summed individual points, and the host and students had a team scoreboard with role-appropriate visibility. Correct-answer streaks affected the display. Points came from the answer grade, with no speed or streak bonus. [Game state](../server/src/game/state.js), [game tests](../supabase/tests/game.test.mjs) |
| GR-24 | Hosts could start, reveal, advance and end a game. The November implementation exposed a live answer count and gave hosts an option distribution after reveal. Live per-option bars followed in December. [November implementation](https://github.com/nbound/Grasp/commit/1b17bf05f561cc58fbfb58b1b3d0cf72ef120da0), [December follow-up](https://github.com/nbound/Grasp/commit/3e8d41841221d713df924ea29c7113a9f026b269) |
| GR-28, GR-29 | Server and database tests covered scoring and lobby presence. The November implementation included a gameplay sequence in its consolidated report. The current sequence and protocol describe the resulting design. [Server tests](../server/tests/server.test.js), [sequence diagram](gameplay-sequence-diagram.png), [socket contract](game-contract.md) |

## Handoff to Sprint 3

Storing membership and scoring in PostgreSQL made it possible to recover an active session after refresh and to export results from the same answers that drove the scoreboard. [Sprint 3](sprint-3.md) tracks those additions, plus mobile and concurrent-player verification. Several of them were already present in the November 9 commit.
