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
sequenceDiagram
    autonumber
    participant App as 📱 Your app
    participant W as ☁️ Your Worker
    participant T as 🌍 Target

    App->>W: GET /relay?target=<url><br/>X-Relay-Secret: ••••
    Note over W: check secret · allowed hosts ·<br/>rate limit · no private address
    W->>T: same method, headers, body<br/>(your IP headers removed)
    T-->>W: status · headers · body
    W-->>App: unchanged, plus open CORS
```

<details>
<summary><b>🔁 Double hop</b> — Worker A → Worker B → target</summary>

```mermaid
flowchart LR
    App([📱 App]) -->|"?target=…&next=B"| A[☁️ Worker A]
    A -->|"?target=…"| B[☁️ Worker B]
    B --> T([🌍 Target])
    style A fill:#fff7ed,stroke:#f38020
    style B fill:#fff7ed,stroke:#f38020
```
</details>

<details>
<summary><b>🤖 Telegram webhook</b> — updates passed on to your backend</summary>

```mermaid
flowchart LR
    TG([🤖 Telegram]) -->|"POST /relay?secret=…&forward=backend"| W[☁️ Worker]
    W -->|POST JSON| B([🖥️ Your backend])
    B -->|answer| W -->|answer| TG
    style W fill:#fff7ed,stroke:#f38020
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

## ⚙️ Optional settings

| Setting | Type | What it does |
|---|---|---|
| `RELAY_SECRETS` | Secret · **required** | allowed secrets, comma-separated |
| `RELAY_RULES` | Secret · optional | per secret: allowed `hosts` and `perMinute` limit |
| Custom domain | Domains & Routes | `relay.yourdomain.com` for networks that block `workers.dev`; enables a WAF rate-limit rule |

```json
{
  "app1-7Hq2x9": { "hosts": ["api.telegram.org"], "perMinute": 60 },
  "app2-Lm4p8Z": { "hosts": ["*.example.com", "example.com"] }
}
```

## 🛡️ Security at a glance

```mermaid
flowchart LR
    R([Request]) --> S{Secret valid?}
    S -- no --> E401[401]
    S -- yes --> P{Private address?}
    P -- yes --> E400[400]
    P -- no --> H{Host allowed?}
    H -- no --> E403[403]
    H -- yes --> L{Under the limit?}
    L -- no --> E429[429]
    L -- yes --> OK([Relayed ✓])
    style E401 fill:#fee2e2,stroke:#ef4444,color:#991b1b
    style E400 fill:#fee2e2,stroke:#ef4444,color:#991b1b
    style E403 fill:#fee2e2,stroke:#ef4444,color:#991b1b
    style E429 fill:#fef3c7,stroke:#f59e0b,color:#92400e
    style OK fill:#dcfce7,stroke:#22c55e,color:#14532d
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
