# Grasp documentation

Grasp is a live classroom quiz app. Teachers write and host quizzes, students join with a six-digit PIN, and both can review completed sessions.

## Product

- [Product backlog](<product/Grasp Product Backlog.xlsx>)
- [Accounts and access](product/accounts.md)
- [Teacher workspace](product/teacher-workspace.md)
- [Live games](product/live-games.md)
- [Results and study](product/results-and-study.md)

## Engineering

- [Architecture and database](engineering/architecture.md)
- [Server and socket API](engineering/game-contract.md)
- Diagrams for [architecture](engineering/diagrams/architecture-diagram.png), the [domain model](engineering/diagrams/domain-model-diagram.png), and the [gameplay sequence](engineering/diagrams/gameplay-sequence-diagram.png)

## Operations

- [Run Grasp locally](operations/local-setup.md)
- [Deploy Grasp](operations/deployment.md)
- [Verify Grasp](operations/testing.md)

## Sprint history

- [Sprint 2](sprints/sprint-2.md) covers the first playable game, scoring, and host controls.
- [Sprint 3](sprints/sprint-3.md) covers results, exports, reconnection, and gameplay verification.
- [Sprint 4](sprints/sprint-4.md) covers classroom settings, accounts, release hardening, and later follow-up work.

## Application assets

The application has no standalone image, sound or font files to package. [KnowledgeShapes](../frontend/src/components/ui/KnowledgeShapes.jsx) renders its illustration as inline SVG, [team identities](../frontend/src/features/teams/teamIdentity.js) use emoji and CSS colors, and the [game page](../frontend/src/features/game/GamePage.jsx) synthesizes feedback tones with Web Audio. The [frontend entry page](../frontend/index.html) loads DM Sans and Young Serif from Google Fonts.
