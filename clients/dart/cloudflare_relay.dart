/// Cloudflare Relay — Dart / Flutter client. Needs `http: ^1.2.0` (see pubspec.yaml).
///
///   final relay = CloudflareRelay(worker: 'https://relay.you.workers.dev', secret: 'your-secret');
///   final r = await relay.get('https://api.ipify.org?format=json');
///   print('${r.statusCode} ${r.body}');
library;

import 'dart:convert';

import 'package:http/http.dart' as http;

class CloudflareRelay {
  CloudflareRelay({required String worker, required this.secret, this.nextHop = '', http.Client? client})
      : worker = worker.replaceAll(RegExp(r'/$'), ''),
        _client = client ?? http.Client();

  final String worker;
  final String secret;
  final String nextHop;
  final http.Client _client;

  /// Sends [method] to [url] through the Worker and returns the target's answer as is.
  Future<http.Response> request(String method, String url, {Object? body, Map<String, String> headers = const {}}) async {
    final uri = Uri.parse('$worker/relay').replace(queryParameters: {
      'target': url,
      if (nextHop.isNotEmpty) 'next': nextHop,
    });
    final req = http.Request(method.toUpperCase(), uri)
      ..headers.addAll(headers)
      ..headers['X-Relay-Secret'] = secret; // in a header, never in the address
    if (body is Map || body is List) {
      req.headers.putIfAbsent('Content-Type', () => 'application/json');
      req.body = jsonEncode(body);
    } else if (body is String) {
      req.body = body;
    }
    return http.Response.fromStream(await _client.send(req));
  }

  Future<http.Response> get(String url, {Map<String, String> headers = const {}}) => request('GET', url, headers: headers);
  Future<http.Response> post(String url, {Object? body, Map<String, String> headers = const {}}) =>
      request('POST', url, body: body, headers: headers);
  Future<http.Response> put(String url, {Object? body, Map<String, String> headers = const {}}) =>
      request('PUT', url, body: body, headers: headers);
  Future<http.Response> patch(String url, {Object? body, Map<String, String> headers = const {}}) =>
      request('PATCH', url, body: body, headers: headers);
  Future<http.Response> delete(String url, {Map<String, String> headers = const {}}) =>
      request('DELETE', url, headers: headers);

  void close() => _client.close();
}
