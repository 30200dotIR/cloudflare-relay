# Changelog

## 1.2.0 — 2026-12-07
- Optional `RELAY_RULES`: allowed hosts and requests a minute per secret (`403` / `429`).
- Telegram webhook mode: `?forward=<backend>`.
- Private and local targets are refused.
- Docs: optional settings, custom domain, hard rate limit with a WAF rule.

## 1.1.0 — 2026-12-07
- New clients: Python (standard library) and Dart/Flutter.
- Runnable examples for curl, Node.js, Python, PHP and Dart (`examples/`).
- Setup guide: how to update an existing Worker without downtime (secret first, then code).

## 1.0.0 — 2026-12-07
- First public version of the Worker, with the secrets moved out of the code into `RELAY_SECRETS`.
- The secret can be sent in the `X-Relay-Secret` header; it is compared in constant time.
- The caller's identifying headers and the secret are no longer forwarded.
- Targets must be `http(s)://`, the second hop `https://`.
- Clients: JavaScript (new) and PHP (`CloudflareRelay`, formerly `CloudflareBridgeCurl`; now uses the header, adds
  `put`/`patch`/`delete`).
- Live test page on GitHub Pages; step-by-step dashboard setup; CI syntax checks.
