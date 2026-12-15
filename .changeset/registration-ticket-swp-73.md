---
"@swepay/native-passly-sdk": major
"@swepay/native-passly-angular": major
"@swepay/native-passly-react": major
---

**BREAKING (SPEC-passkey-0004 Fase 1, SWP-73, ADR-0017):** registration now requires a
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
