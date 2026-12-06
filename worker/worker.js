/* StudyFlow AI proxy + push server.
   - /chat/completions  : forwards to Gemini with the server key (CORS: site origin only)
   - /push/register     : stores a push subscription + its alarm jobs in KV
   - scheduled()        : sends due push pings every minute

   Limits (v2):
   - 20 requests / hour / IP, in memory per data centre (fast abuse guard, unchanged).
   - 30 requests / UTC day / device, counted in D1 from the X-SF-Device header the app sends.
   - 150 requests / UTC day / IP, in D1, as a backstop when someone rotates device ids.
   The daily counters are real server state: clearing browser data no longer resets them.
   If D1 is unavailable the IP cap falls back to a strict in-memory daily cap per data
   centre (FALLBACK_IP_DAILY_MAX) and logs it, so an outage is neither unmetered nor a
   total outage for students. */
const ALLOWED_ORIGIN = "https://ym6642909-pixel.github.io";
const UPSTREAM = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
// The proxy pins the model and the token ceiling: the client cannot pick either.
const MODEL = "gemini-3.5-flash-lite";
const MAX_TOKENS = 2048;
const MAX_BODY_BYTES = 200 * 1024;
// Push services we are willing to POST to. Anything else is refused at registration
// and skipped at send time, so the worker can never be aimed at another host.
const PUSH_HOSTS = ["fcm.googleapis.com", "web.push.apple.com"];
const PUSH_SUFFIXES = [".push.services.mozilla.com", ".notify.windows.com"];
function allowedPushEndpoint(raw) {
  let u;
  try { u = new URL(String(raw)); } catch (e) { return false; }
  if (u.protocol !== "https:") return false;
  const host = u.hostname.toLowerCase();
  if (PUSH_HOSTS.indexOf(host) !== -1) return true;
  return PUSH_SUFFIXES.some((suf) => host.endsWith(suf));
}
const WINDOW_MS = 3600000;
const MAX_REQUESTS = 20;
const DAILY_MAX = 30;
const IP_DAILY_MAX = 150;
// Used only while the D1 counters are unavailable: low enough that an outage cannot be
// abused, high enough that a student working through the day is not cut off.
const FALLBACK_IP_DAILY_MAX = 40;
const buckets = new Map();
function isRateLimited(key) {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now - b.start >= WINDOW_MS) { b = { start: now, count: 0 }; buckets.set(key, b); }
  b.count += 1;
  if (buckets.size > 10000) buckets.clear();
  return b.count > MAX_REQUESTS;
}
const fbDaily = new Map();
// In-memory daily counter per IP, used when D1 is down. Lives in the isolate only, so it
// is a backstop, not a real quota.
function fallbackIpCount(ipKey, day) {
  const key = day + "|" + ipKey;
  const n = (fbDaily.get(key) || 0) + 1;
  if (fbDaily.size > 20000) fbDaily.clear();
  fbDaily.set(key, n);
  return n;
}
async function sha(s) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function utcDay() { return new Date().toISOString().slice(0, 10); }
function secondsToReset() {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(60, Math.floor((next - now.getTime()) / 1000));
}
// Counts one hit for (kind, id, day) and returns the running total, or null when the store is down.
async function bumpCounter(env, kind, id, day) {
  try {
    if (!env.DB) return null;
    const key = kind + ":" + day + ":" + id;
    const row = await env.DB.prepare(
      "INSERT INTO ai_daily (k, day, n) VALUES (?, ?, 1) " +
      "ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ai_daily.day = ? THEN ai_daily.n + 1 ELSE 1 END, day = ? " +
      "RETURNING n"
    ).bind(key, day, day, day).first();
    if (row && row.n != null) return Number(row.n);
    const back = await env.DB.prepare("SELECT n FROM ai_daily WHERE k = ?").bind(key).first();
    return back && back.n != null ? Number(back.n) : null;
  } catch (e) {
    console.log("counter error " + (e && e.message));
    return null;
  }
}
function b64u(buf) { let s = ""; const u = new Uint8Array(buf); for (const c of u) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function vapidAuth(env, endpoint) {
  const jwk = JSON.parse(env.VAPID_JWK);
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const aud = new URL(endpoint).origin;
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ typ: "JWT", alg: "ES256" }) + "." + enc({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:ym6642909@gmail.com" });
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(unsigned));
  return "vapid t=" + unsigned + "." + b64u(sig) + ", k=" + env.VAPID_PUB;
}
async function sendOne(env, name, now) {
  const rec = await env.SUBS.get(name, "json");
  if (!rec || !rec.jobs || !rec.sub) return;
  // Re-check the allowlist at send time: a record stored before this rule existed
  // must never be used to POST anywhere else.
  if (!allowedPushEndpoint(rec.sub.endpoint)) { await env.SUBS.delete(name); return; }
  const due = rec.jobs.filter((j) => j.time <= now);
  if (!due.length) return;
  const keep = rec.jobs.filter((j) => j.time > now);
  const sent = rec.sent || [];
  let dead = false;
  for (const j of due) {
    sent.push(j.id);
    if (now - j.time > 30 * 60 * 1000) continue;
    try {
      const r = await fetch(rec.sub.endpoint, { method: "POST", headers: { Authorization: await vapidAuth(env, rec.sub.endpoint), TTL: "3600", Urgency: "high", "Content-Length": "0" } });
      console.log("push status " + r.status + " " + (await r.text()).slice(0, 120));
      if (r.status === 404 || r.status === 410) dead = true;
    } catch (e) { console.log("push err " + e.message); }
  }
  if (dead) { await env.SUBS.delete(name); }
  else { await env.SUBS.put(name, JSON.stringify({ sub: rec.sub, jobs: keep, sent: sent.slice(-300), upd: Date.now() }), { expirationTtl: 60 * 60 * 24 * 30 }); }
}
async function runPush(env) {
  const now = Date.now();
  let cursor;
  let seen = 0;
  do {
    const page = await env.SUBS.list({ prefix: "s:", cursor });
    cursor = page.list_complete ? undefined : page.cursor;
    const names = page.keys.map((k) => k.name);
    seen += names.length;
    for (let i = 0; i < names.length; i += 20) {
      await Promise.all(names.slice(i, i + 20).map((n) => sendOne(env, n, now).catch((e) => console.log("push item err " + e.message))));
    }
  } while (cursor);
  console.log("push run " + seen + " subs");
}
export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-SF-Device",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
    const json = (obj, status, extra = {}) => new Response(JSON.stringify(obj), { status: status, headers: Object.assign({}, corsHeaders, { "Content-Type": "application/json" }, extra) });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "/health") return json({ ok: true, service: "studyflow-ai", dailyCap: DAILY_MAX }, 200);
    if (url.pathname === "/push/register") {
      if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
      if (request.headers.get("Origin") !== ALLOWED_ORIGIN) return json({ error: "forbidden_origin" }, 403);
      let d;
      try { d = await request.json(); } catch (e) { return json({ error: "bad_request" }, 400); }
      const sub = d && d.subscription;
      if (!sub || typeof sub.endpoint !== "string" || sub.endpoint.length > 1000 || !allowedPushEndpoint(sub.endpoint)) return json({ error: "bad_subscription" }, 400);
      const jobs = (Array.isArray(d.jobs) ? d.jobs : []).filter((j) => j && typeof j.id === "string" && j.id.length < 80 && Number.isFinite(j.time)).slice(0, 200).map((j) => ({ id: j.id, time: Math.floor(j.time) }));
      const key = "s:" + await sha(sub.endpoint);
      const old = await env.SUBS.get(key, "json") || { sent: [] };
      const sent = old.sent || [];
      await env.SUBS.put(key, JSON.stringify({ sub: { endpoint: sub.endpoint }, jobs: jobs.filter((j) => !sent.includes(j.id)), sent: sent.slice(-300), upd: Date.now() }), { expirationTtl: 60 * 60 * 24 * 30 });
      return json({ ok: true, jobs: jobs.length }, 200);
    }
    if (url.pathname !== "/chat/completions") return json({ error: "not_found" }, 404);
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    if (request.headers.get("Origin") !== ALLOWED_ORIGIN) return json({ error: "forbidden_origin" }, 403);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (isRateLimited(ip)) {
      return json({ error: { message: "Rate limit reached. Please try again in about an hour.", type: "rate_limit" } }, 429, { "Retry-After": "3600" });
    }

    // Server-side daily cap. The device id comes from the app; the IP cap covers id rotation.
    const device = (request.headers.get("X-SF-Device") || "").trim().slice(0, 80);
    const day = utcDay();
    const retry = String(secondsToReset());
    if (device) {
      const devKey = (await sha("dev|" + device)).slice(0, 40);
      const n = await bumpCounter(env, "d", devKey, day);
      if (n !== null && n > DAILY_MAX) {
        return json({ error: { message: "SF_DAILY_LIMIT: the free assistant allows " + DAILY_MAX + " messages per day.", type: "daily_limit" } }, 429, { "Retry-After": retry });
      }
    }
    const ipKey = (await sha("ip|" + ip)).slice(0, 40);
    const ipN = await bumpCounter(env, "i", ipKey, day);
    // If the counter store is down we cannot read the real daily total, so we meter the IP
    // in memory against a much lower cap instead of letting requests through unmetered.
    let ipTotal = ipN;
    let ipCap = IP_DAILY_MAX;
    if (ipN === null) {
      ipTotal = fallbackIpCount(ipKey, day);
      ipCap = FALLBACK_IP_DAILY_MAX;
      console.log("d1 unavailable, fallback ip cap " + ipTotal + "/" + ipCap);
    }
    if (ipTotal > ipCap) {
      return json({ error: { message: "SF_DAILY_LIMIT: too many messages from this network today.", type: "daily_limit" } }, 429, { "Retry-After": retry });
    }

    if (!env.GEMINI_API_KEY) return json({ error: "server_misconfigured" }, 500);
    const declared = Number(request.headers.get("Content-Length") || 0);
    if (declared > MAX_BODY_BYTES) return json({ error: { message: "request_too_large" } }, 413);
    let raw;
    try { raw = await request.text(); } catch (e) { return json({ error: "bad_request" }, 400); }
    if (raw.length > MAX_BODY_BYTES) return json({ error: { message: "request_too_large" } }, 413);
    let body;
    try {
      body = JSON.parse(raw);
      if (!body || typeof body !== "object" || !Array.isArray(body.messages)) return json({ error: "bad_request" }, 400);
      // Server decides the model and the token ceiling.
      body.model = MODEL;
      const mt = Number(body.max_tokens);
      body.max_tokens = Number.isFinite(mt) && mt > 0 && mt < MAX_TOKENS ? Math.floor(mt) : MAX_TOKENS;
    } catch (e) { return json({ error: "bad_request" }, 400); }
    let upstream;
    try {
      upstream = await fetch(UPSTREAM, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.GEMINI_API_KEY }, body: JSON.stringify(body) });
    } catch (e) { return json({ error: { message: "upstream_unreachable" } }, 502); }
    const headers = new Headers(corsHeaders);
    headers.set("Content-Type", upstream.headers.get("Content-Type") || "application/json");
    return new Response(upstream.body, { status: upstream.status, headers: headers });
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runPush(env).then(() => console.log("cron ok"), (e) => console.log("cron err " + e.message)));
  },
};
