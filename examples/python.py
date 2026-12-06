# Run: WORKER=https://relay.you.workers.dev SECRET=your-secret python3 examples/python.py
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "clients", "python"))
from cloudflare_relay import CloudflareRelay

relay = CloudflareRelay(os.environ["WORKER"], os.environ["SECRET"])

r = relay.get("https://api.ipify.org?format=json")
print("GET ", r.status, r.json())                      # Cloudflare's IP

r = relay.post("https://httpbin.org/post", body={"hello": "world"})
print("POST", r.status, r.json()["json"])
