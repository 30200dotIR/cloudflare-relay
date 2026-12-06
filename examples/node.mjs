// Run: WORKER=https://relay.you.workers.dev SECRET=your-secret node examples/node.mjs   (Node 18+)
import { createRequire } from 'node:module';
const { CloudflareRelay } = createRequire(import.meta.url)('../clients/javascript/cloudflare_relay.js');

const relay = new CloudflareRelay({ worker: process.env.WORKER, secret: process.env.SECRET });

const ip = await relay.get('https://api.ipify.org?format=json');
console.log('GET ', ip.status, await ip.json());          // Cloudflare's IP

const post = await relay.post('https://httpbin.org/post', { hello: 'world' });
console.log('POST', post.status, (await post.json()).json);
