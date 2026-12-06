<div align="center">

# ☁️ Cloudflare Relay

### Send any HTTP request through your own Cloudflare Worker — fast, free, one small file.

[![Live demo](https://img.shields.io/badge/▶_live_demo-try_it-f38020?style=for-the-badge)](https://30200dotir.github.io/cloudflare-relay/)
[![CI](https://img.shields.io/github/actions/workflow/status/30200dotIR/cloudflare-relay/ci.yml?branch=main&style=for-the-badge&label=CI)](https://github.com/30200dotIR/cloudflare-relay/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-MIT-22c55e?style=for-the-badge)](LICENSE)

![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Node_18+-F7DF1E?logo=javascript&logoColor=black)
![Python](https://img.shields.io/badge/Python-3.8+-3776AB?logo=python&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-8.0+-777BB4?logo=php&logoColor=white)
![Dart](https://img.shields.io/badge/Dart-Flutter-0175C2?logo=dart&logoColor=white)
![curl](https://img.shields.io/badge/curl-plain_HTTP-073551?logo=curl&logoColor=white)

**[Test page](https://30200dotir.github.io/cloudflare-relay/)** · **[Setup](docs/SETUP.md)** · **[Security](SECURITY.md)** · **[Changelog](CHANGELOG.md)**

</div>

---

## ✨ Why

| | |
|---|---|
| ⚡ **Fast** | Milliseconds, on Cloudflare's edge — no runners to start. |
| 🆓 **Free tier friendly** | 100,000 requests a day on the free plan. |
| 🔑 **Per-app secrets** | Each app gets its own secret, with its own hosts and rate limit. |
| 🤖 **Telegram webhooks** | Pass a bot's updates on to a backend Telegram can't reach. |
| 🛡️ **Safe by default** | Private addresses refused, your IP headers never forwarded. |
| 🌐 **Plain HTTP** | `GET`/`POST`/… to one URL — any language works. |

## 🔄 How it works

```mermaid
flowchart LR
    A([📱 Your app]) -->|request + secret| W[☁️ Your Worker]
    W --> T([🌍 Target])
    T -.->|answer| W -.->|answer| A
```

<details>
<summary><b>🔁 Double hop</b> — Worker A → Worker B → target</summary>

```mermaid
flowchart LR
    App([📱 App]) --> A[☁️ Worker A] --> B[☁️ Worker B] --> T([🌍 Target])
```
</details>

<details>
<summary><b>🤖 Telegram webhook</b> — updates passed on to your backend</summary>

```mermaid
flowchart LR
    TG([🤖 Telegram]) --> W[☁️ Worker] --> B([🖥️ Your backend])
```
</details>

## 🚀 Try it now

**Test page → [30200dotir.github.io/cloudflare-relay](https://30200dotir.github.io/cloudflare-relay/)**

Enter your Worker address and secret (kept only in your browser), pick a method and URL, and send. You see the status,
the time, the body and every response header.

## 🛠️ Create your Worker — once, in the browser

> [!IMPORTANT]
> Already have one? Follow [Update a Worker you already have](docs/SETUP.md#update-a-worker-you-already-have) — set the
> secret **before** pasting the new code.

1. **[dash.cloudflare.com](https://dash.cloudflare.com)** → **Workers & Pages** → **Create** → **Create Worker** →
   name it `relay` → **Deploy**.
2. **Edit code** → replace everything with [`src/worker.js`](src/worker.js) → **Deploy**.
3. **Settings** → **Variables and Secrets** → **Add** a **Secret** `RELAY_SECRETS` = `app1-7Hq2x9,app2-Lm4p8Z` →
   **Deploy**.

Your Worker is live at `https://relay.<your-subdomain>.workers.dev`. Every setting, step by step:
[docs/SETUP.md](docs/SETUP.md).

## 🌐 Use it — plain HTTP

```http
GET https://relay.you.workers.dev/relay?target=https%3A%2F%2Fapi.ipify.org%3Fformat%3Djson
X-Relay-Secret: app1-7Hq2x9
```

```bash
# GET
curl -H "X-Relay-Secret: app1-7Hq2x9" \
  "https://relay.you.workers.dev/relay?target=https%3A%2F%2Fapi.ipify.org%3Fformat%3Djson"

# POST with a JSON body
curl -X POST -H "X-Relay-Secret: app1-7Hq2x9" -H "Content-Type: application/json" \
  -d '{"hello":"world"}' \
  "https://relay.you.workers.dev/relay?target=https%3A%2F%2Fhttpbin.org%2Fpost"
```

| Parameter | Where | Meaning |
|---|---|---|
| `target` | query | the address to call, URL-encoded |
| `X-Relay-Secret` | header | one of your secrets (`?secret=` also works) |
| `next` | query, optional | a second Worker, for a double hop |
| `forward` | query, optional | Telegram webhook mode: POST the body on to this backend |

## 🧰 Clients

| | Language | Client | Example |
|---|---|---|---|
| 🌀 | curl | — | [`curl.sh`](examples/curl.sh) |
| 🟨 | Node.js 18+ · browsers · React Native | [`cloudflare_relay.js`](clients/javascript/cloudflare_relay.js) | [`node.mjs`](examples/node.mjs) |
| 🐍 | Python 3.8+ (standard library) | [`cloudflare_relay.py`](clients/python/cloudflare_relay.py) | [`python.py`](examples/python.py) |
| 🐘 | PHP 8.0+ (retries, cookies, double hop) | [`CloudflareRelay.php`](clients/php/CloudflareRelay.php) | [`php.php`](examples/php.php) |
| 🎯 | Dart / Flutter (`http`) | [`cloudflare_relay.dart`](clients/dart/cloudflare_relay.dart) | [`dart.dart`](examples/dart.dart) |

Run any example with `WORKER=https://relay.you.workers.dev SECRET=your-secret`.

<details open>
<summary><b>🟨 JavaScript</b></summary>

```js
const { CloudflareRelay } = require('./clients/javascript/cloudflare_relay.js');

const relay = new CloudflareRelay({ worker: 'https://relay.you.workers.dev', secret: '…' });
const res = await relay.get('https://api.ipify.org?format=json');   // a normal fetch Response
console.log(res.status, await res.json());
```
</details>

<details>
<summary><b>🐍 Python</b></summary>

```python
from cloudflare_relay import CloudflareRelay

relay = CloudflareRelay("https://relay.you.workers.dev", "…")
r = relay.get("https://api.ipify.org?format=json")
print(r.status, r.json())
```
</details>

<details>
<summary><b>🐘 PHP</b></summary>

```php
require 'clients/php/CloudflareRelay.php';

$relay = new CloudflareRelay('https://relay.you.workers.dev', '…');
$r = $relay->get('https://api.ipify.org?format=json');   // ['status' => 200, 'body' => '…', 'error' => null, …]
```
</details>

<details>
<summary><b>🎯 Dart / Flutter</b></summary>

```dart
final relay = CloudflareRelay(worker: 'https://relay.you.workers.dev', secret: '…');
final r = await relay.get('https://api.ipify.org?format=json');
print('${r.statusCode} ${r.body}');
```
</details>

## 🎛️ Features & options

<table>
<tr><th>Feature</th><th>What it does</th><th>Example</th></tr>
<tr><td>🔁 <b>Relay</b></td><td>Any method, headers and body, to any public address.</td><td>

```
/relay?target=https%3A%2F%2Fapi.ipify.org
```
</td></tr>
<tr><td>🏷️ <b>Named endpoints</b></td><td>Call <code>/tg/sendMessage</code>; the real base address (with its token) stays in Cloudflare.</td><td>

```
/tg/getMe
/tg/sendMessage?chat_id=1&text=hi
```
</td></tr>
<tr><td>🚪 <b>Rotating exits</b></td><td>If a target refuses this Worker (403, 429, 451, 503 or no answer), the same request goes through your other Workers in turn.</td><td>

```
RELAY_EXITS = https://relay-b.you.workers.dev
→ answer header  X-Relay-Exit: relay-b…
```
</td></tr>
<tr><td>⚡ <b>Cache</b></td><td>Keeps a GET answer at the edge for N seconds (custom domain only).</td><td>

```
/relay?cache=60&target=…
→ X-Relay-Cache: HIT
```
</td></tr>
<tr><td>🔀 <b>Double hop</b></td><td>Worker A → Worker B → target.</td><td>

```
/relay?target=…&next=https://relay-b.you.workers.dev
```
</td></tr>
<tr><td>🤖 <b>Telegram webhook</b></td><td>Passes a bot's updates on to a backend Telegram can't reach.</td><td>

```
/relay?secret=…&forward=https%3A%2F%2Fmy.backend%2Fhook
```
</td></tr>
<tr><td>🔐 <b>Per-secret rules</b></td><td>Allowed hosts and requests a minute, per app.</td><td>

```json
{"app1": {"hosts": ["api.telegram.org"],
          "perMinute": 60}}
```
</td></tr>
</table>

### 🔗 Request parameters

| Parameter | Where | Example | Meaning |
|---|---|---|---|
| `X-Relay-Secret` | header | `app1-7Hq2x9` | one of your secrets (`?secret=` also works) |
| `target` | query | `https%3A%2F%2Fapi.ipify.org` | the address to call, URL-encoded |
| `/<name>/<path>` | path | `/tg/getMe` | a named endpoint instead of `target` |
| `cache` | query | `60` | seconds to keep a GET answer (1–86400) |
| `next` | query | `https://relay-b.you.workers.dev` | a second Worker (double hop) |
| `forward` | query | `https%3A%2F%2Fmy.backend%2Fhook` | Telegram webhook mode |

### 🏷️ Answer headers

| Header | Example | Meaning |
|---|---|---|
| `X-Relay-Exit` | `self` / `relay-b.you.workers.dev` | which Worker reached the target |
| `X-Relay-Cache` | `HIT` / `MISS` | only when `cache` was asked |
| CORS headers | `Access-Control-Allow-Origin: *` | browsers can read the body and all headers |

### ⚙️ Settings — Worker → Settings → Variables and Secrets

| Name | Type | Example | Meaning |
|---|---|---|---|
| `RELAY_SECRETS` | Secret · **required** | `app1-7Hq2x9,app2-Lm4p8Z` | allowed secrets, comma-separated |
| `RELAY_RULES` | Secret · optional | see below | per secret: `hosts`, `perMinute`, `endpoints` |
| `RELAY_EXITS` | Variable · optional | `https://relay-b.you.workers.dev` | other Workers to try, in order |
| `RELAY_RETRY_ON` | Variable · optional | `403,429,451,503` | statuses that send the request to the next exit |

```json
{
  "app1-7Hq2x9": {
    "hosts": ["api.telegram.org", "*.example.com"],
    "perMinute": 60,
    "endpoints": { "tg": "https://api.telegram.org/bot123456:ABC-your-bot-token" }
  },
  "app2-Lm4p8Z": { "hosts": ["example.com"] }
}
```

### 🚦 Status codes from the Worker

| Code | When |
|---|---|
| `401` | no secret, or not in `RELAY_SECRETS` |
| `400` | missing or bad `target`, or a private / local address |
| `403` | the host isn't in this secret's `hosts` |
| `404` | no endpoint with that name for this secret |
| `429` | over this secret's `perMinute` |
| `502` | the target (and every exit) couldn't be reached |
| anything else | the target's own answer, unchanged |

## 🛡️ Security at a glance

```mermaid
flowchart LR
    R([Request]) --> C{Secret · host · limit · public address?}
    C -->|all good| OK([✅ Relayed])
    C -->|no| X([⛔ 401 / 403 / 429 / 400])
```

Secrets live in Cloudflare, never in code; they are compared in constant time; your IP headers and the secret are
never sent on. Details: [SECURITY.md](SECURITY.md).

## 🗂️ Repository layout

```text
📁 src/worker.js        ☁️  the Worker — paste it in the dashboard
📁 clients/             🧰  javascript · python · php · dart
📁 examples/            ▶️  one runnable example per language + curl
📁 docs/
   ├── index.html       🌐  the live test page (GitHub Pages)
   └── SETUP.md         📖  create, update and configure your Worker
📁 .github/workflows/   ✅  CI checks for every file
```

> [!NOTE]
> The target sees a Cloudflare IP. Cloudflare's terms apply to what you relay — don't use it to abuse other services.

## 📄 License

[MIT](LICENSE) — © 2025 Armin KH · made with ☕ by [30200dotIR](https://github.com/30200dotIR).
