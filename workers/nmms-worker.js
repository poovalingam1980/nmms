/**
 * Sivagangai District NMMS Portal — Dedicated Cloudflare Worker & D1 Backend (v1.77)
 * Bound D1 database: env.NMMS_DB (nmms-ceosvg-db)
 * Bound Secret:      env.SESSION_SECRET (dedicated HMAC-SHA256 secret for nmms.ceosvg.in)
 *
 * Authentication design:
 *  - HS/HSS Schools & CEO/Admin credentials are verified via portal.ceosvg.in Worker
 *    (ceosvg-fb-cache), then nmms-ceosvg issues its OWN HMAC-SHA256 Bearer token signed
 *    with env.SESSION_SECRET. No need to share portal.ceosvg.in's SESSION_SECRET.
 *  - Middle Schools (Phase 2) are verified directly against NMMS_DB middle_schools key
 *    and receive a real HMAC-SHA256 Bearer token with uNo = "MS_<udise>".
 *  - Students (EMIS login) do NOT carry a Bearer token, so writes are strictly scoped
 *    ONLY to ^ceosvg_live/nmms/schools/[^/]+/(attempts|task_completions|active_sessions)$.
 */

const PORTAL_AUTH_BASE = "https://ceosvg-fb-cache.poovalingam1980.workers.dev";
const CG_AUTH_BASE = "https://cg.ceosvg.in";
const NMMS_VERSION = "1.77";
const MAX_ITEMS_PER_UPSERT = 60;
const MAX_VALUE_BYTES = 1_800_000; // ~1.8 MB per KV row (safely under D1 2MB row limit)
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const ALLOWED_STUDENT_WRITE_RE = /^ceosvg_live\/nmms\/schools\/[^/]+\/(attempts|task_completions|active_sessions)$/;
const ALLOWED_SCHOOL_WRITE_RE = /^ceosvg_live\/nmms\/schools\/([^/]+)\/(students|profile|tasks|attempts|task_completions|active_sessions)$/;
const ALLOWED_EMIS_SHARD_RE = /^ceosvg_live\/nmms\/emis_shards\/[A-Za-z0-9_-]{1,32}$/;
const ALLOWED_ADMIN_KEYS = new Set([
  "ceosvg_live/nmms/ceo_notices_v1",
  "ceosvg_live/nmms/middle_schools_v1",
  "ceosvg_live/nmms/question_bank_v1",
  "ceosvg_live/nmms/pyq_papers_v1",
  "ceosvg_live/nmms/resource_teachers_v1",
  "ceosvg_live/nmms/live_config_v1",
  "ceosvg_live/nmms/live_classes_v1",
  "ceosvg_live/nmms/live_doubts_v1",
  "ceosvg_live/nmms/live_attendance_v1",
  "ceosvg_live/nmms/officers_v1",
]);

const D1_OFFICERS_KEY = "ceosvg_live/nmms/officers_v1";
const DEFAULT_OFFICERS = [
  {
    id: "CEO",
    aliases: ["CEO", "CEOSVG"],
    role: "ceo",
    eduDist: "ALL",
    titleTa: "முதன்மைக் கல்வி அலுவலர் (CEO), சிவகங்கை",
    titleEn: "Chief Educational Officer (CEO), Sivagangai",
    pin: "CEO@SVG2027",
    active: true,
  },
  {
    id: "DEODVK",
    aliases: ["DEODVK", "DEO_DVK", "DEODEVAKOTTAI", "DEO_DEVAKOTTAI", "DEODVKDEE"],
    role: "deo",
    eduDist: "DEVAKOTTAI",
    titleTa: "மாவட்டக் கல்வி அலுவலர் — தேவகோட்டை (DEE)",
    titleEn: "DEO DEVAKOTTAI (DEE)",
    pin: "DEO@DVK2027",
    active: true,
  },
  {
    id: "DEOSVG",
    aliases: ["DEOSVG", "DEO_SVG", "DEOSIVAGANGAI", "DEO_SIVAGANGAI", "DEOSVGDEE"],
    role: "deo",
    eduDist: "SIVAGANGAI",
    titleTa: "மாவட்டக் கல்வி அலுவலர் — சிவகங்கை (DEE)",
    titleEn: "DEO SIVAGANGAI (DEE)",
    pin: "DEO@SVG2027",
    active: true,
  },
];

async function getOrSeedOfficers(db) {
  const kv = await getKvValue(db, D1_OFFICERS_KEY, false);
  let list = kv.found && Array.isArray(kv.value) ? kv.value.slice() : [];
  let changed = false;
  for (const def of DEFAULT_OFFICERS) {
    if (!list.some((o) => o && String(o.id || "").toUpperCase() === def.id)) {
      list.push({ ...def });
      changed = true;
    }
  }
  if (changed && db) {
    try {
      await ensureSchema(db);
      await db
        .prepare(
          "INSERT INTO nmms_kv_store (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
        )
        .bind(D1_OFFICERS_KEY, JSON.stringify(list), Date.now())
        .run();
    } catch (_e) {}
  }
  return list;
}
const ALLOWED_RT_KEYS = new Set([
  "ceosvg_live/nmms/live_classes_v1",
  "ceosvg_live/nmms/live_doubts_v1",
]);

let _schemaReady = false;

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extra,
  };
}

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders() });
}

async function ensureSchema(db) {
  if (_schemaReady) return;
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS nmms_kv_store (k TEXT PRIMARY KEY, v TEXT NOT NULL, updated_at INTEGER NOT NULL)"
  ).run();
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS nmms_live_presence (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      u_no TEXT NOT NULL,
      school_name TEXT DEFAULT '',
      block TEXT DEFAULT '',
      edu_dist TEXT DEFAULT '',
      school_level TEXT DEFAULT '',
      student_name TEXT DEFAULT '',
      emis TEXT DEFAULT '',
      exam_mode TEXT DEFAULT '',
      exam_title TEXT DEFAULT '',
      q_current INTEGER DEFAULT 0,
      q_total INTEGER DEFAULT 0,
      answered INTEGER DEFAULT 0,
      sec_left INTEGER DEFAULT 0,
      updated_at INTEGER NOT NULL
    )`
  ).run();
  _schemaReady = true;
}

function toBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str) {
  const norm = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 ? "=".repeat(4 - (norm.length % 4)) : "";
  const bin = atob(norm + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacSignBase64Url(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  return toBase64Url(sig);
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function issueToken(secret, payload) {
  const enc = new TextEncoder();
  const body = toBase64Url(enc.encode(JSON.stringify(payload)));
  const sig = await hmacSignBase64Url(secret, body);
  return `${body}.${sig}`;
}

async function verifyBearerToken(request, env) {
  const secret = String(env.SESSION_SECRET || "").trim();
  if (!secret) return { ok: false, error: "SESSION_SECRET not configured on nmms-ceosvg Worker" };
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return { ok: false, error: "Missing Bearer token" };
  const token = auth.slice(7).trim();
  const dot = token.indexOf(".");
  if (dot <= 0) return { ok: false, error: "Malformed token" };
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = await hmacSignBase64Url(secret, body);
  if (!timingSafeEqualStr(sig, expected)) return { ok: false, error: "Invalid token signature" };
  try {
    const dec = new TextDecoder();
    const payload = JSON.parse(dec.decode(fromBase64Url(body)));
    if (!payload || !payload.role) return { ok: false, error: "Invalid token payload" };
    if (payload.exp && Date.now() > Number(payload.exp)) return { ok: false, error: "Session expired" };
    return { ok: true, payload };
  } catch (_e) {
    return { ok: false, error: "Unreadable token payload" };
  }
}

function normalizeKey(rawKey) {
  return String(rawKey || "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/\.json$/i, "")
    .replace(/\/+/g, "/");
}

function safeParseJson(val) {
  if (typeof val !== "string") return val;
  try {
    return JSON.parse(val);
  } catch (_e) {
    return val;
  }
}

function isAllowedWriteForSession(key, authRes) {
  // 1) Superadmin (Portal Admin) can write any NMMS key
  if (authRes.ok && authRes.payload.role === "superadmin") {
    return key.startsWith("ceosvg_live/nmms/");
  }

  // 1b) CEO can publish/manage CEO broadcast notices only (read-only on technical/master keys)
  if (authRes.ok && authRes.payload.role === "ceo") {
    return key === "ceosvg_live/nmms/ceo_notices_v1";
  }

  // 2) Student EMIS writes (no Bearer token required ONLY for these 3 per-school keys)
  if (ALLOWED_STUDENT_WRITE_RE.test(key)) {
    return true;
  }

  // 2b) Verified Resource Teacher (RT) writes (live classes & doubt replies)
  if (authRes.ok && authRes.payload.role === "rt") {
    if (ALLOWED_RT_KEYS.has(key)) return true;
  }

  // 3) Verified School (HS/HSS or Middle School) writes
  if (authRes.ok && authRes.payload.role === "school") {
    const sessionUNo = decodeURIComponent(String(authRes.payload.uNo || "").trim());
    if (ALLOWED_EMIS_SHARD_RE.test(key)) return true;
    const m = key.match(ALLOWED_SCHOOL_WRITE_RE);
    if (m) {
      const targetUNo = decodeURIComponent(m[1]);
      if (targetUNo === sessionUNo) return true;
    }
  }

  return false;
}

async function fetchFromPortalFallback(keyPath) {
  try {
    const r = await fetch(`${PORTAL_AUTH_BASE}/${keyPath}.json`, {
      headers: { Accept: "application/json" },
    });
    if (!r.ok) return { found: false, value: null };
    const text = await r.text();
    if (!text || text === "null") return { found: false, value: null };
    const parsed = safeParseJson(text);
    if (parsed === null || parsed === undefined) return { found: false, value: null };
    return { found: true, value: parsed, raw: typeof parsed === "string" ? parsed : JSON.stringify(parsed) };
  } catch (_e) {
    return { found: false, value: null };
  }
}

async function getKvValue(db, key, allowFallback = true) {
  await ensureSchema(db);
  const row = await db.prepare("SELECT v, updated_at FROM nmms_kv_store WHERE k = ?").bind(key).first();
  if (row && row.v !== undefined && row.v !== null) {
    return { found: true, value: safeParseJson(row.v), updatedAt: row.updated_at, source: "NMMS_DB" };
  }
  if (allowFallback && key.startsWith("ceosvg_live/nmms/")) {
    const fb = await fetchFromPortalFallback(key);
    if (fb.found) {
      // Lazy cache into NMMS_DB so future reads stay local
      try {
        const now = Date.now();
        await db.prepare(
          "INSERT INTO nmms_kv_store (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO NOTHING"
        ).bind(key, fb.raw, now).run();
      } catch (_e) {}
      return { found: true, value: fb.value, updatedAt: Date.now(), source: "portal_fallback_cached" };
    }
  }
  return { found: false, value: null, source: "miss" };
}

export async function handleNmmsApi(request, env, ctx) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  const db = env.NMMS_DB;
  const hasSecret = Boolean(String(env.SESSION_SECRET || "").trim());

  // 1) HEALTH CHECK
  if (url.pathname === "/api/health") {
    let schemaOk = false;
    let totalKeys = 0;
    if (db) {
      try {
        await ensureSchema(db);
        const cnt = await db.prepare("SELECT COUNT(*) AS c FROM nmms_kv_store").first();
        totalKeys = Number(cnt?.c || 0);
        schemaOk = true;
      } catch (_e) {}
    }
    return jsonResp({
      ok: true,
      service: "nmms.ceosvg.in",
      version: NMMS_VERSION,
      d1Bound: Boolean(db),
      schemaOk,
      totalKeys,
      sessionSecretSet: hasSecret,
      authMode: "dedicated_nmms_secret",
      timestamp: new Date().toISOString(),
    });
  }

  // 2) AUTH LOGIN (School HS/HSS & CEO/Admin) -> verifies via ceosvg-fb-cache, re-signs with NMMS SESSION_SECRET
  if (url.pathname === "/api/auth/login" && request.method === "POST") {
    if (!hasSecret) {
      return jsonResp({ ok: false, error: "SESSION_SECRET is not configured on nmms-ceosvg Worker." }, 500);
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonResp({ ok: false, error: "Invalid request payload" }, 400);
    }
    try {
      const upstream = await fetch(`${PORTAL_AUTH_BASE}/__auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok || !data.ok || !data.verified) {
        return jsonResp({ ok: false, error: data.error || "Invalid credentials" }, upstream.status || 401);
      }
      const role = String(body.role === "superadmin" ? "superadmin" : (data.role || "school"));
      const uNo = role === "superadmin" ? "ALL" : String(data.uNo || "");
      const exp = Date.now() + TOKEN_TTL_MS;
      const nmmsToken = await issueToken(String(env.SESSION_SECRET).trim(), {
        role,
        uNo,
        exp,
        aud: "nmms.ceosvg.in",
        verified: true,
        v: NMMS_VERSION,
      });
      return jsonResp({
        ok: true,
        verified: true,
        role,
        uNo,
        exp,
        token: nmmsToken,
        school: data.school || null,
      });
    } catch (err) {
      return jsonResp({ ok: false, error: "Auth upstream error: " + (err?.message || "unknown") }, 502);
    }
  }

  // 3) SSO EXCHANGE (from portal.ceosvg.in) -> re-signs with NMMS SESSION_SECRET
  if (url.pathname === "/api/auth/sso-exchange" && request.method === "POST") {
    if (!hasSecret) {
      return jsonResp({ ok: false, error: "SESSION_SECRET is not configured on nmms-ceosvg Worker." }, 500);
    }
    const body = await request.json().catch(() => null);
    const code = String(body?.code || "").trim();
    if (!code) return jsonResp({ ok: false, error: "Missing SSO code" }, 400);
    try {
      const upstream = await fetch(`${PORTAL_AUTH_BASE}/__auth/sso-exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok || !data.ok || !data.verified) {
        return jsonResp({ ok: false, error: data.error || "SSO exchange failed" }, upstream.status || 401);
      }
      const role = String(data.role || "school");
      const uNo = role === "superadmin" ? "ALL" : String(data.uNo || "");
      const exp = Date.now() + TOKEN_TTL_MS;
      const nmmsToken = await issueToken(String(env.SESSION_SECRET).trim(), {
        role,
        uNo,
        exp,
        aud: "nmms.ceosvg.in",
        verified: true,
        v: NMMS_VERSION,
      });
      return jsonResp({
        ok: true,
        verified: true,
        role,
        uNo,
        exp,
        token: nmmsToken,
        school: data.school || null,
      });
    } catch (err) {
      return jsonResp({ ok: false, error: "SSO upstream error: " + (err?.message || "unknown") }, 502);
    }
  }


  // 3b) CG.CEOSVG.IN SSO EXCHANGE (?cg_sso=...) -> verifies via cg.ceosvg.in and issues NMMS session token
  if (url.pathname === "/api/auth/cg-sso-exchange" && request.method === "POST") {
    if (!hasSecret) {
      return jsonResp({ ok: false, error: "SESSION_SECRET is not configured on nmms-ceosvg Worker." }, 500);
    }
    const body = await request.json().catch(() => null);
    const cgToken = String(body?.cg_sso || body?.nmms_sso || body?.token || body?.code || "").trim();
    if (!cgToken) return jsonResp({ ok: false, error: "Missing cg_sso token" }, 400);
    try {
      const upstream = await fetch(`${CG_AUTH_BASE}/api/sso/nmms-exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nmms_sso: cgToken }),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok || !data.ok || !data.verified) {
        return jsonResp({ ok: false, error: data.error || "CG SSO exchange failed" }, upstream.status || 401);
      }
      const rawRole = String(data.role || "STUDENT").trim().toUpperCase();
      const exp = Date.now() + TOKEN_TTL_MS;

      if (rawRole === "SCHOOL" || (rawRole === "TEACHER" && (data.uNo || data.udise))) {
        let uNo = String(data.uNo || "").trim();
        const udiseDigits = String(data.udise || (!uNo || /^\d{11}$/.test(uNo) ? uNo : "")).replace(/\D/g, "");
        let schoolObj = (data.school && typeof data.school === "object") ? { ...data.school } : null;
        let isMiddleSchool = Boolean(schoolObj && schoolObj.isMiddleSchool);

        // Auto-normalize Middle School UDISE -> MS_<udise> using NMMS_DB middle_schools_v1
        if ((!uNo || /^33\d{9}$/.test(uNo) || uNo.startsWith("MS_")) && udiseDigits.length === 11 && udiseDigits.startsWith("33") && db) {
          try {
            const msRes = await getKvValue(db, "ceosvg_live/nmms/middle_schools_v1", true);
            const msList = Array.isArray(msRes.value) ? msRes.value : [];
            const msMatch = msList.find((s) => String(s?.udise || "").replace(/\D/g, "") === udiseDigits);
            if (msMatch || !uNo || /^33\d{9}$/.test(uNo)) {
              uNo = "MS_" + udiseDigits;
              isMiddleSchool = true;
              schoolObj = {
                ...(schoolObj || {}),
                uNo,
                udise: udiseDigits,
                nameEn: (msMatch && (msMatch.nameEn || msMatch.name)) || (schoolObj && (schoolObj.nameEn || schoolObj.name)) || ("Middle School " + udiseDigits),
                nameTa: (msMatch && (msMatch.nameTa || msMatch.nameEn || msMatch.name)) || (schoolObj && (schoolObj.nameTa || schoolObj.nameEn || schoolObj.name)) || ("நடுநிலைப்பள்ளி " + udiseDigits),
                block: (msMatch && msMatch.block) || (schoolObj && schoolObj.block) || "",
                mgmt: (msMatch && msMatch.mgmt) || (schoolObj && schoolObj.mgmt) || "Govt (1G)",
                category: (msMatch && msMatch.category) || "Middle School (VIII)",
                isMiddleSchool: true,
              };
            }
          } catch (_e) {}
        }
        if (!uNo) uNo = udiseDigits;
        if (!schoolObj) {
          schoolObj = { uNo, udise: udiseDigits, nameTa: String(data.display_name || ("School " + uNo)), nameEn: String(data.display_name || ("School " + uNo)), isMiddleSchool };
        }

        const isTeacherSso = rawRole === "TEACHER";
        const teacherName = isTeacherSso ? String(data.display_name || "").trim() : "";
        const nmmsToken = await issueToken(String(env.SESSION_SECRET).trim(), {
          role: "school",
          uNo,
          exp,
          aud: "nmms.ceosvg.in",
          verified: true,
          ssoSource: "cg.ceosvg.in",
          isMiddleSchool,
          isTeacherSso,
          teacherName,
          v: NMMS_VERSION,
        });
        return jsonResp({
          ok: true,
          verified: true,
          role: "school",
          uNo,
          exp,
          token: nmmsToken,
          isTeacherSso,
          teacherName,
          school: schoolObj,
        });
      }

      if (rawRole === "CEO" || rawRole === "ADMIN" || rawRole === "SUPERADMIN" || rawRole === "DEO" || rawRole === "DEODVK" || rawRole === "DEOSVG") {
        const isAdmin = rawRole === "ADMIN" || rawRole === "SUPERADMIN";
        const isDeo = rawRole === "DEO" || rawRole === "DEODVK" || rawRole === "DEOSVG";
        const role = isAdmin ? "superadmin" : (isDeo ? "deo" : "ceo");
        const eduDist = isDeo
          ? String(data.eduDist || (rawRole === "DEODVK" ? "DEVAKOTTAI" : "SIVAGANGAI")).trim().toUpperCase()
          : "ALL";
        const officerId = isAdmin ? "ADMIN" : (isDeo ? (eduDist === "DEVAKOTTAI" ? "DEODVK" : "DEOSVG") : "CEO");
        const titleTa = isDeo
          ? (eduDist === "DEVAKOTTAI" ? "மாவட்டக் கல்வி அலுவலர் — தேவகோட்டை (DEE)" : "மாவட்டக் கல்வி அலுவலர் — சிவகங்கை (DEE)")
          : "முதன்மைக் கல்வி அலுவலர் (CEO), சிவகங்கை";
        const titleEn = isDeo
          ? (eduDist === "DEVAKOTTAI" ? "DEO DEVAKOTTAI (DEE)" : "DEO SIVAGANGAI (DEE)")
          : "Chief Educational Officer (CEO), Sivagangai";
        const uNo = role === "superadmin" ? "ALL" : officerId;
        const nmmsToken = await issueToken(String(env.SESSION_SECRET).trim(), {
          role,
          officerId,
          eduDist,
          titleTa,
          titleEn,
          uNo,
          exp,
          aud: "nmms.ceosvg.in",
          verified: true,
          ssoSource: "cg.ceosvg.in",
          v: NMMS_VERSION,
        });
        return jsonResp({
          ok: true,
          verified: true,
          role,
          officerId,
          eduDist,
          titleTa,
          titleEn,
          uNo,
          exp,
          token: nmmsToken,
        });
      }

      // STUDENT or unlinked TEACHER — return verified profile directly (NMMS students use EMIS without Bearer token)
      return jsonResp({
        ok: true,
        verified: true,
        role: rawRole.toLowerCase(),
        uNo: String(data.uNo || ""),
        udise: String(data.udise || ""),
        emis: String(data.emis || ""),
        display_name: String(data.display_name || ""),
        class_group: String(data.class_group || ""),
        school: data.school || null,
      });
    } catch (err) {
      return jsonResp({ ok: false, error: "CG SSO upstream error: " + (err?.message || "unknown") }, 502);
    }
  }

  // 4) MIDDLE SCHOOL DIRECT LOGIN (11-digit UDISE + PIN) -> real signed NMMS token
  if (url.pathname === "/api/auth/middle-school-login" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    if (!hasSecret) return jsonResp({ ok: false, error: "SESSION_SECRET not configured" }, 500);
    const body = await request.json().catch(() => null);
    const udise = String(body?.loginId || body?.udise || "").replace(/\D/g, "").trim();
    const pin = String(body?.password || body?.pin || "").trim();
    if (udise.length !== 11 || !udise.startsWith("33") || !pin) {
      return jsonResp({ ok: false, found: false, error: "Invalid Middle School UDISE or PIN" }, 401);
    }
    const res = await getKvValue(db, "ceosvg_live/nmms/middle_schools_v1", true);
    const list = Array.isArray(res.value) ? res.value : [];
    const found = list.find((s) => String(s?.udise || "").replace(/\D/g, "") === udise);
    if (!found) {
      return jsonResp({ ok: false, found: false, error: "Middle school not found in registry" }, 404);
    }
    const expectedPin = String(found.pin || udise.slice(-6)).trim();
    if (!timingSafeEqualStr(pin, expectedPin)) {
      return jsonResp({ ok: false, found: true, error: "Invalid credentials" }, 401);
    }
    const uNo = "MS_" + udise;
    const exp = Date.now() + TOKEN_TTL_MS;
    const token = await issueToken(String(env.SESSION_SECRET).trim(), {
      role: "school",
      uNo,
      exp,
      aud: "nmms.ceosvg.in",
      verified: true,
      isMiddleSchool: true,
      v: NMMS_VERSION,
    });
    return jsonResp({
      ok: true,
      found: true,
      verified: true,
      role: "school",
      uNo,
      exp,
      token,
      school: {
        uNo,
        udise,
        nameEn: found.nameEn || found.name || ("Middle School " + udise),
        nameTa: found.nameTa || found.nameEn || found.name || ("நடுநிலைப்பள்ளி " + udise),
        block: found.block || "",
        mgmt: found.mgmt || "Govt (1G)",
        category: "Middle School (VIII)",
        pinChanged: Boolean(found.pinChanged),
        isMiddleSchool: true,
      },
    });
  }

  // 5) MIDDLE SCHOOL SELF-SERVICE PIN CHANGE (verified MS token only)
  if (url.pathname === "/api/auth/middle-school-change-pin" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    const authRes = await verifyBearerToken(request, env);
    if (!authRes.ok || authRes.payload.role !== "school") {
      return jsonResp({ ok: false, error: authRes.error || "Unauthorized" }, 401);
    }
    const sessionUNo = String(authRes.payload.uNo || "");
    if (!sessionUNo.startsWith("MS_")) {
      return jsonResp({ ok: false, error: "Only Middle Schools can change PIN here" }, 403);
    }
    const udise = sessionUNo.slice(3);
    const body = await request.json().catch(() => null);
    const newPin = String(body?.newPin || "").trim();
    if (newPin.length < 4 || newPin.length > 24) {
      return jsonResp({ ok: false, error: "New PIN must be 4-24 characters" }, 400);
    }
    const cur = await getKvValue(db, "ceosvg_live/nmms/middle_schools_v1", true);
    const arr = Array.isArray(cur.value) ? cur.value : [];
    const idx = arr.findIndex((s) => String(s?.udise || "").replace(/\D/g, "") === udise);
    if (idx < 0) return jsonResp({ ok: false, error: "Middle school record not found" }, 404);
    arr[idx] = { ...arr[idx], pin: newPin, pinChanged: true, pinUpdatedAt: new Date().toISOString() };
    await ensureSchema(db);
    await db.prepare(
      "INSERT INTO nmms_kv_store (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
    ).bind("ceosvg_live/nmms/middle_schools_v1", JSON.stringify(arr), Date.now()).run();
    return jsonResp({ ok: true, pinChanged: true });
  }

  // 5b) MIDDLE SCHOOL SELF-SERVICE PROFILE UPDATE (verified MS token only)
  if (url.pathname === "/api/middle-school/profile" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    const authRes = await verifyBearerToken(request, env);
    if (!authRes.ok || authRes.payload.role !== "school") {
      return jsonResp({ ok: false, error: authRes.error || "Unauthorized" }, 401);
    }
    const sessionUNo = String(authRes.payload.uNo || "");
    if (!sessionUNo.startsWith("MS_")) {
      return jsonResp({ ok: false, error: "Only Middle Schools can update this profile" }, 403);
    }
    const udise = sessionUNo.slice(3);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonResp({ ok: false, error: "Invalid profile payload" }, 400);
    }
    const cur = await getKvValue(db, "ceosvg_live/nmms/middle_schools_v1", true);
    const arr = Array.isArray(cur.value) ? cur.value : [];
    const idx = arr.findIndex((s) => String(s?.udise || "").replace(/\D/g, "") === udise);
    const prev = idx >= 0 ? arr[idx] : { udise, uNo: sessionUNo, pin: udise.slice(-6) };
    const updated = {
      ...prev,
      udise,
      uNo: sessionUNo,
      nameTa: String(body.nameTa || prev.nameTa || "").trim(),
      nameEn: String(body.nameEn || prev.nameEn || "").trim(),
      block: String(body.block || prev.block || "").trim(),
      eduDist: String(body.eduDist || prev.eduDist || "").trim(),
      mgmt: String(body.mgmt || prev.mgmt || "1G").trim(),
      category: String(body.category || prev.category || "Middle School (I-VIII)").trim(),
      cluster: String(body.cluster || prev.cluster || "").trim(),
      mobile: String(body.mobile || prev.mobile || "").replace(/\D/g, "").slice(-10),
      email: String(body.email || prev.email || "").trim(),
      address: String(body.address || prev.address || "").trim(),
      pin: prev.pin || udise.slice(-6),
      isMiddleSchool: true,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) arr[idx] = updated;
    else arr.push(updated);
    await ensureSchema(db);
    await db
      .prepare(
        "INSERT INTO nmms_kv_store (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
      )
      .bind("ceosvg_live/nmms/middle_schools_v1", JSON.stringify(arr), Date.now())
      .run();
    return jsonResp({ ok: true, school: updated });
  }


  // 5b) RESOURCE TEACHER LOGIN (verified against NMMS_DB resource_teachers_v1, returns signed RT token)
  if (url.pathname === "/api/auth/rt-login" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    if (!hasSecret) return jsonResp({ ok: false, error: "SESSION_SECRET not configured" }, 500);
    const body = await request.json().catch(() => null);
    const loginId = String(body?.loginId || body?.rtId || "").trim().toUpperCase();
    const pin = String(body?.password || body?.pin || "").trim();
    if (!loginId || !pin) {
      return jsonResp({ ok: false, error: "Missing Resource Teacher ID or PIN" }, 400);
    }
    const kv = await getKvValue(db, "ceosvg_live/nmms/resource_teachers_v1", false);
    const teachers = kv.found && Array.isArray(kv.value) ? kv.value : [];
    const found = teachers.find(
      (t) =>
        t &&
        t.active !== false &&
        String(t.id || "").trim().toUpperCase() === loginId &&
        String(t.pin || "").trim() === pin
    );
    if (!found) {
      return jsonResp({ ok: false, error: "வள ஆசிரியர் குறியீடு அல்லது PIN தவறானது." }, 401);
    }
    const exp = Date.now() + TOKEN_TTL_MS;
    const rtId = String(found.id || loginId).trim().toUpperCase();
    const rtName = String(found.name || rtId).trim();
    const subject = String(found.subject || "NMMS").trim();
    const nmmsToken = await issueToken(String(env.SESSION_SECRET).trim(), {
      role: "rt",
      rtId,
      rtName,
      subject,
      uNo: rtId,
      exp,
      aud: "nmms.ceosvg.in",
      verified: true,
      v: NMMS_VERSION,
    });
    return jsonResp({
      ok: true,
      verified: true,
      role: "rt",
      rtId,
      rtName,
      subject,
      uNo: rtId,
      exp,
      token: nmmsToken,
    });
  }

  // 5b-2) DEDICATED OFFICER LOGIN (CEO, DEO DEVAKOTTAI DEE, DEO SIVAGANGAI DEE)
  if (url.pathname === "/api/auth/officer-login" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    if (!hasSecret) return jsonResp({ ok: false, error: "SESSION_SECRET not configured" }, 500);
    const body = await request.json().catch(() => null);
    const rawId = String(body?.loginId || body?.officerId || "").trim().toUpperCase().replace(/\s+/g, "");
    const pin = String(body?.password || body?.pin || "").trim();
    if (!rawId || !pin) {
      return jsonResp({ ok: false, error: "அதிகாரி பயனர் குறியீடு மற்றும் கடவுச்சொல்லை உள்ளிடவும்." }, 400);
    }
    const officers = await getOrSeedOfficers(db);
    const found = officers.find((o) => {
      if (!o) return false;
      const oid = String(o.id || "").trim().toUpperCase();
      const aliases = Array.isArray(o.aliases) ? o.aliases.map((a) => String(a || "").trim().toUpperCase()) : [];
      return oid === rawId || aliases.includes(rawId);
    });
    if (!found) {
      return jsonResp({ ok: false, error: "அதிகாரி பயனர் குறியீடு காணப்படவில்லை." }, 401);
    }
    if (found.active === false) {
      return jsonResp({ ok: false, error: "இந்த அதிகாரி உள்நுழைவு தற்காலிகமாக நிறுத்தப்பட்டுள்ளது." }, 403);
    }
    const expectedPin = String(found.pin || "").trim();
    if (!expectedPin || !timingSafeEqualStr(pin, expectedPin)) {
      return jsonResp({ ok: false, error: "அதிகாரி கடவுச்சொல் தவறானது." }, 401);
    }
    const exp = Date.now() + TOKEN_TTL_MS;
    const officerId = String(found.id).trim().toUpperCase();
    const role = found.role === "ceo" ? "ceo" : "deo";
    const eduDist = String(found.eduDist || (role === "ceo" ? "ALL" : "")).trim().toUpperCase();
    const titleTa = String(found.titleTa || officerId);
    const titleEn = String(found.titleEn || officerId);
    const nmmsToken = await issueToken(String(env.SESSION_SECRET).trim(), {
      role,
      officerId,
      eduDist,
      titleTa,
      titleEn,
      uNo: officerId,
      exp,
      aud: "nmms.ceosvg.in",
      verified: true,
      v: NMMS_VERSION,
    });
    return jsonResp({
      ok: true,
      verified: true,
      role,
      officerId,
      eduDist,
      titleTa,
      titleEn,
      uNo: officerId,
      exp,
      token: nmmsToken,
    });
  }

  // 5b-3) OFFICER SELF-SERVICE PASSWORD CHANGE (verified CEO / DEO token only)
  if (url.pathname === "/api/auth/officer-change-password" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    const authRes = await verifyBearerToken(request, env);
    if (!authRes.ok || (authRes.payload.role !== "ceo" && authRes.payload.role !== "deo")) {
      return jsonResp({ ok: false, error: authRes.error || "Unauthorized" }, 401);
    }
    const officerId = String(authRes.payload.officerId || authRes.payload.uNo || "").trim().toUpperCase();
    const body = await request.json().catch(() => null);
    const currentPin = String(body?.currentPassword || "").trim();
    const newPin = String(body?.newPassword || "").trim();
    if (!currentPin || newPin.length < 6 || newPin.length > 32) {
      return jsonResp({ ok: false, error: "புதிய கடவுச்சொல் குறைந்தது 6 எழுத்துகள் இருக்க வேண்டும்." }, 400);
    }
    const officers = await getOrSeedOfficers(db);
    const idx = officers.findIndex((o) => o && String(o.id || "").trim().toUpperCase() === officerId);
    if (idx < 0) return jsonResp({ ok: false, error: "அதிகாரி பதிவு காணப்படவில்லை." }, 404);
    if (!timingSafeEqualStr(currentPin, String(officers[idx].pin || "").trim())) {
      return jsonResp({ ok: false, error: "தற்போதைய கடவுச்சொல் தவறானது." }, 401);
    }
    officers[idx] = { ...officers[idx], pin: newPin, pinUpdatedAt: new Date().toISOString() };
    await ensureSchema(db);
    await db
      .prepare(
        "INSERT INTO nmms_kv_store (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
      )
      .bind(D1_OFFICERS_KEY, JSON.stringify(officers), Date.now())
      .run();
    return jsonResp({ ok: true, updated: true });
  }

  // 5c) ATOMIC STUDENT LIVE CLASS ATTENDANCE (no Bearer required, deduped by classId + emis)
  if (url.pathname === "/api/live/attend" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    await ensureSchema(db);
    const body = await request.json().catch(() => null);
    const classId = String(body?.classId || "").trim().slice(0, 80);
    const emis = String(body?.emis || "").replace(/[^0-9A-Za-z_-]/g, "").slice(0, 24);
    const name = String(body?.name || "Student").trim().slice(0, 100);
    const uNo = String(body?.uNo || "").trim().slice(0, 40);
    if (!classId || !emis) {
      return jsonResp({ ok: false, error: "classId and emis required" }, 400);
    }
    const attKey = "ceosvg_live/nmms/live_attendance_v1";
    const kv = await getKvValue(db, attKey, false);
    const list = kv.found && Array.isArray(kv.value) ? kv.value : [];
    const existsIdx = list.findIndex((x) => x && x.classId === classId && String(x.emis) === emis);
    const now = Date.now();
    if (existsIdx === -1) {
      list.push({ classId, emis, name, uNo, joinedAt: now });
      if (list.length > 5000) list.splice(0, list.length - 5000);
      await db
        .prepare(
          "INSERT INTO nmms_kv_store (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
        )
        .bind(attKey, JSON.stringify(list), now)
        .run();
    }
    const classCount = list.filter((x) => x && x.classId === classId).length;
    return jsonResp({ ok: true, classId, classCount });
  }

  // 5d) ATOMIC STUDENT LIVE CLASS DOUBT SUBMISSION (no Bearer required, capped & sanitized)
  if (url.pathname === "/api/live/doubt" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    await ensureSchema(db);
    const body = await request.json().catch(() => null);
    const classId = String(body?.classId || "").trim().slice(0, 80);
    const emis = String(body?.emis || "").replace(/[^0-9A-Za-z_-]/g, "").slice(0, 24);
    const name = String(body?.name || "Student").trim().slice(0, 80);
    const uNo = String(body?.uNo || "").trim().slice(0, 40);
    const question = String(body?.question || "").trim().slice(0, 320);
    if (!classId || !emis || !question) {
      return jsonResp({ ok: false, error: "classId, emis, and question required" }, 400);
    }
    const dKey = "ceosvg_live/nmms/live_doubts_v1";
    const kv = await getKvValue(db, dKey, false);
    const list = kv.found && Array.isArray(kv.value) ? kv.value : [];
    const now = Date.now();
    const entry = {
      id: "D_" + now + "_" + Math.random().toString(36).slice(2, 6),
      classId,
      emis,
      name,
      uNo,
      question,
      reply: "",
      answered: false,
      createdAt: now,
    };
    list.unshift(entry);
    if (list.length > 300) list.length = 300;
    await db
      .prepare(
        "INSERT INTO nmms_kv_store (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
      )
      .bind(dKey, JSON.stringify(list), now)
      .run();
    return jsonResp({ ok: true, doubt: entry });
  }

  // 6) D1 GET (reads from NMMS_DB, with transparent lazy fallback from old portal D1)
  if (url.pathname === "/api/d1/get" && request.method === "GET") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    const key = normalizeKey(url.searchParams.get("k") || "");
    if (!key || !key.startsWith("ceosvg_live/nmms/")) {
      return jsonResp({ ok: false, error: "Invalid NMMS key" }, 400);
    }
    if (key === D1_OFFICERS_KEY) {
      const authRes = await verifyBearerToken(request, env);
      if (!authRes.ok || authRes.payload.role !== "superadmin") {
        return jsonResp({ ok: false, error: "Admin Bearer token required" }, authRes.ok ? 403 : 401);
      }
      const seeded = await getOrSeedOfficers(db);
      return jsonResp(seeded, 200);
    }
    const res = await getKvValue(db, key, true);
    if (!res.found) {
      return new Response("null", { status: 404, headers: corsHeaders() });
    }
    return jsonResp(res.value, 200);
  }

  // 7) D1 UPSERT (dedicated NMMS_DB writes)
  if (url.pathname === "/api/d1/upsert" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    await ensureSchema(db);
    const body = await request.json().catch(() => null);
    const items = Array.isArray(body?.items) ? body.items : [];
    if (!items.length) return jsonResp({ ok: false, error: "No items provided" }, 400);
    if (items.length > MAX_ITEMS_PER_UPSERT) {
      return jsonResp({ ok: false, error: `Too many items (max ${MAX_ITEMS_PER_UPSERT})` }, 400);
    }

    const authRes = await verifyBearerToken(request, env);
    const now = Date.now();
    const statements = [];
    const written = [];

    for (const item of items) {
      const key = normalizeKey(item?.k);
      if (!key || !key.startsWith("ceosvg_live/nmms/")) {
        return jsonResp({ ok: false, error: `Invalid key: ${key}` }, 400);
      }
      if (!isAllowedWriteForSession(key, authRes)) {
        return jsonResp(
          {
            ok: false,
            error: authRes.ok
              ? `Forbidden write to key: ${key}`
              : `Unauthorized write to key: ${key} (${authRes.error})`,
          },
          authRes.ok ? 403 : 401
        );
      }
      const valStr = typeof item.v === "string" ? item.v : JSON.stringify(item.v);
      if (valStr.length > MAX_VALUE_BYTES) {
        return jsonResp({ ok: false, error: `Payload too large for key: ${key}` }, 413);
      }
      statements.push(
        db
          .prepare(
            "INSERT INTO nmms_kv_store (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
          )
          .bind(key, valStr, now)
      );
      written.push(key);
    }

    await db.batch(statements);
    return jsonResp({ ok: true, count: written.length, keys: written, db: "NMMS_DB" });
  }

  // 8) D1 PREFIX READ (Admin/CEO paginated range scan on NMMS_DB)
  if (url.pathname === "/api/d1/read_prefix" && request.method === "GET") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    const authRes = await verifyBearerToken(request, env);
    const allowedReadRole = authRes.ok && ["superadmin", "ceo", "deo"].includes(authRes.payload.role);
    if (!allowedReadRole) {
      return jsonResp({ ok: false, error: "Officer/Admin Bearer token required" }, authRes.ok ? 403 : 401);
    }
    await ensureSchema(db);
    const prefix = normalizeKey(url.searchParams.get("prefix") || "ceosvg_live/nmms/schools/");
    if (!prefix.startsWith("ceosvg_live/nmms/")) {
      return jsonResp({ ok: false, error: "Invalid prefix" }, 400);
    }
    if (authRes.payload.role !== "superadmin" && !prefix.startsWith("ceosvg_live/nmms/schools/")) {
      return jsonResp({ ok: false, error: "Forbidden prefix for officer role" }, 403);
    }
    const limit = Math.max(1, Math.min(500, Number(url.searchParams.get("limit") || 500)));
    const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));
    const prefixEnd = prefix + "\uffff";

    const res = await db
      .prepare(
        "SELECT k, v, updated_at FROM nmms_kv_store WHERE k >= ? AND k < ? ORDER BY k ASC LIMIT ? OFFSET ?"
      )
      .bind(prefix, prefixEnd, limit, offset)
      .all();
    const dbRows = res.results || [];
    const hasMore = dbRows.length === limit;
    const nextOffset = offset + dbRows.length;
    const outRows = dbRows.slice();

    // v1.54: Auto-sync missing schools/<uNo>/students from legacy portal D1 into NMMS_DB
    // when a school already has attempts/other keys in NMMS_DB but hasn't opened its School Dashboard yet.
    let syncedMissingStudents = 0;
    if (prefix.startsWith("ceosvg_live/nmms/schools/")) {
      const seenSchoolUNos = new Set();
      const hasStudentsUNos = new Set();
      for (const row of dbRows) {
        const m = String(row.k || "").match(/^ceosvg_live\/nmms\/schools\/([^/]+)\/([^/]+)$/);
        if (!m) continue;
        seenSchoolUNos.add(m[1]);
        if (m[2] === "students") hasStudentsUNos.add(m[1]);
      }
      const candidateUNos = [...seenSchoolUNos].filter((u) => !hasStudentsUNos.has(u)).slice(0, 20);
      if (candidateUNos.length > 0) {
        const settled = await Promise.allSettled(
          candidateUNos.map(async (uNo) => {
            const stuKey = `ceosvg_live/nmms/schools/${uNo}/students`;
            const kvRes = await getKvValue(db, stuKey, true);
            if (kvRes && kvRes.found && Array.isArray(kvRes.value) && kvRes.value.length > 0) {
              return {
                k: stuKey,
                v: JSON.stringify(kvRes.value),
                updated_at: Date.now(),
              };
            }
            return null;
          })
        );
        for (const item of settled) {
          if (item.status === "fulfilled" && item.value) {
            outRows.push(item.value);
            syncedMissingStudents++;
          }
        }
      }
    }

    return jsonResp({
      ok: true,
      db: "NMMS_DB",
      prefix,
      count: outRows.length,
      dbCount: dbRows.length,
      hasMore,
      nextOffset,
      syncedMissingStudents,
      rows: outRows,
    });
  }

  // 9) ONE-TIME KEY MIGRATION HELPER (Admin only): pull a specific batch of legacy keys from portal D1 into NMMS_DB
  if (url.pathname === "/api/d1/migrate_keys" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    const authRes = await verifyBearerToken(request, env);
    if (!authRes.ok || authRes.payload.role !== "superadmin") {
      return jsonResp({ ok: false, error: "Admin Bearer token required" }, authRes.ok ? 403 : 401);
    }
    const body = await request.json().catch(() => null);
    const keys = Array.isArray(body?.keys) ? body.keys.slice(0, 50) : [];
    const results = [];
    await ensureSchema(db);
    for (const rawKey of keys) {
      const key = normalizeKey(rawKey);
      if (!key.startsWith("ceosvg_live/nmms/")) continue;
      const fb = await fetchFromPortalFallback(key);
      if (!fb.found) {
        results.push({ key, status: "not_found" });
        continue;
      }
      await db
        .prepare(
          "INSERT INTO nmms_kv_store (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at"
        )
        .bind(key, fb.raw, Date.now())
        .run();
      results.push({ key, status: "migrated" });
    }
    return jsonResp({ ok: true, results });
  }


  // =========================================================================
  // v1.77 LIVE TRACKER PRESENCE (Active Exam-Taking Students & Logged-In Schools)
  // =========================================================================
  if (url.pathname === "/api/presence/ping" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    let body = null;
    try {
      const txt = await request.text();
      body = txt ? JSON.parse(txt) : null;
    } catch (_e) {}
    if (!body || typeof body !== "object") return jsonResp({ ok: false, error: "Invalid JSON" }, 400);

    const kind = String(body.kind || "").trim().toLowerCase();
    const uNo = String(body.uNo || "").trim().slice(0, 48);
    const emis = String(body.emis || "").trim().slice(0, 40);
    if ((kind !== "exam" && kind !== "school") || !uNo || uNo === "ALL" || uNo === "PREVIEW") {
      return jsonResp({ ok: true, skipped: true });
    }
    if (body.isDemo === true || body.impersonated === true) {
      return jsonResp({ ok: true, skipped: true });
    }
    if (kind === "exam") {
      const emUp = emis.toUpperCase();
      if (!emUp || emUp === "DEMO" || emUp.startsWith("DEMO_")) {
        return jsonResp({ ok: true, skipped: true });
      }
    }
    const id = kind === "exam" ? `EXAM_${uNo}_${emis}` : `SCH_${uNo}`;
    const now = Date.now();
    await ensureSchema(db);
    await db.prepare(
      `INSERT INTO nmms_live_presence
        (id, kind, u_no, school_name, block, edu_dist, school_level, student_name, emis, exam_mode, exam_title, q_current, q_total, answered, sec_left, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         school_name = excluded.school_name,
         block = excluded.block,
         edu_dist = excluded.edu_dist,
         school_level = excluded.school_level,
         student_name = excluded.student_name,
         exam_mode = excluded.exam_mode,
         exam_title = excluded.exam_title,
         q_current = excluded.q_current,
         q_total = excluded.q_total,
         answered = excluded.answered,
         sec_left = excluded.sec_left,
         updated_at = excluded.updated_at`
    ).bind(
      id,
      kind,
      uNo,
      String(body.schoolName || "").trim().slice(0, 140),
      String(body.block || "").trim().slice(0, 60),
      String(body.eduDist || "").trim().slice(0, 32),
      String(body.schoolLevel || "").trim().slice(0, 24),
      String(body.studentName || "").trim().slice(0, 100),
      emis,
      String(body.examMode || "").trim().slice(0, 60),
      String(body.examTitle || "").trim().slice(0, 140),
      Math.max(0, Number(body.qCurrent || 0) | 0),
      Math.max(0, Number(body.qTotal || 0) | 0),
      Math.max(0, Number(body.answered || 0) | 0),
      Math.max(0, Number(body.secLeft || 0) | 0),
      now
    ).run();
    return jsonResp({ ok: true, id, updatedAt: now });
  }

  if (url.pathname === "/api/presence/leave" && request.method === "POST") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    let body = null;
    try {
      const txt = await request.text();
      body = txt ? JSON.parse(txt) : null;
    } catch (_e) {}
    const kind = String(body?.kind || "").trim().toLowerCase();
    const uNo = String(body?.uNo || "").trim().slice(0, 48);
    const emis = String(body?.emis || "").trim().slice(0, 40);
    const id = String(body?.id || (kind === "exam" && uNo && emis ? `EXAM_${uNo}_${emis}` : (kind === "school" && uNo ? `SCH_${uNo}` : ""))).trim();
    if (!id) return jsonResp({ ok: true, skipped: true });
    await ensureSchema(db);
    await db.prepare("DELETE FROM nmms_live_presence WHERE id = ?").bind(id).run();
    return jsonResp({ ok: true, removed: id });
  }

  if (url.pathname === "/api/presence/live" && request.method === "GET") {
    if (!db) return jsonResp({ ok: false, error: "NMMS_DB not bound" }, 500);
    const authRes = await verifyBearerToken(request, env);
    const role = String(authRes?.payload?.role || "").toLowerCase();
    if (!authRes.ok || !["superadmin", "ceo", "deo"].includes(role)) {
      return jsonResp({ ok: false, error: "Officer/Admin Bearer token required" }, authRes.ok ? 403 : 401);
    }
    const now = Date.now();
    const windowMs = 180000; // 3-minute live window
    const cutoff = now - windowMs;
    await ensureSchema(db);
    await db.prepare("DELETE FROM nmms_live_presence WHERE updated_at < ?").bind(cutoff).run();
    const res = await db.prepare(
      "SELECT id, kind, u_no, school_name, block, edu_dist, school_level, student_name, emis, exam_mode, exam_title, q_current, q_total, answered, sec_left, updated_at FROM nmms_live_presence WHERE updated_at >= ? ORDER BY updated_at DESC LIMIT 500"
    ).bind(cutoff).all();
    const rows = Array.isArray(res?.results) ? res.results : [];
    const activeExams = [];
    const activeSchools = [];
    for (const r of rows) {
      const item = {
        id: r.id,
        kind: r.kind,
        uNo: r.u_no,
        schoolName: r.school_name || "",
        block: r.block || "",
        eduDist: r.edu_dist || "",
        schoolLevel: r.school_level || "",
        studentName: r.student_name || "",
        emis: r.emis || "",
        examMode: r.exam_mode || "",
        examTitle: r.exam_title || "",
        qCurrent: Number(r.q_current || 0),
        qTotal: Number(r.q_total || 0),
        answered: Number(r.answered || 0),
        secLeft: Number(r.sec_left || 0),
        updatedAt: Number(r.updated_at || 0),
        agoSec: Math.max(0, Math.round((now - Number(r.updated_at || now)) / 1000))
      };
      if (r.kind === "exam") activeExams.push(item);
      else if (r.kind === "school") activeSchools.push(item);
    }
    return jsonResp({ ok: true, now, windowSec: 180, activeExams, activeSchools });
  }

  return jsonResp({ ok: false, error: "Endpoint not found", path: url.pathname }, 404);
}
