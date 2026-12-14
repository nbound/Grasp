# Run Grasp locally

Use Node.js 22.12 or newer and npm. CI uses Node.js 24. Run the commands from the repository root.

```sh
npm run setup
```

## Start Supabase

For local development, start Docker, then run `npx supabase start` from the repository root. The [local configuration](../../supabase/config.toml) supplies the API on port 54321, enables guest sign-in and email confirmation, and allows redirects from the default frontend origin. Use the API URL and keys from the CLI status output and open the local Mailpit URL shown there to read confirmation and recovery emails.

For a hosted development project, apply the full migration chain and configure Auth as described in the [deployment guide](deployment.md). Use that project's URL and keys in both services.

## Configure the browser and server

Copy [frontend/.env.example](../../frontend/.env.example) to `frontend/.env.local` and [server/.env.example](../../server/.env.example) to `server/.env.local` when those destination files do not already exist.

| File | Values |
| --- | --- |
| `frontend/.env.local` | Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Keep `VITE_GAME_SERVER_URL=http://localhost:3001` and `VITE_STUDENT_DEMO=false` for the live app. Set `VITE_TURNSTILE_SITE_KEY` when Supabase Auth uses Turnstile. |
| `server/.env.local` | Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to the same URL and public key as the browser. Put `SUPABASE_SECRET_KEY` here. The local defaults are `PORT=3001`, `CLIENT_ORIGINS=http://localhost:5173` and `NODE_ENV=development`. Set a private `TEACHER_SIGNUP_CODE` to exercise teacher enrollment. |

If the local CLI labels its keys `anon` and `service_role`, use them for the publishable and secret variables respectively. Keep the secret key and teacher invitation in the server environment. Vite exposes `VITE_*` values to the browser. Existing process environment values take precedence over the server's `.env.local` and `.env` files.

## Start the application

Run each command in a separate terminal.

```sh
npm run dev:server
npm run dev:frontend
```

Open [http://localhost:5173](http://localhost:5173). [http://localhost:3001/health](http://localhost:3001/health) reports whether the server process is running. Run `npm --prefix server run check:connection` to separately check the Supabase connection and lobby prerequisites. Restart the relevant process after changing environment variables.

Create a confirmed account and use the configured invitation to [enroll as a teacher](../product/accounts.md#teacher-enrollment). To test several students on one computer, use independent browser profiles or isolated test contexts. Tabs in the same profile share the Auth identity.

## Test on another device

A staging deployment gives phones an HTTPS origin and access to the same backend and Supabase project. For LAN development, serve or proxy the frontend over trusted HTTPS and use a game server URL and Supabase API URL reachable from the device. Serve those endpoints over HTTPS as well to keep requests from the secure frontend working. Hosting and submitting answers use `crypto.randomUUID()`, which requires a secure browser context. Add the exact frontend origin to `CLIENT_ORIGINS` and its `/auth/callback` and `/auth/reset` URLs to Supabase Auth. On phones, `localhost` resolves to the phone itself.
