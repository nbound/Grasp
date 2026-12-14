# Architecture and database

| Component | Responsibility | Entry point |
| --- | --- | --- |
| React and Vite frontend | Auth screens and navigation, quiz editing, game controls, player experience and study history | [App.jsx](../../frontend/src/App.jsx) |
| Express and Socket.IO server | Token verification, lobby presence, game subscriptions, role-specific views, history and CSV exports | [app.js](../../server/src/app.js) |
| Supabase Auth and PostgreSQL | User identity, teacher profiles, durable session state, transactional scoring and access policies | [config.toml](../../supabase/config.toml), [migrations](../../supabase/migrations) |

The browser uses Supabase Auth and the Data API directly for profile and quiz operations. It sends its access token to Express and Socket.IO for live games, results exports and study. The server uses a user-scoped Supabase client for hosting and joining and a server-only client for privileged game commands and data reads. See the [server API](game-contract.md).

## Persistence and access

| Data | Ownership and behavior |
| --- | --- |
| Teachers | Profiles correspond to permanent Auth accounts. Trusted Auth metadata provisions teacher profiles. |
| Quizzes and questions | Policies scope authoring to the teacher who owns the quiz. `save_quiz` validates and saves the quiz and ordered questions atomically, checking the editor's revision on updates. Hosted questions are protected for history. |
| Sessions, teams and players | `join_game` uses the verified identity and handles capacity, nickname uniqueness and team assignment transactionally. Database membership survives disconnects. The server tracks which sockets are currently present. |
| Answers and scores | `game_command` locks the session, checks the phase and deadline, and commits submissions, grades and score changes together. A unique player/question pair prevents duplicate credit. Host controls use revisions to reject stale actions. |
| Study days and cosmetics | The server loads these for the verified user. Legacy practice records contribute to study totals. |

PostgreSQL row-level security scopes browser reads and writes. Full game reads and mutations use service-role RPCs. The server further filters answers, scores and reports by audience and feedback phase. See the [database contract](../../supabase/README.md#database-contract).

## Migrations

Apply the files in timestamp order. [schema.sql](../../supabase/schema.sql) is a generated reference assembled from that chain.

| Migration | Purpose |
| --- | --- |
| [20261029000000_initial_schema.sql](../../supabase/migrations/20261029000000_initial_schema.sql) | Core quiz, lobby and player data, with access policies and transactional joins |
| [20261106000000_game_creation.sql](../../supabase/migrations/20261106000000_game_creation.sql) | Teacher role provisioning, quiz saves, live gameplay, results data and study tables |
| [20261202000000_question_types.sql](../../supabase/migrations/20261202000000_question_types.sql) | Additional question formats and short-answer review |
| [20261203000000_question_credit_options.sql](../../supabase/migrations/20261203000000_question_credit_options.sql) | Expanded authoring limits and partial credit |

After adding a migration, run `npm --prefix supabase run schema:write` to regenerate the snapshot and `npm --prefix supabase run schema:check` to verify it. [seed.sql](../../supabase/seed.sql) contains local example records. Create real local sign-in accounts through the UI or Auth API because the seed rows have no login credentials.
