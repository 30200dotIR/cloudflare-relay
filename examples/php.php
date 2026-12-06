<?php
// Run: WORKER=https://relay.you.workers.dev SECRET=your-secret php examples/php.php
require __DIR__ . '/../clients/php/CloudflareRelay.php';

$relay = new CloudflareRelay(getenv('WORKER'), getenv('SECRET'));

$r = $relay->get('https://api.ipify.org?format=json');
echo "GET  {$r['status']} {$r['body']}\n";              // Cloudflare's IP

$r = $relay->post('https://httpbin.org/post', json_encode(['hello' => 'world']), ['Content-Type' => 'application/json']);
echo "POST {$r['status']} " . json_encode(json_decode($r['body'], true)['json'] ?? null) . "\n";
