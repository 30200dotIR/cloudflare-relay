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
| `502 Fetch error` | The target couldn't be reached from Cloudflare (wrong address, or it blocks Cloudflare). |
