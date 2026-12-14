# Elsewhere TODO

## Auth: wired (this PR)

Done: sign-in screen, island list (create / enter / delete), `islands`
endpoints on the Worker (old single save is moved into a first island on
first list), local-first autosave with a 30s debounce and 2 min max wait,
flush on tab hide / page hide / leaving, 409 on stale revision, Back button
leaves the island, guests can still play locally and upload their browser
island to an account.

Still open: rename island, thumbnails, a conflict chooser (today the cloud
copy wins and the older local copy is kept under
`elsewhere.island.<id>.conflict`), a visible Saving/Saved indicator, and a
manual save button.

## Auth (backend is live, game wiring is not)

The backend side is already done and verified (Dec 14, 2026):

- Worker: `https://elsewhere-api.grayrockie.workers.dev`
  (`worker/worker.js` in this repo, deployed by GitHub Actions on
  `worker/**` pushes to `main`)
- `GET /auth/google` starts Google sign-in, `GET /auth/callback`
  finishes it and redirects back to the game with `#session=<token>`
  in the URL fragment
- `GET /me`, `GET /save`, `PUT /save`, `DELETE /save` take
  `Authorization: Bearer <session_token>` (30-day session)
- Saves live in Cloudflare D1 (`elsewhere-db`), keyed by the player's
  Google user ID (`sub`), never by email

Game-side work still to do:

- [ ] Sign-in / sign-out UI in the game (Google button -> `/auth/google`)
- [ ] On load, capture `#session=` from the URL fragment, store the
      token in localStorage, and strip it from the URL
- [ ] Show signed-in state from `GET /me`; handle an expired session
      (401) by prompting to sign in again instead of failing silently
- [ ] Let guests keep playing locally without an account; when a guest
      signs in, offer to claim/upload their local island to the account
      instead of overwriting it with whatever is in the cloud

## Island selection screen

- [ ] Selection screen shown on load (and reachable again from inside
      an island, see below): list the player's islands with name,
      last-played time, and ideally a thumbnail
- [ ] Create a new island, open an existing one; rename and delete
      (delete needs a confirm)
- [ ] This needs a backend change first: the current API stores ONE
      save per player (`player_saves`, keyed by Google `sub`).
      Multiple islands means an `islands` table
      (`id`, `owner_sub`, `name`, `save_json`, `revision`,
      `created_at`, `updated_at`) and per-island endpoints
      (list / create / get / put / delete), plus a migration path for
      the existing single save so nobody loses their island

## Leaving an island

- [ ] A clear way to back out of an island to the island selection
      screen (menu button, and the browser Back button should do the
      same thing rather than leaving the game)
- [ ] Leaving flushes the local save immediately and attempts a cloud
      flush (see autosave below) before unloading the scene, so
      switching islands never loses edits

## Autosave: local-first, debounced cloud sync with a max wait

Prescribed pattern, so progress survives a crash without hammering
Cloudflare with writes:

1. **Local save is the source of truth while playing.** Every edit
   marks the island dirty and writes it to local storage right away
   (debounced ~500ms-1s just to coalesce a burst of edits; use
   IndexedDB instead of localStorage if saves outgrow its ~5MB cap).
   Store metadata alongside: `islandId`, `updatedAt`, a content hash,
   `dirty` (has unsynced changes), and the last synced cloud
   `revision`. This is the crash-recovery copy: if the tab dies, the
   next load finds the dirty local save and offers to restore it.
2. **Cloud sync is debounced with a maximum wait.** After an edit,
   schedule a cloud save 30 seconds after the last edit, BUT no later
   than 2 minutes after the first unsynced edit. (This is debounce
   with `maxWait`, e.g. lodash `debounce(fn, 30000, { maxWait: 120000 })`,
   or hand-rolled with two timers.) Continuous building therefore
   syncs at least every 2 minutes instead of postponing forever, and
   a quiet island syncs once, 30 seconds after you stop.
3. **Flush early on the moments that matter:** tab hidden
   (`visibilitychange`), page closing (`pagehide`, using
   `fetch(..., { keepalive: true })` so the request survives unload),
   backing out to the selection screen, and a manual save button.
4. **Only write when something actually changed.** Skip the cloud
   save if the island is not dirty or the content hash matches the
   last synced hash. One upload at a time (single-flight): edits made
   during an upload just re-mark dirty and schedule the next sync.
   Failed/offline uploads stay dirty and retry with backoff; never
   block gameplay on a save.
5. **Never silently overwrite.** Send the `revision` the local copy
   is based on; if the cloud copy has moved on (another device edited
   it), the server rejects with 409 and the game asks the player
   which copy to keep (or keeps both as separate islands). Same on
   load: if local and cloud differ, ask before replacing either.
6. **Show save state in the UI:** Saving / Saved / Offline, will sync
   / Save failed, retry. Quiet, not modal.

Expected write volume: at most one cloud write per 2 minutes during
continuous building, usually one per building session burst. That
keeps D1 writes low while bounding cloud-side loss to ~2 minutes of
edits, and local recovery covers the rest on the same device.

## First end-to-end test

- [ ] Build on an island, let it autosave, then sign in from a
      different browser and confirm the island (house, furniture,
      lights) comes back from the cloud
- [ ] Kill the tab mid-edit and confirm local recovery offers the
      unsynced island on next load
