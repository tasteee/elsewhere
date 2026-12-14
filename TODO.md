# Elsewhere TODO

## Auth

- [x] Cloudflare Worker (`worker/worker.js` -> `https://elsewhere-api.grayrockie.workers.dev`) deployed via GitHub Actions on `worker/**` pushes to `main`
- [x] `GET /auth/google` starts Google sign-in, `GET /auth/callback` finishes it and redirects back to the game with `#session=<token>` in the URL fragment
- [x] `GET /me`, `GET /save`, `PUT /save`, `DELETE /save` authenticate via `Authorization: Bearer <session_token>` (30-day session)
- [x] Cloudflare D1 (`elsewhere-db`) storage keyed by the player's Google user ID (`sub`), never by email
- [x] Sign-in / sign-out UI in the game (Google button -> `/auth/google`)
- [x] On load, capture `#session=` from the URL fragment, store the token in localStorage, and strip it from the URL
- [x] Show signed-in state from `GET /me`; handle an expired session (401) by prompting to sign in again instead of failing silently
- [x] Let guests keep playing locally without an account; when a guest signs in, offer to claim/upload their local island to the account instead of overwriting it with whatever is in the cloud

## Island selection screen

- [x] Selection screen shown on load (and reachable again from inside an island): list the player's islands with name and last-played time
- [ ] Island thumbnails on the selection screen
- [x] Create a new island, open an existing one, and delete (with confirm)
- [x] Rename an island, and set it Private or Public
- [x] Backend multi-island storage: `islands` table (`id`, `owner_sub`, `name`, `save_json`, `revision`, `created_at`, `updated_at`), per-island endpoints (list / create / get / put / delete), and migration of the legacy `player_saves` row into a first island on first list

## Leaving an island

- [x] A clear way to back out of an island to the island selection screen (menu button, and the browser Back button does the same thing rather than leaving the game)
- [x] Leaving flushes the local save immediately and attempts a cloud flush before unloading the scene, so switching islands never loses edits

## Autosave: local-first, debounced cloud sync with a max wait

- [x] **Local save is the source of truth while playing.** Every edit marks the island dirty and writes it to local storage right away (debounced 700ms) with `baseRevision` and `isDirty`; on next load, unsynced local edits on the same revision are restored
- [ ] Store content hash and `updatedAt` alongside local saves, and fall back to IndexedDB if saves outgrow localStorage's ~5MB cap
- [x] **Cloud sync is debounced with a maximum wait.** Schedule a cloud save 30 seconds after the last edit, and no later than 2 minutes after the first unsynced edit
- [x] **Flush early on tab hide / page hide / leaving:** `visibilitychange`, `pagehide` (with `keepalive: true` under 60KB), and backing out to the selection screen
- [ ] **Manual save button** in the UI
- [x] **Single-flight uploads and backoff retry:** skip cloud save if not dirty, one upload at a time, re-schedule if edited during upload, and retry failed uploads with exponential backoff
- [x] **Revision check on the server (409 on stale revision):** send `baseRevision` and reject stale writes with 409; on load, keep the older local copy aside under `elsewhere.island.<id>.conflict`
- [ ] **Conflict chooser UI:** ask the player which copy to keep (or keep both as separate islands) on a 409 or local/cloud mismatch instead of automatically letting the cloud copy win
- [ ] **Show save state in the UI:** Saving / Saved / Offline, will sync / Save failed, retry (quiet, not modal)

## First end-to-end test

- [ ] Build on an island, let it autosave, then sign in from a different browser and confirm the island (house, furniture, lights) comes back from the cloud
- [ ] Kill the tab mid-edit and confirm local recovery offers the unsynced island on next load
