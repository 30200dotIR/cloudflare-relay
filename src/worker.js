/**
 * Cloudflare Relay — a Cloudflare Worker that forwards any HTTP request to a target and returns the answer as is.
 *
 *   https://<your-worker>.workers.dev/relay?target=<url>[&next=<second worker>]
 *   with the secret in the `X-Relay-Secret` header (or `?secret=`, older clients)
 *
 * - The allowed secrets live in the `RELAY_SECRETS` Worker secret (comma-separated; dashboard → Settings → Variables and
 *   Secrets), never in the code.
 * - Optional second hop (`next`): Worker A → Worker B → target.
 * - Returns the upstream status, headers and body unchanged, plus open CORS so browsers can read them.
 * - Strips the caller's identifying headers (cf-*, x-forwarded-*, x-real-ip) and the secret before forwarding.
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

const reply = (status, text) => new Response(text, { status, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8' } });

/** Constant-time string compare, so the secret can't be guessed from response times. */
function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    const url = new URL(request.url);
    const secret = request.headers.get('X-Relay-Secret') || url.searchParams.get('secret') || '';
    const target = url.searchParams.get('target');
    const next = url.searchParams.get('next');

    const allowed = String(env.RELAY_SECRETS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!allowed.length) return reply(500, 'RELAY_SECRETS is not set (Worker → Settings → Variables and Secrets)');
    if (!secret || !allowed.some((s) => same(s, secret))) return reply(401, 'Unauthorized');
    if (!target) return reply(400, 'Missing target');
    if (!/^https?:\/\//i.test(target)) return reply(400, 'target must start with http:// or https://');

    // Optional second hop: the next Worker gets the same target and secret.
    let endpoint = target;
    if (next) {
      if (!/^https:\/\//i.test(next)) return reply(400, 'next must start with https://');
      endpoint = `${next.replace(/\/$/, '')}/relay?target=${encodeURIComponent(target)}`;
    }

    const headers = new Headers();
    for (const [k, v] of request.headers) if (!DROP.test(k)) headers.set(k, v);
    if (next) headers.set('X-Relay-Secret', secret);

    try {
      const upstream = await fetch(endpoint, {
        method: request.method,
        headers,
        body: ['GET', 'HEAD'].includes(request.method) ? null : request.body,
        redirect: 'follow',
      });
      const out = new Headers(upstream.headers);
      for (const [k, v] of Object.entries(CORS)) out.set(k, v);
      return new Response(upstream.body, { status: upstream.status, headers: out });
    } catch (err) {
      return reply(502, 'Fetch error: ' + err.message);
    }
  },
};
