# Verify Grasp

Run these commands from the repository root after `npm run setup`.

| Command | Coverage |
| --- | --- |
| `npm run check` | Frontend unit, lint and build checks, server unit and socket fixture tests, embedded PostgreSQL tests and schema snapshot check |
| `npm run test:game` | Server integration tests for live games over Socket.IO and the real migrations in embedded PostgreSQL |
| `npm --prefix server run test:timer` | Timer and scoring consistency through the server |
| `npm run test:browser` | Playwright flows for account and quiz authoring, play, reconnect and results |

Before the first browser run, install Chromium with `npx --prefix frontend playwright install chromium`. The browser suite starts disposable loopback services with a fixture Auth/Data API, real migrations and the product sockets. It does not exercise hosted mail delivery, Auth configuration or provider networking.

## Local Supabase integration

Start Docker and run `npx supabase start`. Then run the suites that use the local Supabase services.

```sh
npm --prefix supabase run test:local
npm --prefix server run test:local
npm --prefix server run test:accounts
```

These check real Auth and Data API behavior, concurrent joins, hosting and restoring identity, email confirmation, recovery and guest-to-email linking. The account suite reads emails from local Mailpit. See the [database test notes](../../supabase/README.md#local-verification).

## Hosted Supabase lobby smoke test

Point the local server at an explicitly selected hosted staging project with the full migration chain and guest sign-ins enabled. Restart the server and allow `http://localhost:5173` in `CLIENT_ORIGINS`. The first command checks the configured connection and lobby prerequisites. The second writes temporary fixtures to the matched staging project.

```sh
npm --prefix server run check:connection
npm --prefix server run smoke:hosted -- --project-ref YOUR_PROJECT_REF
```

The runner connects to the local backend at its configured port. It creates two confirmed test teachers, a quiz and session, and three guest players. It checks teacher ownership, guest joins, roster updates and rejoin identity. It removes its tracked fixtures and reports cleanup failures. An interrupted write can leave records identifiable by the printed run label.

Add `--hold` in an interactive terminal to keep the lobby available for up to 20 minutes. Use the printed PIN from independent browser profiles, then press Enter in the terminal to release the lobby. Browser-created guest accounts are outside the runner's cleanup scope. Use the deployed app to check gameplay, email delivery and teacher enrollment.

## Manual staging checks

- Create and confirm an account by email, enroll as a teacher, reset a password and link a guest account.
- Save a quiz, join from independent devices, complete each feedback mode, and check both manual and timed question locks.
- Disconnect and reconnect after submitting. Restart the server during a question and verify the submitted answer, deadline and score after recovery.
- Verify class and individual CSV scopes, including missed questions and an approved short answer.
- Open game and Auth deep links directly, including from mobile Safari and Chrome. Check keyboard navigation, screen-reader announcements and reduced-motion behavior.
