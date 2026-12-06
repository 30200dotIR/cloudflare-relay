// Run: cd clients/dart && dart pub get && cd ../.. && WORKER=https://relay.you.workers.dev SECRET=your-secret dart run examples/dart.dart
import 'dart:convert';
import 'dart:io';

import '../clients/dart/cloudflare_relay.dart';

Future<void> main() async {
  final relay = CloudflareRelay(worker: Platform.environment['WORKER']!, secret: Platform.environment['SECRET']!);

  final ip = await relay.get('https://api.ipify.org?format=json');
  print('GET  ${ip.statusCode} ${ip.body}'); // Cloudflare's IP

  final post = await relay.post('https://httpbin.org/post', body: {'hello': 'world'});
  print('POST ${post.statusCode} ${jsonEncode(jsonDecode(post.body)['json'])}');

  relay.close();
}
