<div align="center">

# Cloudflare Relay

**Send any HTTP request through your own Cloudflare Worker — fast, free tier friendly, one small file.**

[![Live demo](https://img.shields.io/badge/demo-try%20it-f38020)](https://30200dotir.github.io/cloudflare-relay/)
[![CI](https://github.com/30200dotIR/cloudflare-relay/actions/workflows/ci.yml/badge.svg)](https://github.com/30200dotIR/cloudflare-relay/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

</div>

---

**Test page:** https://30200dotir.github.io/cloudflare-relay/

Enter your Worker address and secret (kept only in your browser), pick a method and URL, and send.

## How it works

```
your app ──GET /relay?target=<url>  (X-Relay-Secret: …)──► your Worker ──► target
your app ◄──────────── the target's status, headers and body, unchanged ◄────┘
```

- The Worker checks the secret against `RELAY_SECRETS`, forwards the method, headers and body, and streams the answer
  back with open CORS (browsers can read the body and the headers).
- Optional **double hop**: `&next=https://worker-b…` sends it Worker A → Worker B → target.
- The caller's identifying headers (`cf-*`, `x-forwarded-*`, `x-real-ip`) and the secret are never sent on.

## Create your Worker (once, in the browser)

1. https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Create Worker** → name it `relay` → **Deploy**.
2. **Edit code** → replace everything with [`src/worker.js`](src/worker.js) → **Deploy**.
3. **Settings** → **Variables and Secrets** → **Add** a **Secret** named `RELAY_SECRETS` with your secrets,
   comma-separated (e.g. `app1-7Hq2x9,app2-Lm4p8Z`) → **Deploy**.

Your Worker is now at `https://relay.<your-subdomain>.workers.dev`. More detail and troubleshooting:
[docs/SETUP.md](docs/SETUP.md).

## Use it — plain HTTP

Send your request to the Worker's `/relay` with the real address in `target` and your secret in the
`X-Relay-Secret` header. Method, headers and body pass through as they are.

```bash
# GET
curl -H "X-Relay-Secret: app1-7Hq2x9" \
  "https://relay.you.workers.dev/relay?target=https%3A%2F%2Fapi.ipify.org%3Fformat%3Djson"

# POST with a JSON body
curl -X POST -H "X-Relay-Secret: app1-7Hq2x9" -H "Content-Type: application/json" \
  -d '{"hello":"world"}' \
  "https://relay.you.workers.dev/relay?target=https%3A%2F%2Fhttpbin.org%2Fpost"
```

Any language that can make an HTTP request can use it; the clients below just save a few lines.

## Clients

| Language | File |
|---|---|
| JavaScript (Node 18+, browsers, React Native) | [`clients/javascript/cloudflare_relay.js`](clients/javascript/cloudflare_relay.js) |
| PHP 8.0+ (cURL, retries, cookies, double hop) | [`clients/php/CloudflareRelay.php`](clients/php/CloudflareRelay.php) |
| Anything else | plain HTTP: `GET/POST … /relay?target=<url>` with the `X-Relay-Secret` header |

```js
const { CloudflareRelay } = require('./clients/javascript/cloudflare_relay.js');
const relay = new CloudflareRelay({ worker: 'https://relay.you.workers.dev', secret: '…' });
const res = await relay.get('https://api.ipify.org?format=json');   // a normal fetch Response
console.log(res.status, await res.json());
```

```php
require 'clients/php/CloudflareRelay.php';
$relay = new CloudflareRelay('https://relay.you.workers.dev', '…');
$r = $relay->get('https://api.ipify.org?format=json');   // ['status' => 200, 'body' => '…', 'error' => null, 'info' => […]]
```

## Repository layout

```
src/worker.js          the Worker
wrangler.toml          deploy settings (the secrets are not in it)
clients/<language>/    clients
docs/index.html        the live test page (GitHub Pages)
```

## Notes

- Cloudflare's free plan allows 100,000 Worker requests a day.
- The target sees a Cloudflare IP. Cloudflare's terms apply to what you relay; don't use it to abuse other services.
- `?secret=` in the address still works for older clients, but prefer the header: addresses end up in logs.

## Security

See [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) — © 2025 Armin KH
