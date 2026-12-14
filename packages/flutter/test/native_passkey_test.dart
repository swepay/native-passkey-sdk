import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:native_passkey_flutter/native_passkey_flutter.dart';
import 'package:native_passkey_flutter/src/api/passkey_api_client.dart';

/// Plataforma fake controlável para os testes do orquestrador híbrido.
class _FakePlatform extends NativePasskeyPlatform {
  _FakePlatform({
    required this.available,
    this.createResponse,
    this.getResponse,
  });

  final bool available;
  final Map<String, dynamic>? createResponse;
  final Map<String, dynamic>? getResponse;

  int createCalls = 0;
  int getCalls = 0;

  @override
  Future<bool> isPlatformAuthenticatorAvailable() async => available;

  @override
  Future<Map<String, dynamic>> createCredential(
    Map<String, dynamic> options,
  ) async {
    createCalls++;
    return createResponse!;
  }

  @override
  Future<Map<String, dynamic>> getCredential(
    Map<String, dynamic> options,
  ) async {
    getCalls++;
    return getResponse!;
  }
}

PasskeyApiClient _apiWith(Map<String, http.Response> routes) {
  final mock = MockClient((req) async {
    for (final entry in routes.entries) {
      if (req.url.path.endsWith(entry.key)) return entry.value;
    }
    return http.Response('{}', 404);
  });
  return PasskeyApiClient(
    projectBaseUrl: 'https://api-passkey.swepay.com.br/v1/projects/proj_x',
    httpClient: mock,
  );
}

http.Response _json(Object body) => http.Response(
      jsonEncode(body),
      200,
      headers: {'content-type': 'application/json'},
    );

void main() {
  group('NativePasskey híbrido', () {
    test('register usa o caminho nativo quando disponível', () async {
      final platform = _FakePlatform(
        available: true,
        createResponse: {
          'clientDataJsonBase64Url': 'CCCC',
          'attestationObjectBase64Url': 'DDDD',
          'transports': ['internal'],
        },
      );
      final api = _apiWith({
        '/passkey/register/begin': _json({
          'challengeId': 'ch_1',
          'challengeBase64Url': 'AAAA',
          'rpId': 'swepay.com.br',
          'rpName': 'Swepay',
          'userIdBase64Url': 'BBBB',
          'userDisplayName': 'Ada',
          'pubKeyCredParams': [-7],
          'excludeCredentials': [],
        }),
        '/passkey/register/finish': _json({
          'success': true,
          'credentialId': 'cred_1',
        }),
      });

      final passkey = NativePasskey(
        const NativePasskeyConfig(projectId: 'proj_x'),
        apiClient: api,
        platform: platform,
      );

      final result = await passkey.register(
        const RegisterPasskeyOptions(
          externalUserId: 'user_1',
          userDisplayName: 'Ada',
          deviceName: 'iPhone',
        ),
      );

      expect(result.success, isTrue);
      expect(result.credentialId, 'cred_1');
      expect(platform.createCalls, 1);
    });

    test(
      'register repassa options.ticket como ticketId em register/begin (SPEC-passkey-0004)',
      () async {
        final platform = _FakePlatform(
          available: true,
          createResponse: {
            'clientDataJsonBase64Url': 'CCCC',
            'attestationObjectBase64Url': 'DDDD',
            'transports': ['internal'],
          },
        );
        http.Request? captured;
        final mock = MockClient((req) async {
          if (req.url.path.endsWith('/passkey/register/begin')) {
            captured = req;
            return _json({
              'challengeId': 'ch_1',
              'challengeBase64Url': 'AAAA',
              'rpId': 'swepay.com.br',
              'rpName': 'Swepay',
              'userIdBase64Url': 'BBBB',
              'userDisplayName': 'Ada',
              'pubKeyCredParams': [-7],
              'excludeCredentials': [],
            });
          }
          return _json({'success': true, 'credentialId': 'cred_1'});
        });
        final api = PasskeyApiClient(
          projectBaseUrl:
              'https://api-passkey.swepay.com.br/v1/projects/proj_x',
          httpClient: mock,
        );

        final passkey = NativePasskey(
          const NativePasskeyConfig(projectId: 'proj_x'),
          apiClient: api,
          platform: platform,
        );

        await passkey.register(
          const RegisterPasskeyOptions(
            externalUserId: 'user_1',
            userDisplayName: 'Ada',
            deviceName: 'iPhone',
            ticket: 'ticket_abc',
          ),
        );

        final body = jsonDecode(captured!.body) as Map<String, dynamic>;
        expect(body['ticketId'], 'ticket_abc');
      },
    );

    test('register sem nativo e sem fallback → unsupported', () async {
      final platform = _FakePlatform(available: false);
      final passkey = NativePasskey(
        const NativePasskeyConfig(projectId: 'proj_x'),
        apiClient: _apiWith({}),
        platform: platform,
      );

      final result = await passkey.register(
        const RegisterPasskeyOptions(
          externalUserId: 'user_1',
          userDisplayName: 'Ada',
          deviceName: 'iPhone',
        ),
      );

      expect(result.success, isFalse);
      expect(result.error?.code, PasskeyErrorCode.unsupported);
    });

    test('authenticate usa o caminho nativo e retorna o JWT', () async {
      final platform = _FakePlatform(
        available: true,
        getResponse: {
          'credentialIdBase64Url': 'cred',
          'clientDataJsonBase64Url': 'CCCC',
          'authenticatorDataBase64Url': 'EEEE',
          'signatureBase64Url': 'FFFF',
          'userHandleBase64Url': 'BBBB',
        },
      );
      final api = _apiWith({
        '/passkey/authenticate/begin': _json({
          'challengeId': 'ch_2',
          'challengeBase64Url': 'AAAA',
          'rpId': 'swepay.com.br',
          'allowCredentials': [],
        }),
        '/passkey/authenticate/finish': _json({
          'success': true,
          'assertionJwt': 'jwt.value',
          'externalUserId': 'user_1',
        }),
      });

      final passkey = NativePasskey(
        const NativePasskeyConfig(projectId: 'proj_x'),
        apiClient: api,
        platform: platform,
      );

      final result = await passkey.authenticate();

      expect(result.success, isTrue);
      expect(result.assertionJwt, 'jwt.value');
      expect(platform.getCalls, 1);
    });

    test('isAvailable reflete o autenticador de plataforma', () async {
      final passkey = NativePasskey(
        const NativePasskeyConfig(projectId: 'proj_x'),
        apiClient: _apiWith({}),
        platform: _FakePlatform(available: true),
      );
      final support = await passkey.isAvailable();
      expect(support.platformAuthenticatorAvailable, isTrue);
    });

    test(
      'registerWithRecoveryAssertion resolve o externalUserId do backend e repassa o grant',
      () async {
        final platform = _FakePlatform(
          available: true,
          createResponse: {
            'clientDataJsonBase64Url': 'CCCC',
            'attestationObjectBase64Url': 'DDDD',
            'transports': ['internal'],
          },
        );
        // 'user_1' em base64url (userIdBase64Url do handler de recuperação).
        final api = _apiWith({
          '/passkey/recovery/biometric/registration-options': _json({
            'recoveryGrantId': 'grant_1',
            'expiresInSeconds': 300,
            'challengeId': 'ch_1',
            'challengeBase64Url': 'AAAA',
            'rpId': 'swepay.com.br',
            'rpName': 'Swepay',
            'userIdBase64Url': 'dXNlcl8x', // base64url('user_1')
            'userDisplayName': 'user_1',
            'pubKeyCredParams': [-7],
            'excludeCredentials': [],
          }),
          '/passkey/register/finish': _json({
            'success': true,
            'credentialId': 'cred_recovered',
          }),
        });

        final passkey = NativePasskey(
          const NativePasskeyConfig(projectId: 'proj_x'),
          apiClient: api,
          platform: platform,
        );

        final result = await passkey.registerWithRecoveryAssertion(
          const RegisterWithRecoveryAssertionOptions(
            assertion: 'jws.compact.assertion',
            deviceName: 'iPhone recuperado',
          ),
        );

        expect(result.success, isTrue);
        expect(result.credentialId, 'cred_recovered');
        expect(platform.createCalls, 1);
      },
    );

    test(
      'registerWithRecoveryAssertion sem autenticador nativo → unsupported',
      () async {
        final platform = _FakePlatform(available: false);
        final passkey = NativePasskey(
          const NativePasskeyConfig(projectId: 'proj_x'),
          apiClient: _apiWith({}),
          platform: platform,
        );

        final result = await passkey.registerWithRecoveryAssertion(
          const RegisterWithRecoveryAssertionOptions(
            assertion: 'jws.compact.assertion',
            deviceName: 'iPhone',
          ),
        );

        expect(result.success, isFalse);
        expect(result.error?.code, PasskeyErrorCode.unsupported);
        expect(platform.createCalls, 0);
      },
    );

    test(
      'registerWithRecoveryAssertion propaga PasskeyError tipado quando a asserção é rejeitada',
      () async {
        final api = _apiWith({}); // 404 default → sem "type"/"error" mapeável
        final passkey = NativePasskey(
          const NativePasskeyConfig(projectId: 'proj_x'),
          apiClient: api,
          platform: _FakePlatform(available: true),
        );

        final result = await passkey.registerWithRecoveryAssertion(
          const RegisterWithRecoveryAssertionOptions(
            assertion: 'jws.compact.assertion',
            deviceName: 'iPhone',
          ),
        );

        expect(result.success, isFalse);
        expect(result.error, isNotNull);
      },
    );
  });
}
