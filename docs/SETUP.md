# Create your Worker

You create the Worker once in the Cloudflare dashboard; after that your apps talk to it with plain HTTP (GET, POST, …).
The code is [`src/worker.js`](../src/worker.js).

## Steps

1. Sign in at https://dash.cloudflare.com (a free account is enough).
2. Open **Workers & Pages** → **Create** → **Create Worker**.
3. Name it, for example `relay`, and click **Deploy**. Cloudflare creates a "Hello World" Worker at
   `https://relay.<your-subdomain>.workers.dev`.
4. Click **Edit code**. Delete everything in `worker.js`, paste the whole of
   [`src/worker.js`](https://raw.githubusercontent.com/30200dotIR/cloudflare-relay/main/src/worker.js), and click
   **Deploy**.
5. Go back to the Worker → **Settings** → **Variables and Secrets** → **Add**:
   - Type: **Secret**
   - Name: `RELAY_SECRETS`
   - Value: one or more secrets of your choice, comma-separated, for example `app1-7Hq2x9,app2-Lm4p8Z`
   - Click **Deploy**.
6. Test it: open the [test page](https://30200dotir.github.io/cloudflare-relay/), enter
   `https://relay.<your-subdomain>.workers.dev` and one of your secrets, and click **Send**. Or with curl:

   ```bash
   curl -H "X-Relay-Secret: app1-7Hq2x9" \
     "https://relay.<your-subdomain>.workers.dev/relay?target=https%3A%2F%2Fapi.ipify.org%3Fformat%3Djson"
   ```

   You should see Cloudflare's IP, not yours.

## Optional settings

All in the dashboard: Worker → **Settings** → **Variables and Secrets** → **Add**.

### Limits per secret (`RELAY_RULES`)

Add a **Secret** named `RELAY_RULES` with JSON, one entry per secret:

```json
{
  "appA-7Hq2x9": { "hosts": ["api.telegram.org"], "perMinute": 60 },
  "appB-Lm4p8Z": { "hosts": ["*.example.com", "example.com"] }
}
```

- `hosts`: the only targets this secret may reach; `*.example.com` matches its subdomains. Others get `403`.
- `perMinute`: most requests a minute for this secret; more get `429` with `Retry-After: 60`. It is counted per
  Cloudflare location (in the Worker's memory), so it guards against a runaway app; for a hard limit see
  *Custom domain* below.
- A secret that isn't listed has no limits. Refused requests don't count toward the limit.

### Named endpoints (`RELAY_RULES` → `endpoints`)

Give a base address a short name, so apps call `/<name>/<path>` and never hold the real address or its token:

```json
{ "app1-7Hq2x9": { "endpoints": { "tg": "https://api.telegram.org/bot123456:ABC-your-bot-token" } } }
```

```bash
curl -H "X-Relay-Secret: app1-7Hq2x9" "https://relay.you.workers.dev/tg/getMe"
curl -H "X-Relay-Secret: app1-7Hq2x9" "https://relay.you.workers.dev/tg/sendMessage?chat_id=123&text=hi"
```

The rest of the path and the query are added to the base address (`secret`, `cache` and `next` are removed first).

### Rotating exits (`RELAY_EXITS`)

Deploy the same Worker under two or three names (or Cloudflare accounts), each with the same `RELAY_SECRETS`. On the
first one, add a **Variable** `RELAY_EXITS` = `https://relay-b.you.workers.dev,https://relay-c.you.workers.dev`.

When a target refuses the first Worker — no answer, or a status in `RELAY_RETRY_ON` (default `403,429,451,503`) — the
same request (method, headers, body) is tried through each exit in turn. The answer's `X-Relay-Exit` header says which
one got through. Exits never pass a request on again, so there are no loops.

### Cache (`cache=<seconds>`)

Add `&cache=60` to a GET: a 2xx answer is kept at Cloudflare's edge for 60 seconds (1–86400), separately per secret.
The answer says `X-Relay-Cache: MISS` the first time and `HIT` after. Cloudflare only caches on a **custom domain**
(below); on `*.workers.dev` every request is a `MISS`.

### Telegram webhooks (`forward`)

To receive a bot's updates on a backend Telegram can't reach directly, point the webhook at the Worker:

```
https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://relay.you.workers.dev/relay?secret=<secret>%26forward=<your backend, URL-encoded>
```

Each update is POSTed on to your backend as JSON, and the backend's answer goes back to Telegram. `forward` follows
the same rules as `target` (allowed hosts, no private addresses).

### Custom domain

`*.workers.dev` addresses are blocked on some networks. If your domain is on Cloudflare:

1. Worker → **Settings** → **Domains & Routes** → **Add** → **Custom domain** → e.g. `relay.yourdomain.com` → **Add**.
2. Use `https://relay.yourdomain.com/relay?target=…` everywhere instead of the `workers.dev` address.
3. Optional hard rate limit: your domain → **Security** → **WAF** → **Rate limiting rules** → **Create rule**. Match
   *Hostname equals `relay.yourdomain.com`*, set the requests per period, and choose **Block**. The free plan allows one
   rule.

### Always on

- Private and local targets are refused: `10.*`, `172.16–31.*`, `192.168.*`, `127.*`, `169.254.*`, `100.64–127.*`,
  `localhost`, `*.local`, `*.internal`, and private IPv6.
- The caller's identifying headers (`cf-*`, `x-forwarded-*`, `x-real-ip`, `forwarded`) and the secret are never sent
  on.

## Update a Worker you already have

Do it in this order, so your apps never see an error:

1. **Set the secrets first.** Open https://dash.cloudflare.com → **Workers & Pages** → your Worker → **Settings** →
   **Variables and Secrets** → **Add**:
   - Type: **Secret**
   - Name: `RELAY_SECRETS`
   - Value: the secrets your apps already use, comma-separated (older Workers had them written in the code, e.g.
     `appA123,appB456`), so they keep working
   - Click **Deploy**.
2. **Then replace the code.** Click **Edit code**, delete everything, paste the whole of
   [`src/worker.js`](https://raw.githubusercontent.com/30200dotIR/cloudflare-relay/main/src/worker.js), and click
   **Deploy**.
3. **Check it** on the [test page](https://30200dotir.github.io/cloudflare-relay/) with your Worker address and one of
   the secrets.
4. **Later:** once your apps send the new secret, replace the old ones in `RELAY_SECRETS` with long random ones (old
   secrets that were ever written in code should be retired).

If step 2 happens before step 1, every request gets `500 RELAY_SECRETS is not set` until you add the secret.

## Troubleshooting

| Answer | Why |
|---|---|
| `401 Unauthorized` | The secret is missing or not in `RELAY_SECRETS`. Older Workers read only `?secret=`; the test page sends both. |
| `500 RELAY_SECRETS is not set` | Step 5 hasn't been done. |
| `400 Missing target` | Add `?target=<url>`, URL-encoded. |
| `400 target: private and local addresses are not allowed` | The target is a private or local address. |
| `403 target: <host> is not allowed for this secret` | `RELAY_RULES` limits this secret to other hosts. |
| `429 Too many requests` | Over this secret's `perMinute`; wait a minute. |
| `500 RELAY_RULES is not valid JSON` | Fix the JSON in `RELAY_RULES`. |
| `502 Fetch error` | The target couldn't be reached from Cloudflare (wrong address, or it blocks Cloudflare). |
