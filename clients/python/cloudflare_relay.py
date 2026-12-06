"""
Cloudflare Relay — Python client (standard library only, Python 3.8+).

    from cloudflare_relay import CloudflareRelay
    relay = CloudflareRelay("https://relay.you.workers.dev", "your-secret")
    r = relay.get("https://api.ipify.org?format=json")
    print(r.status, r.json())
"""

import json
from urllib import error, parse, request


class CloudflareRelayResponse:
    def __init__(self, status: int, headers: dict, body: bytes):
        self.status = status
        self.ok = 200 <= status < 300
        self.headers = headers
        self.body = body

    def text(self) -> str:
        return self.body.decode("utf-8", errors="replace")

    def json(self):
        return json.loads(self.body)

    def __repr__(self):
        return f"<CloudflareRelayResponse status={self.status}>"


class CloudflareRelay:
    def __init__(self, worker: str, secret: str, next_hop: str = "", timeout: int = 30):
        self.worker = worker.rstrip("/")
        self.secret = secret
        self.next_hop = next_hop
        self.timeout = timeout

    def request(self, method: str, url: str, body=None, headers=None) -> CloudflareRelayResponse:
        query = {"target": url}
        if self.next_hop:
            query["next"] = self.next_hop
        headers = dict(headers or {})
        headers["X-Relay-Secret"] = self.secret  # in a header, never in the address
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
            headers.setdefault("Content-Type", "application/json")
        elif isinstance(body, str):
            body = body.encode()
        req = request.Request(f"{self.worker}/relay?{parse.urlencode(query)}", data=body, headers=headers,
                              method=method.upper())
        try:
            with request.urlopen(req, timeout=self.timeout) as resp:
                return CloudflareRelayResponse(resp.status, dict(resp.headers), resp.read())
        except error.HTTPError as e:  # 4xx / 5xx are answers too
            return CloudflareRelayResponse(e.code, dict(e.headers), e.read())

    def get(self, url, headers=None):
        return self.request("GET", url, headers=headers)

    def post(self, url, body=None, headers=None):
        return self.request("POST", url, body, headers)

    def put(self, url, body=None, headers=None):
        return self.request("PUT", url, body, headers)

    def patch(self, url, body=None, headers=None):
        return self.request("PATCH", url, body, headers)

    def delete(self, url, headers=None):
        return self.request("DELETE", url, headers=headers)
