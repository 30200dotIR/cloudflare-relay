/**
 * Cloudflare Relay — JavaScript client (Node 18+, browsers, React Native). No dependencies.
 *
 *   const relay = new CloudflareRelay({ worker: 'https://relay.<you>.workers.dev', secret: '…' });
 *   const res = await relay.fetch('https://api.ipify.org?format=json');   // a normal fetch Response
 */
class CloudflareRelay {
  constructor({ worker, secret, next = '' } = {}) {
    this.worker = String(worker || '').replace(/\/$/, '');
    this.secret = secret;
    this.next = next;
  }

  /** Same as fetch(url, options), sent through the Worker. Returns the target's Response. */
  fetch(url, options = {}) {
    const q = new URLSearchParams({ target: url });
    if (this.next) q.set('next', this.next);
    const headers = new Headers(options.headers || {});
    headers.set('X-Relay-Secret', this.secret);
    return globalThis.fetch(`${this.worker}/relay?${q}`, { ...options, headers });
  }

  get(url, headers)        { return this.fetch(url, { method: 'GET', headers }); }
  delete(url, headers)     { return this.fetch(url, { method: 'DELETE', headers }); }
  post(url, body, headers) { return this.#send('POST', url, body, headers); }
  put(url, body, headers)  { return this.#send('PUT', url, body, headers); }
  patch(url, body, headers){ return this.#send('PATCH', url, body, headers); }

  #send(method, url, body, headers = {}) {
    const isJson = body !== null && typeof body === 'object' && !(body instanceof FormData) && !(body instanceof Blob);
    return this.fetch(url, {
      method,
      headers: isJson ? { 'Content-Type': 'application/json', ...headers } : headers,
      body: isJson ? JSON.stringify(body) : body,
    });
  }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { CloudflareRelay };
if (typeof globalThis !== 'undefined') globalThis.CloudflareRelay = CloudflareRelay;
