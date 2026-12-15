// Elsewhere API — Cloudflare Worker
// Frontend: https://tasteee.github.io/elsewhere (GitHub Pages, static)
// Auth (lexicon pattern, Option B): server-side Google OAuth
//   GET /auth/google    -> redirect to Google sign-in
//   GET /auth/callback  -> exchange code, mint a session token, redirect back
//   GET /me             -> current player from the session token
// The game sends the session token as `Authorization: Bearer <session_token>`.
// A raw Google ID token is also accepted as a Bearer token (fallback).
// Storage: D1 binding named DB, one save row per Google user (`sub`)
//
// Required Worker variable:
//   GOOGLE_CLIENT_ID      (public OAuth Client ID)
// Required Worker secrets:
//   GOOGLE_CLIENT_SECRET  (from Google Cloud Console, never in GitHub Pages code)
//   SESSION_SECRET        (long random string, signs session tokens)

const ALLOWED_ORIGINS = new Set([
  "https://tasteee.github.io",
  "http://localhost:5173",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:3000",
]);

const MAX_SAVE_BYTES = 1_000_000; // 1 MB of JSON per player save

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function json(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(request) },
  });
}

function base64UrlToBytes(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function decodeJsonSegment(segment) {
  return JSON.parse(new TextDecoder().decode(base64UrlToBytes(segment)));
}

let jwksCache = { keys: null, fetchedAt: 0 };

async function googleKeys() {
  const now = Date.now();
  if (jwksCache.keys && now - jwksCache.fetchedAt < 60 * 60 * 1000) {
    return jwksCache.keys;
  }
  const res = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!res.ok) throw new Error("Could not fetch Google signing keys");
  const { keys } = await res.json();
  jwksCache = { keys, fetchedAt: now };
  return keys;
}

async function verifyGoogleIdToken(token, env) {
  if (!env.GOOGLE_CLIENT_ID) throw new Error("GOOGLE_CLIENT_ID is not set on the Worker");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed ID token");
  const [headerSeg, payloadSeg, signatureSeg] = parts;
  const header = decodeJsonSegment(headerSeg);
  const payload = decodeJsonSegment(payloadSeg);

  if (header.alg !== "RS256") throw new Error("Unexpected token algorithm");
  if (payload.aud !== env.GOOGLE_CLIENT_ID) throw new Error("Token audience mismatch");
  if (payload.iss !== "accounts.google.com" && payload.iss !== "https://accounts.google.com") {
    throw new Error("Token issuer mismatch");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) throw new Error("Token expired");
  if (!payload.sub) throw new Error("Token has no subject");

  const keys = await googleKeys();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("Unknown Google signing key");

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const ok = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    base64UrlToBytes(signatureSeg),
    new TextEncoder().encode(`${headerSeg}.${payloadSeg}`)
  );
  if (!ok) throw new Error("Token signature invalid");
  return payload; // { sub, email, name, picture, ... }
}


const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const DEFAULT_RETURN_TO = "https://tasteee.github.io/elsewhere/";

function bytesToBase64Url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function encodeJsonSegment(obj) {
  return bytesToBase64Url(new TextEncoder().encode(JSON.stringify(obj)));
}

async function hmacKey(env) {
  if (!env.SESSION_SECRET) throw new Error("SESSION_SECRET is not set on the Worker");
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.SESSION_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function signHs256(payload, env) {
  const headerSeg = encodeJsonSegment({ alg: "HS256", typ: "JWT" });
  const payloadSeg = encodeJsonSegment(payload);
  const key = await hmacKey(env);
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${headerSeg}.${payloadSeg}`)
  );
  return `${headerSeg}.${payloadSeg}.${bytesToBase64Url(new Uint8Array(sig))}`;
}

async function verifySessionToken(token, env, requireSubject = true) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed session token");
  const [headerSeg, payloadSeg, signatureSeg] = parts;
  const header = decodeJsonSegment(headerSeg);
  if (header.alg !== "HS256") throw new Error("Not a session token");
  const key = await hmacKey(env);
  const ok = await crypto.subtle.verify(
    "HMAC",
    key,
    base64UrlToBytes(signatureSeg),
    new TextEncoder().encode(`${headerSeg}.${payloadSeg}`)
  );
  if (!ok) throw new Error("Session signature invalid");
  const payload = decodeJsonSegment(payloadSeg);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) throw new Error("Session expired");
  if (requireSubject && !payload.sub) throw new Error("Session has no subject");
  return payload;
}

async function authenticate(token, env) {
  // Session tokens are HS256; Google ID tokens are RS256.
  try {
    const header = decodeJsonSegment(token.split(".")[0]);
    if (header.alg === "HS256") return await verifySessionToken(token, env);
  } catch (err) {
    if (err.message !== "Not a session token") throw err;
  }
  return verifyGoogleIdToken(token, env);
}

function safeReturnTo(value) {
  if (!value) return DEFAULT_RETURN_TO;
  try {
    const u = new URL(value);
    if (ALLOWED_ORIGINS.has(u.origin)) return u.toString();
  } catch {}
  return DEFAULT_RETURN_TO;
}

async function handleAuthGoogle(request, env) {
  const url = new URL(request.url);
  const returnTo = safeReturnTo(url.searchParams.get("return_to"));
  const state = await signHs256(
    {
      returnTo,
      nonce: crypto.randomUUID(),
      exp: Math.floor(Date.now() / 1000) + 600,
    },
    env
  );
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${url.origin}/auth/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return Response.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
    302
  );
}

async function handleAuthCallback(request, env) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) return json(request, { error: "Missing code or state" }, 400);

  let statePayload;
  try {
    statePayload = await verifySessionToken(state, env, false);
  } catch {
    return json(request, { error: "Invalid or expired state" }, 400);
  }
  const returnTo = safeReturnTo(statePayload.returnTo);

  if (!env.GOOGLE_CLIENT_SECRET) {
    return json(request, { error: "GOOGLE_CLIENT_SECRET is not set on the Worker" }, 500);
  }
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/auth/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) {
    return json(request, { error: "Google token exchange failed" }, 502);
  }
  const tokens = await tokenRes.json();
  const user = await verifyGoogleIdToken(tokens.id_token, env);

  const nowSec = Math.floor(Date.now() / 1000);
  const session = await signHs256(
    {
      sub: user.sub,
      email: user.email || null,
      name: user.name || null,
      picture: user.picture || null,
      iat: nowSec,
      exp: nowSec + SESSION_TTL_SECONDS,
    },
    env
  );
  // Fragment, not query: fragments are not sent to servers or logged.
  return Response.redirect(`${returnTo}#session=${encodeURIComponent(session)}`, 302);
}

async function ensureTable(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS player_saves (
       google_sub TEXT PRIMARY KEY,
       email TEXT,
       display_name TEXT,
       avatar_url TEXT,
       save_json TEXT NOT NULL,
       created_at TEXT NOT NULL,
       updated_at TEXT NOT NULL
     )`
  ).run();
}

// ---- Islands: many saves per player --------------------------------------
// Each island is one row. `revision` goes up by one on every save, and a
// save that arrives with an old revision is refused with 409 so one device
// never silently overwrites another.

const MAX_ISLANDS_PER_PLAYER = 12;
const MAX_ISLAND_NAME_LENGTH = 40;
const MAX_THUMBNAIL_BYTES = 100_000;

async function ensureIslandTable(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS islands (
       id TEXT PRIMARY KEY,
       owner_sub TEXT NOT NULL,
       name TEXT NOT NULL,
       save_json TEXT,
       thumbnail TEXT,
       revision INTEGER NOT NULL DEFAULT 0,
       created_at TEXT NOT NULL,
       updated_at TEXT NOT NULL
     )`
  ).run();
  await addVisibilityColumn(env);
  await addThumbnailColumn(env);
  await env.DB.prepare(
    "CREATE INDEX IF NOT EXISTS islands_by_owner ON islands (owner_sub, updated_at DESC)"
  ).run();
}

// Tables made before visibility existed get the column here.
async function addVisibilityColumn(env) {
  const columns = await env.DB.prepare("PRAGMA table_info(islands)").all();
  if (columns.results.some((column) => column.name === "visibility")) return;
  try {
    await env.DB.prepare("ALTER TABLE islands ADD COLUMN visibility TEXT NOT NULL DEFAULT 'private'").run();
  } catch (error) {
    // Another request added it first.
    if (!String(error.message).includes("duplicate column")) throw error;
  }
}

// Tables made before thumbnails existed get the column here.
async function addThumbnailColumn(env) {
  const columns = await env.DB.prepare("PRAGMA table_info(islands)").all();
  if (columns.results.some((column) => column.name === "thumbnail")) return;
  try {
    await env.DB.prepare("ALTER TABLE islands ADD COLUMN thumbnail TEXT").run();
  } catch (error) {
    if (!String(error.message).includes("duplicate column")) throw error;
  }
}

function cleanIslandName(value) {
  const name = String(value ?? "").trim().slice(0, MAX_ISLAND_NAME_LENGTH);
  return name || "Untitled island";
}

function isValidThumbnail(value) {
  if (value === null) return true;
  if (typeof value !== "string" || value.length > MAX_THUMBNAIL_BYTES) return false;
  return value.startsWith("data:image/webp;base64,") || value.startsWith("data:image/jpeg;base64,");
}

function describeIsland(row, hasSave) {
  return {
    id: row.id,
    name: row.name,
    visibility: row.visibility === "public" ? "public" : "private",
    thumbnail: row.thumbnail ?? null,
    revision: row.revision,
    hasSave,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// The old single save becomes the player's first island, once.
async function moveLegacySaveIntoIsland(env, sub) {
  const legacy = await env.DB.prepare(
    "SELECT save_json, created_at, updated_at FROM player_saves WHERE google_sub = ?"
  )
    .bind(sub)
    .first();
  if (!legacy) return;
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO islands (id, owner_sub, name, save_json, revision, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`
    ).bind(crypto.randomUUID(), sub, "My island", legacy.save_json, legacy.created_at, legacy.updated_at),
    env.DB.prepare("DELETE FROM player_saves WHERE google_sub = ?").bind(sub),
  ]);
}

async function handleIslands(request, env, user, url) {
  await ensureTable(env);
  await ensureIslandTable(env);
  const parts = url.pathname.split("/").filter(Boolean);
  const islandId = parts[1] ?? null;
  const method = request.method;

  if (islandId === null && method === "GET") {
    await moveLegacySaveIntoIsland(env, user.sub);
    const rows = await env.DB.prepare(
      `SELECT id, name, visibility, thumbnail, revision, save_json IS NOT NULL AS has_save, created_at, updated_at
       FROM islands WHERE owner_sub = ? ORDER BY updated_at DESC`
    )
      .bind(user.sub)
      .all();
    const islands = rows.results.map((row) => describeIsland(row, row.has_save === 1));
    return json(request, { islands });
  }

  if (islandId === null && method === "POST") {
    const body = await request.json().catch(() => ({}));
    const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM islands WHERE owner_sub = ?")
      .bind(user.sub)
      .first();
    if (count.total >= MAX_ISLANDS_PER_PLAYER) {
      return json(request, { error: "Island limit reached" }, 409);
    }
    const saveText = body.save === undefined ? null : JSON.stringify(body.save);
    if (saveText !== null && saveText.length > MAX_SAVE_BYTES) {
      return json(request, { error: "Save is too large" }, 413);
    }
    const hasThumbnail = body.thumbnail !== undefined;
    if (hasThumbnail && !isValidThumbnail(body.thumbnail)) {
      return json(request, { error: "Invalid thumbnail" }, 400);
    }
    const thumbnail = hasThumbnail ? body.thumbnail : null;
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const revision = saveText === null ? 0 : 1;
    const name = cleanIslandName(body.name);
    await env.DB.prepare(
      `INSERT INTO islands (id, owner_sub, name, save_json, thumbnail, revision, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, user.sub, name, saveText, thumbnail, revision, now, now)
      .run();
    return json(request, { island: describeIsland({ id, name, thumbnail, revision, created_at: now, updated_at: now }, saveText !== null) }, 201);
  }

  if (islandId === null) return json(request, { error: "Method not allowed" }, 405);

  const row = await env.DB.prepare("SELECT * FROM islands WHERE id = ? AND owner_sub = ?")
    .bind(islandId, user.sub)
    .first();
  if (!row) return json(request, { error: "Island not found" }, 404);

  if (method === "GET") {
    const save = row.save_json === null ? null : JSON.parse(row.save_json);
    return json(request, { island: { ...describeIsland(row, row.save_json !== null), save } });
  }

  // Name, visibility, and thumbnail change on their own: the save revision stays
  // put, so metadata updates never collide with an autosave.
  if (method === "PATCH") {
    const body = await request.json().catch(() => null);
    if (!body) return json(request, { error: "Body must be JSON" }, 400);
    const hasName = body.name !== undefined;
    const hasVisibility = body.visibility !== undefined;
    const hasThumbnail = body.thumbnail !== undefined;
    if (!hasName && !hasVisibility && !hasThumbnail) return json(request, { error: "Nothing to change" }, 400);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const isBadName = hasName && (name.length === 0 || name.length > MAX_ISLAND_NAME_LENGTH);
    if (isBadName) return json(request, { error: "Invalid island name" }, 400);
    const isBadVisibility = hasVisibility && !["private", "public"].includes(body.visibility);
    if (isBadVisibility) return json(request, { error: "Invalid visibility" }, 400);
    if (hasThumbnail && !isValidThumbnail(body.thumbnail)) {
      return json(request, { error: "Invalid thumbnail" }, 400);
    }
    await env.DB.prepare(
      `UPDATE islands
       SET name = COALESCE(?, name),
           visibility = COALESCE(?, visibility),
           thumbnail = CASE WHEN ? THEN ? ELSE thumbnail END
       WHERE id = ? AND owner_sub = ?`
    )
      .bind(
        hasName ? name : null,
        body.visibility ?? null,
        hasThumbnail ? 1 : 0,
        hasThumbnail ? body.thumbnail : null,
        islandId,
        user.sub
      )
      .run();
    return json(request, { ok: true });
  }

  if (method === "PUT") {
    const text = await request.text();
    if (text.length > MAX_SAVE_BYTES) return json(request, { error: "Save is too large" }, 413);
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return json(request, { error: "Body must be JSON" }, 400);
    }
    const hasSave = body && typeof body.save === "object" && body.save !== null;
    if (!hasSave) return json(request, { error: "Body must include { \"save\": { ... } }" }, 400);
    const hasThumbnail = body.thumbnail !== undefined;
    if (hasThumbnail && !isValidThumbnail(body.thumbnail)) {
      return json(request, { error: "Invalid thumbnail" }, 400);
    }
    const isStale = body.revision !== row.revision;
    if (isStale) return json(request, { error: "Island changed elsewhere", revision: row.revision }, 409);
    const now = new Date().toISOString();
    // Null keeps the stored name, even if a rename landed since `row` was read.
    const name = body.name === undefined ? null : cleanIslandName(body.name);
    const revision = row.revision + 1;
    const result = await env.DB.prepare(
      `UPDATE islands
       SET save_json = ?,
           name = COALESCE(?, name),
           thumbnail = CASE WHEN ? THEN ? ELSE thumbnail END,
           revision = ?,
           updated_at = ?
       WHERE id = ? AND owner_sub = ? AND revision = ?`
    )
      .bind(
        JSON.stringify(body.save),
        name,
        hasThumbnail ? 1 : 0,
        hasThumbnail ? body.thumbnail : null,
        revision,
        now,
        islandId,
        user.sub,
        row.revision
      )
      .run();
    const wasApplied = result.meta.changes > 0;
    if (!wasApplied) return json(request, { error: "Island changed elsewhere" }, 409);
    return json(request, { ok: true, revision, updatedAt: now });
  }

  if (method === "DELETE") {
    await env.DB.prepare("DELETE FROM islands WHERE id = ? AND owner_sub = ?")
      .bind(islandId, user.sub)
      .run();
    return json(request, { ok: true });
  }

  return json(request, { error: "Method not allowed" }, 405);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    if (url.pathname === "/health") {
      return json(request, { ok: true, service: "elsewhere-api" });
    }

    if (url.pathname === "/auth/google" && request.method === "GET") {
      return handleAuthGoogle(request, env);
    }

    if (url.pathname === "/auth/callback" && request.method === "GET") {
      return handleAuthCallback(request, env);
    }

    if (url.pathname === "/auth/logout" && request.method === "POST") {
      // Stateless sessions: the game discards its token.
      return json(request, { ok: true });
    }

    const auth = request.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) {
      return json(request, { error: "Missing session token" }, 401);
    }

    let user;
    try {
      user = await authenticate(auth.slice(7), env);
    } catch (err) {
      return json(request, { error: `Invalid session token: ${err.message}` }, 401);
    }

    if (url.pathname === "/me" && request.method === "GET") {
      return json(request, {
        id: user.sub,
        email: user.email || null,
        name: user.name || null,
        picture: user.picture || null,
      });
    }

    if (url.pathname === "/islands" || url.pathname.startsWith("/islands/")) {
      return handleIslands(request, env, user, url);
    }

    if (url.pathname === "/save") {
      await ensureTable(env);

      if (request.method === "GET") {
        const row = await env.DB.prepare(
          "SELECT save_json, updated_at FROM player_saves WHERE google_sub = ?"
        )
          .bind(user.sub)
          .first();
        if (!row) return json(request, { save: null, updatedAt: null });
        return json(request, { save: JSON.parse(row.save_json), updatedAt: row.updated_at });
      }

      if (request.method === "PUT") {
        const text = await request.text();
        if (text.length > MAX_SAVE_BYTES) {
          return json(request, { error: "Save is too large" }, 413);
        }
        let body;
        try {
          body = JSON.parse(text);
        } catch {
          return json(request, { error: "Body must be JSON like { \"save\": { ... } }" }, 400);
        }
        if (!body || typeof body.save !== "object" || body.save === null) {
          return json(request, { error: "Body must be { \"save\": { ... } }" }, 400);
        }
        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO player_saves (google_sub, email, display_name, avatar_url, save_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(google_sub) DO UPDATE SET
             email = excluded.email,
             display_name = excluded.display_name,
             avatar_url = excluded.avatar_url,
             save_json = excluded.save_json,
             updated_at = excluded.updated_at`
        )
          .bind(
            user.sub,
            user.email || null,
            user.name || null,
            user.picture || null,
            JSON.stringify(body.save),
            now,
            now
          )
          .run();
        return json(request, { ok: true, updatedAt: now });
      }

      if (request.method === "DELETE") {
        await env.DB.prepare("DELETE FROM player_saves WHERE google_sub = ?")
          .bind(user.sub)
          .run();
        return json(request, { ok: true });
      }
    }

    return json(request, { error: "Not found" }, 404);
  },
};
