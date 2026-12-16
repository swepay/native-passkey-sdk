# @swepay/native-passly-angular

## 2.0.0

### Major Changes

- b71922b: **BREAKING (SPEC-passkey-0004 Fase 1, SWP-73, ADR-0017):** registration now requires a
  single-use registration ticket for every project in `RegistrationMode.TicketRequired` (the
  default for new Passly projects). Third parties were able to register a passkey for any
  `externalUserId` without proving control of that user — this closes that gap.

  - `RegisterPasskeyOptions` gains an optional `ticket?: string`, sent as `ticketId` in
    `POST .../passkey/register/begin`. Get it from **your own backend** by calling
    `POST /v1/projects/{projectId}/passkey/registration-tickets` with your project's management
    API key (`X-NativePasskey-ApiKey`) — never from the browser. This SDK does not, and will
    never, expose a method to issue a ticket (that would put the management key back in client
    code, which ADR-0017 D2 forbids).
  - Two new `PasskeyErrorCode` values: `registration_ticket_required` (project requires a ticket
    and none was sent) and `invalid_registration_ticket` (missing, expired, already used, or
    belongs to a different user/project — never differentiated in the response, by design).
  - Projects kept in `RegistrationMode.Open` (legacy, with a mandatory end date) are unaffected —
    omitting `ticket` keeps today's behavior exactly.
  - `listCredentials`/`revokeCredential` (core, and the React/Angular wrappers around them) are
    now `@deprecated`: they send the project management API key from the caller, which is a
    problem when that caller is browser code (SEC-SDK-PK-01, `docs/security/assessment-2026-09.md`,
    ADR-0017 D2). They keep working, and the core client now warns once per method in the console
    when called. No removal date has been decided — see the PR for SWP-73.

  See the README migration guide ("1.x → 2.0") for the server-to-server call your backend needs
  to add before upgrading.

  - Fixed the default `apiBaseUrl` (`https://api-passkey.swepay.com.br`), inherited from
    `@swepay/native-passly-sdk`, which was missing the `/passkey` base path the API actually
    serves under and returned 404 for every request. The default is now
    `https://api-passkey.swepay.com.br/passkey`. A custom `apiBaseUrl` is used exactly as given,
    unaffected by this fix.

### Patch Changes

- 618cc24: `NativePasskeyModule.forRoot(config)` agora configura o `NativePasskeyService`. Antes o módulo registrava
  `NATIVE_PASSKEY_CONFIG`, mas o serviço nunca o lia, e toda chamada falhava com `TypeError` até alguém
  chamar `configure()`. `NATIVE_PASSKEY_CONFIG` passa a ser um `InjectionToken<NativePasskeyConfig>`, e usar
  o serviço sem configuração lança um erro que explica como configurá-lo.
- Updated dependencies [b71922b]
  - @swepay/native-passly-sdk@2.0.0

## 1.1.0

### Minor Changes

- e565dc1: Add `registerWithRecoveryAssertion` — registers a new passkey when the user lost their only
  device, by trading a `purpose=Recovery` Native Biometrics assertion (an opaque, never-persisted
  string) for a WebAuthn registration authorised by a short-lived, single-use recovery grant
  (backend `SPEC-passkey-0002`). Exposed identically on the core client, the React `usePasskey`
  hook and the Angular `NativePasskeyService`. Adds seven new `PasskeyErrorCode` values for the
  RFC 9457 problem types this flow can return (`biometric_recovery_disabled`,
  `invalid_biometric_assertion`, `expired_biometric_assertion`, `replayed_biometric_assertion`,
  `biometric_purpose_mismatch`, `unknown_biometric_user`, `invalid_recovery_grant`).

### Patch Changes

- e048de3: Raise the Angular peer dependency floor to `^21.2.25`: `@angular/router` < 21.2.25 is
  affected by GHSA-57xq-rjx2-v5xh and GHSA-62vg-58rm-qff7 (denial of service in SSR).
  No public API changes. The remaining Dependabot alerts (2026-10) were dev-tooling only
  and are fixed through root `pnpm.overrides` and devDependency bumps, which do not publish.
- 4dc2854: Bump runtime dependencies as part of the 2026-09 security dependency audit
  (`docs/security/dependency-audit-2026-09.md`): `jose` `^5.9.0` → `^5.10.0` in
  `@swepay/native-passly-react`, `tslib` `^2.3.0` → `^2.8.1` in `@swepay/native-passly-angular`.
  No public API changes.

## 1.0.2

### Patch Changes

- Updated dependencies [f96a8f7]
  - @swepay/native-passly-sdk@1.0.2

## 1.0.1

### Patch Changes

- 1b44bf4: fix: corrige o host default da API para `https://api-passkey.swepay.com.br`

  O default de `apiBaseUrl` apontava para um host legado inexistente
  (`https://passkey.nativeguard.io`). Atualizado em `NativePasskeyClient`
  (core) e `PasskeyVerifier` (react) para o host real do backend Passkey
  da Swepay. Quem já passa `apiBaseUrl` explicitamente não é afetado.

- Updated dependencies [1b44bf4]
- Updated dependencies [600eb8c]
  - @swepay/native-passly-sdk@1.0.1
