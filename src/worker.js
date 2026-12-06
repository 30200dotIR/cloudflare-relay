/**
 * Cloudflare Relay — a Cloudflare Worker that forwards any HTTP request to a target and returns the answer as is.
 *
 *   Relay:            /relay?target=<url>[&next=<second worker>][&cache=<seconds>]
 *   Named endpoint:   /<name>/<path>?<query>       → the base address set for <name> in RELAY_RULES, + /<path>?<query>
 *   Telegram webhook: /relay?forward=<your backend>        (Telegram POSTs here; the update goes on to the backend)
 *   The secret: `X-Relay-Secret` header (or `?secret=`, older clients and Telegram webhooks).
 *
 * Settings (dashboard → Worker → Settings → Variables and Secrets):
 * - RELAY_SECRETS (Secret, required): the allowed secrets, comma-separated.
 * - RELAY_RULES (Secret, optional): per secret, JSON, e.g.
 *     {"appA-7Hq2x9": {"hosts": ["*.example.com"], "perMinute": 60,
 *                      "endpoints": {"tg": "https://api.telegram.org/bot123:ABC"}}}
 *   `hosts`: the only targets this secret may reach (`*.` matches any subdomain). `perMinute`: most requests a minute.
 *   `endpoints`: named base addresses, so apps call /tg/sendMessage and never hold the real token.
 *   A secret without rules has no limits.
 * - RELAY_EXITS (Variable, optional): other relay Workers, comma-separated. When the target refuses this Worker
 *   (network error, or a status in RELAY_RETRY_ON, default 403,429,451,503), the same request is tried through each
 *   in turn. They need the same secret. The answer says which one was used: `X-Relay-Exit`.
 *
 * `cache=<seconds>` (GET only, 1–86400) keeps 2xx answers at Cloudflare's edge (per secret); `X-Relay-Cache: HIT/MISS`.
 * Cloudflare only caches on a custom domain; on *.workers.dev it is always MISS.
 *
 * Always: private and local addresses (10.*, 192.168.*, 127.*, 169.254.*, localhost, …) are refused; the caller's
 * identifying headers and the secret are never sent on; answers get open CORS.
 *
 * MIT License — © 2025 Armin KH
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,PATCH,HEAD,OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Expose-Headers': '*', // lets browser code read the upstream headers
};

// Headers that would reveal the caller, or are Cloudflare's own: never sent on.
const DROP = /^(host|cf-.*|x-forwarded-.*|x-real-ip|true-client-ip|forwarded|x-relay-secret|cdn-loop)$/i;

const HOP = 'X-Relay-Hop'; // set on requests to another exit, so exits never chain further

/** SHA-256 of text, as hex (to keep secrets out of cache keys). */
async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const reply = (status, text) =>
  new Response(text, { status, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8' } });

/** Constant-time string compare, so a secret can't be guessed from response times. */
function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** A private, local or link-local address (or a name for one): never relayed to. */
function isPrivate(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  const v4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (h.includes(':')) return h === '::1' || h === '::' || /^(fc|fd|fe8|fe9|fea|feb)/.test(h) || h.startsWith('::ffff:');
  return false;
}

/** Whether [hostname] is in [hosts] (`*.example.com` matches example.com's subdomains). */
function hostAllowed(hostname, hosts) {
  const h = hostname.toLowerCase();
  return hosts.some((p) => {
    const rule = String(p).toLowerCase();
    return rule.startsWith('*.') ? h.endsWith(rule.slice(1)) : h === rule;
  });
}

// Requests per secret in the current minute. Kept in this Worker instance's memory, so it counts per Cloudflare
// location and restarts with the instance: a guard against runaway apps, not a hard limit (see docs/SETUP.md).
const hits = new Map();
function overLimit(secret, perMinute) {
  const minute = Math.floor(Date.now() / 60000);
  const seen = hits.get(secret);
  const count = seen && seen.minute === minute ? seen.count + 1 : 1;
  hits.set(secret, { minute, count });
  if (hits.size > 1000) hits.clear(); // never grows without bound
  return count > perMinute;
}

/** Checks a target address: http(s), not private, and allowed for this secret. Returns an error text, or null. */
function checkTarget(raw, rule) {
  let u;
  try { u = new URL(raw); } catch { return 'not a valid address'; }
  if (!/^https?:$/.test(u.protocol)) return 'must start with http:// or https://';
  if (isPrivate(u.hostname)) return 'private and local addresses are not allowed';
  if (rule && Array.isArray(rule.hosts) && rule.hosts.length && !hostAllowed(u.hostname, rule.hosts)) {
    return `${u.hostname} is not allowed for this secret`;
  }
  return null;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    const url = new URL(request.url);
    const secret = request.headers.get('X-Relay-Secret') || url.searchParams.get('secret') || '';
    const forward = url.searchParams.get('forward');
    const next = url.searchParams.get('next');

    // ── Who is asking ──
    const allowed = String(env.RELAY_SECRETS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!allowed.length) return reply(500, 'RELAY_SECRETS is not set (Worker → Settings → Variables and Secrets)');
    if (!secret || !allowed.some((s) => same(s, secret))) return reply(401, 'Unauthorized');
    let rules = {};
    try { rules = env.RELAY_RULES ? JSON.parse(env.RELAY_RULES) : {}; } catch { return reply(500, 'RELAY_RULES is not valid JSON'); }
    const rule = Object.entries(rules).find(([s]) => same(s, secret))?.[1] || null;
    // Counted only for requests that are really sent (refused ones don't use up the limit).
    const limited = () => rule && Number(rule.perMinute) > 0 && overLimit(secret, Number(rule.perMinute));
    const tooMany = () => new Response('Too many requests', { status: 429, headers: { ...CORS, 'Retry-After': '60' } });

    // ── Telegram webhook: the update goes on to your backend as JSON ──
    if (forward) {
      const bad = checkTarget(forward, rule);
      if (bad) return reply(400, `forward: ${bad}`);
      if (limited()) return tooMany();
      try {
        const res = await fetch(forward, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: await request.text(),
        });
        // Telegram only needs a 2xx to stop retrying; your backend's status is passed back as is.
        return new Response(await res.text(), { status: res.status, headers: CORS });
      } catch (err) {
        return reply(502, 'Forward error: ' + err.message);
      }
    }

    // ── Relay: the target is ?target=, or a named endpoint (/<name>/<path>) ──
    let target = url.searchParams.get('target');
    let viaEndpoint = false;
    const name = url.pathname.split('/')[1] || '';
    if (name && name !== 'relay') {
      const base = rule && rule.endpoints && rule.endpoints[name];
      if (!base) return reply(404, `No endpoint named "${name}" for this secret`);
      const rest = url.pathname.split('/').slice(2).join('/');
      const query = new URLSearchParams(url.search);
      for (const k of ['secret', 'cache', 'next']) query.delete(k);
      target = base.replace(/\/$/, '') + (rest ? '/' + rest : '') + (query.toString() ? '?' + query : '');
      viaEndpoint = true; // the address was set by you in RELAY_RULES, so `hosts` doesn't apply
    }
    if (!target) return reply(400, 'Missing target');
    const bad = checkTarget(target, viaEndpoint ? null : rule);
    if (bad) return reply(bad.includes('not allowed for this secret') ? 403 : 400, `target: ${bad}`);
    if (next && !(checkTarget(next, null) === null && next.startsWith('https://'))) {
      return reply(400, 'next must be a public https:// address');
    }
    if (limited()) return tooMany();

    // Cache (GET only): per secret and address.
    const cacheFor = Math.min(Math.max(Number(url.searchParams.get('cache')) || 0, 0), 86400);
    const canCache = cacheFor > 0 && request.method === 'GET' && !next;
    const cacheKey = canCache ? new Request(`https://relay-cache.invalid/${await sha256(secret)}/${encodeURIComponent(target)}`) : null;
    if (cacheKey) {
      const hit = await caches.default.match(cacheKey);
      if (hit) {
        const out = new Headers(hit.headers);
        out.set('X-Relay-Cache', 'HIT');
        return new Response(hit.body, { status: hit.status, headers: out });
      }
    }

    const headers = new Headers();
    for (const [k, v] of request.headers) if (!DROP.test(k) && k.toLowerCase() !== HOP.toLowerCase()) headers.set(k, v);
    // The body is read once, so it can be sent again through another exit.
    const body = ['GET', 'HEAD'].includes(request.method) ? null : await request.arrayBuffer();
    const send = (endpoint, viaExit) => {
      const h = new Headers(headers);
      if (viaExit) { h.set('X-Relay-Secret', secret); h.set(HOP, '1'); }
      return fetch(endpoint, { method: request.method, headers: h, body, redirect: 'follow' });
    };

    // This Worker first (or the `next` hop), then each exit in RELAY_EXITS while the target refuses.
    const tries = [{ exit: 'self', url: next ? `${next.replace(/\/$/, '')}/relay?target=${encodeURIComponent(target)}` : target, viaExit: !!next }];
    if (!request.headers.get(HOP)) {
      for (const e of String(env.RELAY_EXITS || '').split(',').map((x) => x.trim()).filter(Boolean)) {
        if (checkTarget(e, null) === null && e.startsWith('https://')) {
          tries.push({ exit: new URL(e).host, url: `${e.replace(/\/$/, '')}/relay?target=${encodeURIComponent(target)}`, viaExit: true });
        }
      }
    }
    const retryOn = String(env.RELAY_RETRY_ON || '403,429,451,503').split(',').map(Number);

    // Keep the first answer unless an exit does better. An exit's answer counts only if it really came from a relay
    // Worker (it carries X-Relay-Exit) — so a missing or broken exit never replaces the target's own answer.
    let upstream = null, used = 'self', lastError = null;
    for (const [i, t] of tries.entries()) {
      try {
        const res = await send(t.url, t.viaExit);
        if (i > 0 && !res.headers.get('X-Relay-Exit')) continue; // not a relay Worker: ignore it
        if (upstream) await upstream.body?.cancel(); // drop the answer we're replacing
        upstream = res;
        used = t.exit;
        if (!retryOn.includes(res.status)) break;
      } catch (err) {
        lastError = err;
      }
    }
    if (!upstream) return reply(502, 'Fetch error: ' + (lastError ? lastError.message : 'no answer'));

    const out = new Headers(upstream.headers);
    for (const [k, v] of Object.entries(CORS)) out.set(k, v);
    out.set('X-Relay-Exit', used);
    if (cacheKey) out.set('X-Relay-Cache', 'MISS');
    const res = new Response(upstream.body, { status: upstream.status, headers: out });
    if (cacheKey && upstream.ok) {
      const copy = res.clone();
      const stored = new Headers(copy.headers);
      stored.set('Cache-Control', `public, max-age=${cacheFor}`);
      ctx.waitUntil(caches.default.put(cacheKey, new Response(copy.body, { status: copy.status, headers: stored })));
    }
    return res;
  },
};
