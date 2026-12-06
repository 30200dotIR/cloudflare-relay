# Security

- **Secrets** are read from the `RELAY_SECRETS` Worker secret (comma-separated) and compared in constant time. Nothing
  secret is in this repository. Without `RELAY_SECRETS` the Worker refuses every request.
- **Send the secret in the `X-Relay-Secret` header.** `?secret=` still works for older clients, but addresses end up in
  logs and browser history.
- **What is forwarded:** the method, the body and the caller's headers, except Cloudflare's own (`cf-*`), the
  `x-forwarded-*` / `x-real-ip` / `forwarded` headers and the secret.
- **Targets:** only `http(s)://`, never private or local addresses; the second hop (`next`) only public `https://`.
- **Per-secret limits** (`RELAY_RULES`): allowed hosts and requests a minute, so a leaked secret can do less.
- **Anyone with a secret** can send requests from your Worker. Give each app its own secret, so one can be removed
  without touching the others.

Found a problem? Open an issue without secrets, or contact the owner privately.
