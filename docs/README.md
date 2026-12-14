# Grasp documentation

Grasp is a live classroom quiz app. Teachers write and host quizzes, students join with a six-digit PIN, and both can review completed sessions.

| Guide | What it covers |
| --- | --- |
| [Run Grasp locally](local-setup.md) | Install dependencies, configure Supabase and start the app |
| [Accounts and access](accounts.md) | Guest identities, permanent accounts and teacher enrollment |
| [Teacher workspace](teacher-workspace.md) | Quiz authoring, question types, game settings and hosting |
| [Live games](live-games.md) | Joining, submitting answers, scoring and reconnecting |
| [Results and study](results-and-study.md) | Session history, CSV reports, mistakes and cosmetics |
| [Architecture and database](architecture.md) | Application components, migrations and data ownership |
| [Server and socket API](game-contract.md) | Authenticated HTTP routes, lobby events and gameplay messages |
| [Deployment](deployment.md) | Vercel, Render and hosted Supabase configuration |
| [Verification](testing.md) | Automated checks, local integration tests and hosted smoke testing |

## Sprint history

The reports use the product backlog for planned scope and Git history for implementation and integration dates.

- [Sprint 2](sprint-2.md) follows the lobby foundation and the delayed first playable game.
- [Sprint 3](sprint-3.md) covers results, exports, reconnection, and gameplay verification.
- [Sprint 4](sprint-4.md) covers classroom settings, accounts, release hardening, and later follow-up work.

## Application assets

The application has no standalone image, sound or font files to package. [KnowledgeShapes](../frontend/src/components/ui/KnowledgeShapes.jsx) renders its illustration as inline SVG, [team identities](../frontend/src/features/teams/teamIdentity.js) use emoji and CSS colors, and the [game page](../frontend/src/features/game/GamePage.jsx) synthesizes feedback tones with Web Audio. The [frontend entry page](../frontend/index.html) loads DM Sans and Young Serif from Google Fonts.
