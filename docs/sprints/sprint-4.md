# Sprint 4 — classroom settings, accounts, and release hardening

| Backlog tickets | What changed |
| --- | --- |
| GR-27 | Added deployment configuration for Vercel and Render, plus setup guidance for Supabase Auth and PostgreSQL. [Deployment guide](../operations/deployment.md) |
| GR-38 | Added optional per-question timers that default to off. Added tests for deadline enforcement and equivalent scoring with timers enabled or disabled. [Timer and scoring tests](../../server/tests/timerScoring.integration.mjs) |
| GR-39, GR-43, GR-46 | Removed AI question drafting, AI tutoring, adaptive difficulty, and generated practice from scope. Kept historical practice records in study totals. [Study implementation](../../server/src/study.js) |
| GR-40 | Added teacher-selectable instant, after-question, and end-of-game feedback. The server controls when students receive answer explanations and scores. [Feedback and scores](../product/live-games.md#feedback-and-scores) |
| GR-41 | Added optional student accounts, guest-to-email linking, and study history. Added local Auth tests for signup confirmation, password recovery, and preserving the guest identity through linking. [Accounts](../product/accounts.md), [account tests](../../server/tests/account.integration.mjs) |
| GR-42 | Updated the sprint documentation and architecture designs. [Architecture diagram](../engineering/diagrams/architecture-diagram.png), [domain model](../engineering/diagrams/domain-model-diagram.png), [gameplay sequence](../engineering/diagrams/gameplay-sequence-diagram.png) |
| GR-44, GR-45 | Added themes and avatars that unlock through study streaks. Added 1v1 and Free for All alongside team play. [Study rewards](../product/results-and-study.md#study-history-and-rewards), [game settings](../product/teacher-workspace.md#game-settings-and-quiz-management) |

## Follow-up changes

Added true/false, multiple selection, matching, and short answer. Added optional partial credit for multiple selection and matching, host approval for unmatched short answers, and live host answer-distribution bars. [Teacher workspace](../product/teacher-workspace.md#question-types)
