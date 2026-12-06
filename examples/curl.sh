#!/usr/bin/env bash
# Run: WORKER=https://relay.you.workers.dev SECRET=your-secret bash examples/curl.sh
set -euo pipefail
: "${WORKER:?set WORKER}" "${SECRET:?set SECRET}"
enc() { python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1],safe=""))' "$1"; }

echo "GET (the target sees Cloudflare's IP):"
curl -sS -H "X-Relay-Secret: $SECRET" "$WORKER/relay?target=$(enc 'https://api.ipify.org?format=json')"; echo

echo "POST with a JSON body:"
curl -sS -X POST -H "X-Relay-Secret: $SECRET" -H "Content-Type: application/json" -d '{"hello":"world"}' \
  "$WORKER/relay?target=$(enc 'https://httpbin.org/post')"; echo
