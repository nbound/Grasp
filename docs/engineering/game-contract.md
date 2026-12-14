# Server and socket API

## HTTP

Send `Authorization: Bearer <accessToken>` on `/api/*` requests. The server checks supplied browser origins against `CLIENT_ORIGINS`, marks API responses `Cache-Control: no-store` and returns errors as `{ "error": { "code": "..." } }`.

| Method and path | Input and result |
| --- | --- |
| `GET /health` | Public liveness endpoint. Returns `{ "status": "ok" }`. |
| `POST /api/teacher/enroll` | `{ code }` with the teacher invitation. Requires a confirmed permanent account and returns `{ role: "teacher" }`. |
| `GET /api/history` | Returns up to 100 personal player records. Pass `?role=teacher` to list sessions owned by the authorized teacher. |
| `GET /api/sessions/:id/results.csv` | Downloads completed results for a session UUID. The host receives class rows and a player receives their own rows. |
| `GET /api/study` | Returns personal answer totals, recent mistakes, study streaks, equipped cosmetics and unlocked inventory. |
| `POST /api/study/cosmetics` | `{ theme, avatar }` selects from the user's unlocked inventory and returns `{}`. |

## Socket authentication and replies

Set `auth: { accessToken }` on the Socket.IO client using the current Supabase user token. The server verifies it at connect, before each operation and every minute while idle. On token refresh, reconnect with the updated token.

Send an acknowledgement callback with each event except `player_left`, where it is optional. Replies use `{ ok: true, data }` or `{ ok: false, error: { code } }`. Quiz, session, question, answer and request IDs are UUID strings. PINs are six-digit strings so they can retain leading zeros.

## Lobby events

| Client event | Payload | Success data |
| --- | --- | --- |
| `host_create` | `{ quizId, maxPlayers?, teamCount?, requestId? }` | `{ sessionId, lobby }`, or `{ sessionId, state }` when the recovered session is beyond the lobby |
| `host_join` | `{ sessionId }` | `{ lobby }` for the session's host while the lobby is open |
| `player_join` | `{ pin, nickname }` | `{ playerId, lobby }` for the verified identity |
| `player_left` | `{}` | `{}`, with the socket detached from the room |

Capacity defaults to 40 (range 1–200) and team count defaults to 2 (range 2–8). Duel overrides both to 2. Nicknames are trimmed, allow 2–24 Unicode code points without control characters, and are unique case-insensitively per session.

`lobby_update` broadcasts a snapshot to room members. It includes `sessionId`, `pin`, `status`, `teams` (`id` and `name`) and the connected `players` (`id`, `nickname` and `teamId`). Team IDs are stringified team numbers scoped to the session. Leaving removes presence for the socket. Player records retain their team, nickname and capacity reservation.

Reuse the same `requestId` if a host-create acknowledgement is lost. The server uses it to recover the session across connections.

## Gameplay events

| Client event | Payload | Success data |
| --- | --- | --- |
| `game_sync` | `{ sessionId }` | `{ state }` and a subscription for the verified host or player |
| `game_start`, `game_reveal`, `game_next`, `game_end` | `{ sessionId, revision }` | `{ state }` for the host |
| `game_answer` | `{ sessionId, questionId, requestId, answer }` | `{ accepted: true, duplicate, state }` for the player |
| `game_approve` | `{ sessionId, revision, answerId }` | `{ state }` for the host after short-answer approval |

For multiple choice and true/false, `answer` is a zero-based index. Multiple selection uses an array of unique indices. Matching uses an array of selected match strings in term order. Short answer uses text up to 2,000 characters. The legacy `choice` field is accepted for single-choice submissions.

`game_update` sends a complete audience-filtered state with `version: 1`, session and player/team identifiers, revision, phase, question, presence, deadline, server clock and submission status. Feedback, scoreboards and result rows appear according to audience and phase. The host alone receives the current answer count, choice distributions and pending short-answer queue. Clients discard older revisions and can accept presence changes at the same revision.

Play moves from `lobby` to `question`, then `feedback`, repeating until `results`. A reveal or deadline closes submissions. After a disconnect or uncertain delivery, call `game_sync` before retrying. A stale host revision yields `STALE_VERSION`. Retrying the same stored response succeeds with `duplicate: true`. Attempting to replace it yields `ALREADY_ANSWERED`. The first accepted submission and its score commit before acknowledgement.

See [app.js](../../server/src/app.js) for event handlers and [state.js](../../server/src/game/state.js) for the full snapshot and CSV fields.
