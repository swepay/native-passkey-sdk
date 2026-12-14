---
id: SPEC-passkey-sdk-0002
title: Ticket de registro de uso único — SDK (Fase 1, SWP-73)
status: approved
workload: support-library
owner: "@swepay/backend-api"
created: 2026-12-14
updated: 2026-12-14
affects_repos: [native-passkey-backend]
libraries: []
global_standards: [GS-01, GS-04, GS-07]
tenant_impact: no
regulated_data: no
fapi_impact: no
adr_refs: [ADR-0017]
---

# SPEC-passkey-sdk-0002: Ticket de registro de uso único — SDK (Fase 1, SWP-73)

> `native-passkey-sdk` não mantém `specs/` (é uma support-library — três pacotes npm + um
> pacote Flutter). Esta nota vive em `docs/` por decisão explícita (mesma convenção de
> `SPEC-passkey-sdk-0001`), preenchendo o template de `spec-standard/TEMPLATE.md`, para manter
> rastreabilidade com `SPEC-passkey-0004` (`native-passkey-backend`), que é a fonte de verdade
> do contrato de API e da decisão de produto (ADR-0017). Esta nota cobre só a Fase 1 (SWP-73);
> as Fases 2-3 (SWP-148: `nonce` em `authenticate/begin`, identificadores de app, listagem/
> revogação em massa, eventos+webhook, rate limit, access log) não tocam este SDK na Fase 1 e
> ficam para uma nota própria quando implementadas.

## 1. Contexto & Problema · dono: `po`

`native-passkey-backend` (`SPEC-passkey-0004`, ADR-0017) corrige um incidente de produção:
`register/begin`/`register/finish` aceitavam qualquer `externalUserId` informado pelo próprio
chamador anônimo, sem prova de controle — terceiros registraram passkeys em nome de usuários da
DigitoPay entre 11 e 14/12/2026. A correção do backend introduz um ticket de registro de uso
único, emitido por um endpoint servidor-a-servidor novo, e `register/begin` passa a exigi-lo
para todo projeto em `RegistrationMode.TicketRequired` (padrão para projetos novos). Esta nota
registra o que o `native-passkey-sdk` precisa expor para que o navegador/app consiga enviar
esse ticket — o backend está sendo implementado em paralelo contra o mesmo §4 daquela Spec; este
SDK foi escrito contra o contrato documentado, não contra o código do backend em andamento.

## 2. Goals & Non-Goals · dono: `po`

**Goals:**

- `RegisterPasskeyOptions` (core, React, Angular, Flutter) ganha um campo opcional de ticket,
  enviado como `ticketId` em `register/begin` — aditivo, 100% compatível com projetos mantidos
  em `RegistrationMode.Open`.
- Dois `PasskeyErrorCode` novos, mapeados do catálogo RFC 9457
  (`https://errors.swepay.com.br/passly/registration/*`) do backend.
- Documentação de migração 1.x → 2.0 — o que o backend do integrador precisa fazer para emitir
  o ticket, com exemplo servidor-a-servidor, e o lembrete de conferir `aud`/`jti`/vínculo do
  `npk_cred_id` no servidor dele antes de confiar no resultado de uma autenticação subsequente.
- Reportar e tratar o achado SEC-SDK-PK-01 (`docs/security/assessment-2026-09.md`): `
  listCredentials`/`revokeCredential` enviam a chave de gestão do projeto a partir de quem os
  chama — se for o navegador/app, viola ADR-0017 D2. Como o ADR-0017/SPEC-passkey-0004 não
  decide a remoção desses métodos (só decide que a *emissão* de ticket nunca entra no SDK de
  cliente — ver §3), eles são marcados `@deprecated`/`@Deprecated`, com aviso em runtime
  (warn-once no core TS, `debugPrint` no Flutter), sem remoção nesta mudança.

**Non-Goals:**

- Qualquer mudança em `native-passkey-backend` — contrato de API é dado (ver §4).
- Emitir o ticket a partir deste SDK — decisão explícita do ADR-0017 D2/SPEC-passkey-0004 §9.4:
  a chave de gestão nunca vai ao navegador/app, então este SDK não ganha um método
  `issueRegistrationTicket()`.
- Fases 2-3 (SWP-148): `clientNonce` em `authenticate/begin`, identificadores de app, listagem/
  revogação em massa, eventos/webhook, rate limit — nenhum desses contratos existe ainda no
  backend na Fase 1; ficam para quando SWP-148 definir o contrato.
- Remover `listCredentials`/`revokeCredential` ou os componentes que os embrulham — pergunta em
  aberto para o owner (ver §10).

## 3. Design Proposto · dono: `architect`

- **Core:** `RegisterPasskeyOptions.ticket?: string` — nome curto escolhido deliberadamente
  (não `ticketId`) porque é a API pública do SDK; o campo do corpo HTTP (`ticketId`) é detalhe
  de wire. `registerPasskey` envia `ticketId: options.ticket` em `register/begin`; `undefined`
  não aparece no JSON (`JSON.stringify` descarta chaves `undefined`), preservando 100% o
  comportamento para quem não informa ticket.
- **Erros:** o mapa `type → PasskeyErrorCode` que já existia só para o catálogo de recuperação
  biométrica (`passly/biometric-recovery/*`) foi generalizado para cobrir qualquer catálogo
  novo (`PROBLEM_TYPE_TO_ERROR_CODE`) — `passly/registration/ticket-required` →
  `registration_ticket_required`, `passly/registration/invalid-ticket` →
  `invalid_registration_ticket`. Nenhuma mudança na lógica de despacho de `post()` (já checava
  `typeof err.type === 'string'` de forma genérica, independente do endpoint).
- **React/Angular/Flutter:** wrappers finos continuam só delegando ao core/native API client —
  `usePasskey().register`, `NativePasskeyService.registerPasskey`, `PasskeyButtonComponent`
  (ganhou `@Input registrationTicket`), `NativePasskey.register` (Dart) repassam o campo. O
  fallback WebView do Flutter (`PasskeyWebView`/`runRegisterWebViewFlow`) também repassa
  `registrationTicket` ao app web hospedado, pela mesma ponte JS que já carrega
  `externalUserId`/`userDisplayName`/`deviceName`.
- **SEC-SDK-PK-01:** avisa uma vez por instância e por método (`Set` de instância, não estático
  — evita que um app de vida longa nunca mais veja o aviso depois da primeira chamada, e mantém
  testes independentes). `console.warn` no core TS; `debugPrint` + `@Deprecated` no Dart
  (runtime + análise estática); `@deprecated` JSDoc nos wrappers React/Angular, que delegam ao
  core e por isso já herdam o aviso em runtime sem duplicá-lo.
- **Alternativa descartada:** expor `issueRegistrationTicket()` no core, delegando ao endpoint
  novo do backend — descartada porque exigiria aceitar a chave de gestão como parâmetro de um
  método do SDK de cliente, exatamente o que o ADR-0017 D2 proíbe. A Spec do backend (§9.4) já
  descarta essa opção explicitamente.

## 4. Contrato de API / Mudanças · dono: `developer`

Contrato consumido, definido por `native-passkey-backend` (`SPEC-passkey-0004` §3.3/§3.4/§4):

- `POST /v1/projects/{projectId}/passkey/register/begin` — corpo ganha `ticketId?: string`
  (aditivo). Exigido quando o projeto está em `RegistrationMode.TicketRequired`.
- `POST /v1/projects/{projectId}/passkey/register/finish` — sem campo novo; o ticket é
  amarrado pelo `challengeId` já existente (o backend guarda `TicketId` no `WebAuthnChallenge`
  criado em `begin`).
- Erros novos (`application/problem+json`, GS-04): `passly/registration/ticket-required` (400),
  `passly/registration/invalid-ticket` (400).
- Endpoint servidor-a-servidor **não consumido por este SDK** (de propósito — ver Non-Goals):
  `POST /v1/projects/{projectId}/passkey/registration-tickets`, autenticado por
  `X-NativePasskey-ApiKey`, chamado pelo backend do integrador.

**Breaking changes:** no shape TypeScript/Dart, não — `ticket`/`ticket` são opcionais e
aditivos; `PasskeyErrorCode` só ganhou membros (union/enum estendida). No **modelo de
integração**, sim — por isso a versão sobe para major (`2.0.0`, os três pacotes npm `fixed`): a
partir do deploy do backend com `RegistrationMode.TicketRequired` como padrão para projetos
novos, quem integra só pelo navegador (sem backend próprio) deixa de conseguir registrar
passkeys em projetos novos. Decisão de versionamento alinhada com `SPEC-passkey-0004` §9.4
(recomendação do architect do backend, mesmo raciocínio aplicado aqui).

## 5. Modelo de Dados · dono: `developer`

N/A — biblioteca cliente, sem persistência própria.

## 6. Segurança & Compliance · dono: `security`

- **ADR-0017 D2 (chave de gestão nunca em SDK de cliente):** este SDK não ganha, e nunca deve
  ganhar, um método que aceite a chave de gestão do projeto para *emitir* um ticket — só os
  métodos pré-existentes (`listCredentials`/`revokeCredential`, já deprecated) aceitavam essa
  chave, e continuam não aceitando nada novo nesta mudança.
- **SEC-SDK-PK-01** (achado de `docs/security/assessment-2026-09.md`, nunca mergeado antes
  desta mudança): reportado e tratado como descrito em §2/§3 — `@deprecated`/`@Deprecated` +
  aviso em runtime, sem remoção. Decisão de remoção fica para o owner (ver §10).
- **GS-04:** os dois erros novos nunca diferenciam, na mensagem, qual dos quatro motivos
  (ausente/expirado/usado/`externalUserId` divergente) causou `invalid_registration_ticket` —
  o SDK só repassa o `detail` que o backend mandar, sem inferir nem enriquecer.
- Nenhum dado regulado, nenhuma mudança de tenant — biblioteca cliente sem I/O próprio além do
  `fetch`/`http` já existente.

## 7. Erros — RFC 9457 · dono: `developer`

| `type` (sob `https://errors.swepay.com.br/`) | `PasskeyErrorCode` (TS) | `PasskeyErrorCode` (Dart) |
| --- | --- | --- |
| `passly/registration/ticket-required` | `registration_ticket_required` | `registrationTicketRequired` |
| `passly/registration/invalid-ticket` | `invalid_registration_ticket` | `invalidRegistrationTicket` |
| qualquer outro não mapeado | `unknown_error` | `unknownError` |

Fora de escopo desta nota (Fase 2/SWP-148 do backend, ainda sem contrato): `passly/
registration/rate-limited` (429) e `passly/credential-bulk-revoke/missing-filter` (400) — não
mapeados ainda porque nenhum endpoint que este SDK chama os devolve na Fase 1.

## 8. Estratégia de Teste · dono: `qa`

- `packages/core/src/client.test.ts`: ticket enviado como `ticketId` quando informado; omitido
  quando ausente (projeto `Open`); os dois `type` novos mapeados em `register/begin` e também
  quando o `finish` rejeita o ticket (corrida); warn-once do console em
  `listCredentials`/`revokeCredential` (duas chamadas → um só aviso).
- `packages/react/src/hooks/usePasskey.test.tsx`: `register` repassa `ticket` ao core sem
  alteração (delegação pura).
- `packages/flutter/test/api_client_test.dart` + `native_passkey_test.dart`: `beginRegistration`
  envia/omite `ticketId`; os dois `type` novos mapeados; `register` (orquestrador híbrido)
  repassa `options.ticket` ao `PasskeyApiClient`; `listCredentials` deprecated continua
  funcional (compatibilidade) — aviso em runtime via `debugPrint` não testado diretamente (não
  há captura determinística sem acoplar ao mecanismo interno do Flutter); coberto pelo
  `@Deprecated` estático, que o `flutter analyze` confirma sem erro.
- Angular: sem teste próprio (mesma convenção de `SPEC-passkey-sdk-0001` §8 — wrappers são
  delegação pura).
- `pnpm --filter @swepay/native-passly-sdk test:coverage`: 98.88% stmt / 90.62% branch / 100%
  func / 100% linha (gate: 85%/70%). `pnpm --filter @swepay/native-passly-react test:coverage`:
  100%/95%/100%/100%. `flutter analyze` sem apontamentos; `flutter test`: 28/28.

## 9. Rollout · dono: `sre`

- Biblioteca sem deploy próprio — `.changeset/registration-ticket-swp-73.md` (major, os 3
  pacotes TS `fixed`) + PR normal contra `main` (este repo só tem `main`). O changeset fica
  **pendente** (não consumido por `pnpm changeset version` nesta mudança) — a versão só é
  efetivamente bumpada/publicada quando o maintainer rodar o fluxo de release, e só depois que
  `native-passkey-backend` com `RegistrationMode.TicketRequired` estiver em `prd` (decisão
  explícita do owner, mesma recomendação de `SPEC-passkey-0004` §9.3: publicar o SDK 2.0 antes
  do backend quebraria toda integração legada sem alternativa).
- Pacote Flutter: entrada em `CHANGELOG.md` sob `[Unreleased]` (seção "Security"), sem bump de
  `pubspec.yaml` — mesma convenção que `registerWithRecoveryAssertion` já seguiu (publicação é
  decisão separada do maintainer, fora desta mudança).

## 10. Questões em Aberto · dono: autor

- **Remoção de `listCredentials`/`revokeCredential`** (e dos componentes que os embrulham,
  `PasskeyManager`/`usePasskeyCredentials`/`PasskeyManagerComponent`): SEC-SDK-PK-01 pede
  remoção da superfície pública; esta mudança só deprecia. Decide: owner — remoção é breaking
  adicional e merece sua própria major, coordenada com quem ainda usa esses métodos (a demo
  Next.js deste repo é um desses casos, mantida só para ilustrar o aviso).
- **Demo `apps/demo-nextjs`:** ganhou uma rota mínima (`app/api/passkey/registration-ticket/
  route.ts`) para ilustrar o backend servidor-a-servidor; não é um backend de produção
  (não resolve `externalUserId` de uma sessão real — usa um usuário fixo de demonstração, com
  comentário explícito de que isso é a parte que o integrador real precisa substituir).

---
**Checklist de saída:** front-matter válido · todas as seções aplicáveis preenchidas · sem
disparo tenant/regulated/fapi (biblioteca sem I/O de dado de cliente) · sem desvio de shared
kernel · achado de segurança pré-existente (SEC-SDK-PK-01) reportado e tratado conforme decisão
documentada em §3/§6, não ignorado.
