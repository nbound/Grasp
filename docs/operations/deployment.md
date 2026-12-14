# Deploy Grasp

Grasp deploys as a Vite frontend on Vercel, a single Node.js server on Render, and a Supabase project for Auth and PostgreSQL. Verify the deployment on staging before opening it to a class.

## Supabase

1. Review the pending [migrations](../engineering/architecture.md#migrations) and back up data you need to retain. From the repository root, link the intended project with `supabase link --project-ref YOUR_PROJECT_REF`, then apply pending migrations with `supabase db push`. Apply the full chain on a fresh project. The local seed belongs in development.
2. Enable anonymous sign-ins for guest play and email confirmation for registered accounts. Set the Auth site URL to the frontend's HTTPS origin and allow its `/auth/callback` and `/auth/reset` URLs. Add exact staging or preview URLs if they are used.
3. Configure email delivery and Auth rate limits. If you enable Turnstile in Supabase Auth, provide the matching public site key in the frontend environment.

## Render server

The [Render blueprint](../../render.yaml) selects `server/`, Node.js 24, one instance, `npm ci --omit=dev`, `npm start` and a `/health` probe. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` and `TEACHER_SIGNUP_CODE` in the server environment. Leave the enrollment code empty when new teacher enrollment is closed.

Set `CLIENT_ORIGINS` to a comma-separated list of exact HTTPS frontend origins. Render supplies `PORT`, and the server listens on all interfaces. Keep a single instance while presence, broadcasts and rate limits are process-local. PostgreSQL preserves game state across a restart.

## Vercel frontend

Set the project root to `frontend/`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the same project as the server and `VITE_GAME_SERVER_URL` to the Render HTTPS origin. Set `VITE_TURNSTILE_SITE_KEY` if Auth uses Turnstile. Rebuild the frontend after changes to `VITE_*` variables. [vercel.json](../../frontend/vercel.json) handles route refreshes and direct links such as `/auth/reset` and `/play/:sessionId`.

## Operational checks

Use `/health` for server liveness and the [verification guide](testing.md) for database connectivity and end-to-end coverage. Check real confirmation and recovery email delivery, teacher enrollment, multiple-device play, reconnect and CSV exports on staging.

Guest history is retained by default. Running `node server/scripts/cleanupGuests.js` reports anonymous accounts older than 30 days without player or legacy practice records. Review the dry-run output and the configured project before using `--apply --project=YOUR_PROJECT_REF` to delete eligible accounts.
