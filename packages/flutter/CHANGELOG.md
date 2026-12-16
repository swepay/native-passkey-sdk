# Changelog

Todas as mudanças notáveis deste pacote são documentadas aqui.
Segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e
[Semantic Versioning](https://semver.org/lang/pt-BR/).

## [Unreleased]

## [0.2.0] - 2026-12-16

### Fixed
- `NativePasskeyConfig.defaultApiBaseUrl` apontava para
  `https://api-passkey.swepay.com.br`, sem o base path `/passkey` que a API realmente usa, e
  retornava 404 em toda chamada. O default agora é
  `https://api-passkey.swepay.com.br/passkey`. Um `apiBaseUrl` customizado continua sendo usado
  exatamente como informado.

### Security
- **BREAKING (SPEC-passkey-0004 Fase 1, SWP-73, ADR-0017):** `RegisterPasskeyOptions` ganha
  `ticket` (opcional). Projetos em `RegistrationMode.TicketRequired` (padrão para projetos
  novos no backend Passkey) passam a exigir um ticket de registro de uso único em
  `register/begin` — sem ele, chamadores que não provam controle do `externalUserId` não
  conseguem mais registrar uma passkey em nome de outra pessoa (o achado que motivou esta
  correção). Projetos mantidos em `RegistrationMode.Open` não são afetados: omitir `ticket`
  preserva 100% o comportamento anterior. Dois novos `PasskeyErrorCode`:
  `registrationTicketRequired` e `invalidRegistrationTicket`. `PasskeyApiClient.
  beginRegistration` ganha o parâmetro nomeado opcional `ticket`, enviado como `ticketId`.
- **Deprecated (SEC-SDK-PK-01):** `PasskeyApiClient.listCredentials`/`revokeCredential` e
  `NativePasskey.listCredentials`/`revokeCredential` — enviam a chave de gestão do projeto a
  partir do app; ADR-0017 D2 proíbe isso para SDK de cliente. Continuam funcionando (avisam uma
  vez em runtime via `debugPrint`); sem data de remoção decidida.

### Added
- `NativePasskey.registerWithRecoveryAssertion` (SPEC-passkey-0002) — registra uma passkey
  nova a partir de uma asserção `purpose=Recovery` do Native Biometrics (string opaca, nunca
  decodificada nem persistida por este pacote), para o caso de o usuário ter perdido o único
  dispositivo. `PasskeyApiClient.beginBiometricRecoveryRegistration` e
  `PasskeyApiClient.finishRegistration(recoveryGrantId: ...)`. Sete novos valores em
  `PasskeyErrorCode` (`biometricRecoveryDisabled`, `invalidBiometricAssertion`,
  `expiredBiometricAssertion`, `replayedBiometricAssertion`, `biometricPurposeMismatch`,
  `unknownBiometricUser`, `invalidRecoveryGrant`). **Limitação:** só o caminho nativo hoje —
  sem fallback WebView de recuperação (ver README).

## [0.1.2] - 2026-06-09

### Fixed
- **Login/registro reportavam falha mesmo em sucesso.** `AuthenticateResult` e
  `RegisterResult` derivavam `success` de um campo `success` que o backend não
  envia (a resposta 2xx traz `assertionJwt`/`credentialId`). Agora o sucesso é
  derivado da presença do campo-chave — corrige o caso do app ficar na tela de
  login sem erro mesmo com a cerimônia bem-sucedida.

## [0.1.1] - 2026-06-09

### Added
- Códigos de erro `invalid_request` e `invalid_client_data_json` no enum
  `PasskeyErrorCode` (alinhamento com o backend Passly).

### Fixed
- Parsing de erro robusto em `PasskeyApiClient`: lê o código de `error`,
  com fallback para `details` e RFC 7807 ProblemDetails (`code` / `type`),
  evitando `unknown_error` quando o corpo de erro varia de formato.

## [0.1.0] - 2026-06-08

### Added

- Primeiro release do `native_passkey_flutter`.
- API Dart unificada `NativePasskey` com `register`, `authenticate`, `isAvailable`,
  `listCredentials` e `revokeCredential`, espelhando o contrato do `@swepay/native-passly-sdk`.
- Estratégia **híbrida**: cerimônia WebAuthn nativa via Android Credential Manager
  (API 34+) e iOS ASAuthorization (iOS 16+), com fallback automático para WebView
  (`PasskeyWebView`) quando o autenticador de plataforma não está disponível.
- Modelos tipados (`RegisterResult`, `AuthenticateResult`, `PasskeyCredential`,
  `PasskeySupport`, `PasskeyError`) e `PasskeyErrorCode`.
- App de exemplo em `example/`.
- Publicação automatizada no pub.dev via OIDC (GitHub Actions).
