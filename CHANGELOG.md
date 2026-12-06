# Changelog

## 1.0.0 — 2026-12-07
- First public version of the Worker, with the secrets moved out of the code into `RELAY_SECRETS`.
- The secret can be sent in the `X-Relay-Secret` header; it is compared in constant time.
- The caller's identifying headers and the secret are no longer forwarded.
- Targets must be `http(s)://`, the second hop `https://`.
- Clients: JavaScript (new) and PHP (`CloudflareRelay`, formerly `CloudflareBridgeCurl`; now uses the header, adds
  `put`/`patch`/`delete`).
- Live test page on GitHub Pages; `wrangler.toml` for one-command deploys; CI syntax checks.
