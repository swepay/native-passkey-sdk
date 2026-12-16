# native-passkey-sdk

Monorepo do **NativePasskey SDK** — autenticacao WebAuthn/FIDO2 (Passkey) do ecossistema **Swepay / NativeGuard**, publicado sob o escopo `@swepay`.

## Visao Geral

O SDK expoe quatro pacotes publicaveis que compartilham a mesma logica WebAuthn via camada de core, sem duplicacao de codigo entre frameworks.

```
packages/core      → @swepay/native-passly-sdk          (zero deps, TypeScript puro)     → npm
packages/angular   → @swepay/native-passly-angular   (Angular 21, ng-packagr)         → npm
packages/react     → @swepay/native-passly-react     (React 19 + Next.js 15, tsup)    → npm
packages/flutter   → native_passkey_flutter         (Flutter hibrido nativo+WebView) → pub.dev
apps/demo-nextjs                                    (Next.js 15, nao publicado)
```

## Estrutura do Repositorio

```
native-passkey-sdk/
├── packages/
│   ├── core/                           ← @swepay/native-passly-sdk
│   │   └── src/
│   │       ├── client.ts               ← NativePasskeyClient
│   │       ├── types.ts                ← Tipos publicos e DTOs
│   │       ├── utils/base64url.ts      ← bufferToBase64Url, base64UrlToBuffer
│   │       ├── utils/detection.ts      ← detectPasskeySupport (SSR-safe)
│   │       └── index.ts
│   ├── angular/                        ← @swepay/native-passly-angular
│   │   └── projects/passkey-angular/
│   │       └── src/lib/
│   │           ├── services/
│   │           ├── components/
│   │           ├── guards/
│   │           └── native-passkey.module.ts
│   └── react/                          ← @swepay/native-passly-react
│       └── src/
│           ├── providers/PasskeyProvider.tsx
│           ├── hooks/
│           ├── components/
│           └── server/PasskeyVerifier.ts
├── apps/
│   └── demo-nextjs/                    ← Demo Next.js 15
└── docs/
    └── NATIVEPASSKEY_SDK.md            ← Especificacao completa
```

## Instalacao

### React / Next.js

```bash
pnpm add @swepay/native-passly-react
```

### Angular

```bash
pnpm add @swepay/native-passly-angular
```

> Os pacotes `@swepay/native-passly-react` e `@swepay/native-passly-angular` reexportam todos os tipos do core. Nao e necessario instalar `@swepay/native-passly-sdk` separadamente.

### Flutter

```bash
flutter pub add native_passkey_flutter
```

> SDK **hibrido**: usa passkey nativo (Android Credential Manager / iOS ASAuthorization) e cai para WebView quando o autenticador de plataforma nao esta disponivel. Detalhes em [`packages/flutter/README.md`](packages/flutter/README.md).

## Uso

### React — PasskeyProvider

Envolva sua aplicacao com `PasskeyProvider` no layout raiz:

```tsx
// app/layout.tsx
import { PasskeyProvider } from '@swepay/native-passly-react';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>
        <PasskeyProvider config={{
          projectId: process.env.NEXT_PUBLIC_NPK_PROJECT_ID!,
          apiBaseUrl: process.env.NEXT_PUBLIC_NPK_API_URL
        }}>
          {children}
        </PasskeyProvider>
      </body>
    </html>
  );
}
```

### React — Autenticacao

```tsx
'use client';
import { PasskeyButton } from '@swepay/native-passly-react';

export function LoginPage() {
  return (
    <PasskeyButton
      onSuccess={(result) => {
        // result.assertionJwt — enviar ao backend para validar
        fetch('/api/auth/passkey', {
          method: 'POST',
          body: JSON.stringify({ assertionJwt: result.assertionJwt })
        });
      }}
      onError={(code) => console.error('Erro:', code)}
    />
  );
}
```

### React — Registro

```tsx
'use client';
import { PasskeyRegisterButton } from '@swepay/native-passly-react';

export function RegisterPage() {
  return (
    <PasskeyRegisterButton
      registerOptions={{
        externalUserId: 'user-123',
        userDisplayName: 'Joao Silva',
        deviceName: 'iPhone 16 Pro'
      }}
      onSuccess={(result) => console.log('Registrado:', result.credentialId)}
      onError={(code) => console.error('Erro:', code)}
    />
  );
}
```

### React — Hook usePasskey

```tsx
'use client';
import { usePasskey } from '@swepay/native-passly-react';

export function CustomButton() {
  const { authenticate, register, isLoading, error } = usePasskey();

  return (
    <button onClick={() => authenticate({ externalUserId: 'user-123' })} disabled={isLoading}>
      {isLoading ? 'Aguardando...' : 'Entrar com biometria'}
    </button>
  );
}
```

### React — Verificacao server-side (Next.js API Route)

```typescript
// app/api/auth/passkey/route.ts
import { PasskeyVerifier } from '@swepay/native-passly-react/server';

const verifier = new PasskeyVerifier({
  projectId: process.env.NPK_PROJECT_ID!,
  audience: process.env.NEXT_PUBLIC_APP_URL!
});

export async function POST(request: Request) {
  const { assertionJwt } = await request.json();
  const result = await verifier.verify(assertionJwt);
  if (!result.valid) return Response.json({ error: result.error }, { status: 401 });
  // Criar sessao...
  return Response.json({ success: true, userId: result.externalUserId });
}
```

### Angular — NativePasskeyModule

```typescript
// app.module.ts
import { NativePasskeyModule } from '@swepay/native-passly-angular';

@NgModule({
  imports: [
    NativePasskeyModule.forRoot({
      projectId: 'proj_abc123',
      apiBaseUrl: 'https://api-passkey.swepay.com.br/passkey'
    })
  ]
})
export class AppModule {}
```

### Angular — Componente standalone

```typescript
import { PasskeyButtonComponent } from '@swepay/native-passly-angular';

@Component({
  standalone: true,
  imports: [PasskeyButtonComponent],
  template: `
    <npk-passkey-button
      projectId="proj_abc123"
      mode="authenticate"
      label="Entrar com biometria"
      (authSuccess)="onAuth($event)"
      (passkeyError)="onError($event)"
    />
  `
})
export class LoginComponent {
  onAuth(result: AuthenticateResult) { /* ... */ }
  onError(code: string) { /* ... */ }
}
```

### Angular — Servico NativePasskeyService

```typescript
import { NativePasskeyService } from '@swepay/native-passly-angular';
import { inject } from '@angular/core';

export class MyComponent {
  private readonly passkey = inject(NativePasskeyService);

  async login() {
    const result = await this.passkey.authenticateWithPasskey();
    if (result.success) {
      // Usar result.assertionJwt
    }
  }
}
```

### Angular — Guard de suporte

```typescript
import { Routes } from '@angular/router';
import { passkeySupportedGuard } from '@swepay/native-passly-angular';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [passkeySupportedGuard]
  }
];
```

### Flutter — NativePasskey

```dart
import 'package:native_passkey_flutter/native_passkey_flutter.dart';

final passkey = NativePasskey(
  const NativePasskeyConfig(
    projectId: 'proj_abc123',
    // Default: https://api-passkey.swepay.com.br/passkey
    webFallbackUrl: 'https://sso.swepay.com.br/passkey', // opcional
  ),
);

// Registro — `ticket` vem do seu backend (ver "Migração 1.x → 2.0" abaixo);
// obrigatório quando o projeto está em RegistrationMode.TicketRequired.
await passkey.register(
  RegisterPasskeyOptions(
    externalUserId: 'user_123',
    userDisplayName: 'Joao Silva',
    deviceName: 'iPhone 16 Pro',
    ticket: ticketId,
  ),
  context: context, // necessario apenas para o fallback WebView
);

// Autenticacao
final auth = await passkey.authenticate(context: context);
if (auth.success) {
  // auth.assertionJwt — enviar ao backend para validar via JWKS
}
```

## Recover on a new device with a biometric assertion

When a user loses their only device (and therefore their only passkey), they have no way
left to prove who they are to your app. `registerWithRecoveryAssertion` closes that gap: it
trades a `purpose=Recovery` biometric assertion — obtained from the standalone **Native
Biometrics** product (`@swepay/biometrics-react`'s `useFaceVerification`, never from this
SDK) — for a brand-new passkey, without asking the user for anything else.

**1. Get a Recovery assertion from Native Biometrics** (a separate, independently-billed
product — see ADR-0003; this SDK never imports it, it only accepts the resulting string):

```tsx
import { useFaceVerification } from '@swepay/biometrics-react';

const { verify } = useFaceVerification({ purpose: 'recovery' });
const assertion = await verify(); // opaque compact JWS — @swepay/native-passly-sdk never decodes or stores it
```

**2. Exchange it for a new passkey.** Same shape as `registerPasskey`, minus
`externalUserId`/`userDisplayName` — the backend resolves both from the verified assertion,
never from the caller:

```tsx
'use client';
import { usePasskey } from '@swepay/native-passly-react';

export function RecoverAccountButton({ assertion }: { assertion: string }) {
  const { registerWithRecoveryAssertion, isLoading } = usePasskey();

  const handleClick = async () => {
    const result = await registerWithRecoveryAssertion({
      assertion,
      deviceName: 'iPhone 16 Pro (recovered)'
    });
    if (result.success) {
      // result.credentialId — the user can sign in with the new device from now on
    }
  };

  return <button onClick={handleClick} disabled={isLoading}>Recover my account</button>;
}
```

**3. Handle the typed errors** — same `PasskeyError` hierarchy, seven new `PasskeyErrorCode`
values specific to this flow (see table below):

```tsx
if (!result.success) {
  switch (result.error?.code) {
    case 'biometric_recovery_disabled': // project hasn't opted into Native Biometrics recovery
    case 'invalid_biometric_assertion':
    case 'expired_biometric_assertion':
    case 'replayed_biometric_assertion':
    case 'biometric_purpose_mismatch':
    case 'unknown_biometric_user':
    case 'invalid_recovery_grant': // the 5-minute single-use grant expired or was already used
      // show a pedagogical message and let the user retry the biometric check
  }
}
```

### Reference

- Available on core (`NativePasskeyClient.registerWithRecoveryAssertion`), React
  (`usePasskey().registerWithRecoveryAssertion`) and Angular
  (`NativePasskeyService.registerWithRecoveryAssertion`) — same call shape everywhere.
- Flutter: native path only today (Android Credential Manager / iOS ASAuthorization); there is
  no WebView fallback for this flow yet — see
  [`packages/flutter/README.md`](packages/flutter/README.md).
- The assertion is opaque and **never persisted** by this SDK — it is sent once to
  `POST /passkey/recovery/biometric/registration-options` and discarded.
- The `PasskeyRecoveryGrant` returned by that call is single-use and expires in 5 minutes; the
  SDK passes it straight through to `register/finish` as `recoveryGrantId` — no extra call
  needed on your side.
- Backend contract: `SPEC-passkey-0002` in `native-passkey-backend` (`recovery/biometric`
  problem+json error catalog under `https://errors.swepay.com.br/passly/biometric-recovery/*`).

## Migração 1.x → 2.0 — ticket de registro (SPEC-passkey-0004, SWP-73, ADR-0017)

**Por que esta versão é breaking.** Até a 1.x, `registerPasskey`/`register` aceitavam qualquer
`externalUserId` informado pelo próprio navegador, sem nenhuma prova de que quem chamou
controlava aquele usuário — um terceiro conseguia registrar uma passkey em nome de outra pessoa
e obter um `assertionJwt` válido depois. A versão 2.0 fecha esse gap: todo projeto em
`RegistrationMode.TicketRequired` (padrão para projetos **novos**; projetos existentes podem
ser mantidos em `RegistrationMode.Open` por tempo determinado, a critério do seu time de
backend Passkey) passa a exigir um **ticket de registro de uso único** em `register/begin`.

**O que não muda:** se o seu projeto continuar em `RegistrationMode.Open`, `registerPasskey`
sem `ticket` continua funcionando exatamente como hoje — essa versão é só aditiva nesse caso.
O que muda é o **padrão para projetos novos** e o prazo de convivência do seu projeto em `Open`
(converse com o time do Passly sobre a data de corte do seu tenant).

### 1. No seu backend: confirme a sessão e peça o ticket

Nunca aceite um `externalUserId` arbitrário vindo do navegador para emitir um ticket — resolva-o
da sessão já autenticada do seu próprio usuário. Exemplo servidor-a-servidor (Node/TypeScript,
adapte à sua stack):

```ts
// Seu backend — nunca o navegador. A chave de gestão (`NPK_MANAGEMENT_API_KEY`) fica só aqui.
async function issueRegistrationTicket(sessionExternalUserId: string): Promise<string> {
  const res = await fetch(
    `${process.env.NPK_API_URL ?? 'https://api-passkey.swepay.com.br/passkey'}/v1/projects/${process.env.NPK_PROJECT_ID}/passkey/registration-tickets`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-NativePasskey-ApiKey': process.env.NPK_MANAGEMENT_API_KEY!
      },
      body: JSON.stringify({ externalUserId: sessionExternalUserId })
    }
  );
  if (!res.ok) throw new Error(`ticket issuance failed: HTTP ${res.status}`);
  const { ticketId } = await res.json() as { ticketId: string; expiresInSeconds: number };
  return ticketId;
}
```

Veja um exemplo completo de rota Next.js em
[`apps/demo-nextjs/app/api/passkey/registration-ticket/route.ts`](apps/demo-nextjs/app/api/passkey/registration-ticket/route.ts).

### 2. No navegador: passe o ticket ao registrar

```tsx
'use client';
import { usePasskey } from '@swepay/native-passly-react';

export function RegisterButton({ externalUserId }: { externalUserId: string }) {
  const { register } = usePasskey();

  const handleClick = async () => {
    const { ticketId } = await fetch('/api/passkey/registration-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ externalUserId })
    }).then(r => r.json());

    const result = await register({
      externalUserId,
      userDisplayName: 'Usuario Demo',
      deviceName: 'Este dispositivo',
      ticket: ticketId
    });
    // result.success / result.error?.code — 'registration_ticket_required' |
    // 'invalid_registration_ticket' se o projeto exigir ticket e algo deu errado com ele.
  };

  return <button onClick={handleClick}>Registrar biometria</button>;
}
```

Angular equivalente: `NativePasskeyService.registerPasskey({ ..., ticket })`, ou passe
`registrationTicket` ao `<npk-passkey-button mode="register">`. Flutter equivalente:
`RegisterPasskeyOptions(..., ticket: ticketId)`.

### 3. No seu backend (de novo): confira o resultado antes de confiar nele

O ticket garante que **quem registrou** provou controle do `externalUserId` naquele momento. Ao
aceitar um `assertionJwt` de uma autenticação subsequente para esse mesmo usuário, confira
sempre, do seu lado:

- **`aud`** — a origem/app que você configurou como aceita para o seu projeto.
- **`jti`** — não reuse o mesmo JWT duas vezes (replay).
- O **`npk_cred_id`** (ou equivalente) retornado no registro está vinculado, no seu próprio
  banco, ao `externalUserId` da sua sessão — nunca confie só no valor que o navegador devolveu
  sem essa conferência no servidor.

### Erros novos para tratar

| `PasskeyErrorCode` | Quando acontece |
| --- | --- |
| `registration_ticket_required` | Seu projeto está em `TicketRequired` e `register`/`registerPasskey` foi chamado sem `ticket` |
| `invalid_registration_ticket` | O ticket está ausente, expirado, já usado, ou não bate com o `externalUserId`/projeto — a API nunca diferencia qual dos quatro, por design (evita revelar se um ticket existe) |

### Checklist de migração

- [ ] Backend emite o ticket servidor-a-servidor, a partir da sessão autenticada do seu usuário
      (nunca de um `externalUserId` solto no corpo da requisição).
- [ ] Frontend busca o ticket antes de chamar `register`/`registerPasskey` e passa `ticket`.
- [ ] Trata `registration_ticket_required`/`invalid_registration_ticket` na UI.
- [ ] Se você usa `listCredentials`/`revokeCredential`/`PasskeyManager`/`usePasskeyCredentials`
      no navegador: são `@deprecated` (SEC-SDK-PK-01) — migre para chamar isso do seu backend
      quando puder; continuam funcionando por ora, com um aviso no console.
- [ ] Confirmou com o time do Passly a data de corte do seu projeto para `RegistrationMode.
      TicketRequired` (se ele ainda estiver em `Open`).

## API de Referencia

### Core — `@swepay/native-passly-sdk`

| Export | Descricao |
|--------|-----------|
| `NativePasskeyClient` | Cliente principal WebAuthn/FIDO2 |
| `PasskeyError` | Classe de erro discriminada por `code` |
| `NativePasskeyConfig` | Configuracao do cliente |
| `RegisterPasskeyOptions` | Opcoes de registro |
| `RegisterResult` | Resultado do registro |
| `RegisterWithRecoveryAssertionOptions` | Opcoes de registro por asserção de recuperação biométrica |
| `AuthenticateOptions` | Opcoes de autenticacao |
| `AuthenticateResult` | Resultado da autenticacao |
| `PasskeyCredential` | Credencial armazenada |
| `PasskeySupport` | Suporte do dispositivo |
| `PasskeyErrorCode` | Codigos de erro |

### `NativePasskeyClient`

```typescript
class NativePasskeyClient {
  static isAvailable(): Promise<PasskeySupport>
  registerPasskey(options: RegisterPasskeyOptions): Promise<RegisterResult>
  registerWithRecoveryAssertion(options: RegisterWithRecoveryAssertionOptions): Promise<RegisterResult>
  authenticateWithPasskey(options?: AuthenticateOptions): Promise<AuthenticateResult>
  /** @deprecated SEC-SDK-PK-01 — sends the project management key from the caller. See "Gestão de credenciais" below. */
  listCredentials(externalUserId: string, apiKey: string): Promise<PasskeyCredential[]>
  /** @deprecated SEC-SDK-PK-01 — same reservation as listCredentials. */
  revokeCredential(externalUserId: string, credentialId: string, apiKey: string): Promise<void>
}
```

`RegisterPasskeyOptions` (v2.0+) ganhou `ticket?: string` — ver "Migração 1.x → 2.0" abaixo.

### `PasskeyErrorCode`

| Codigo | Descricao |
|--------|-----------|
| `user_cancelled` | Usuario cancelou o prompt biometrico |
| `challenge_expired` | Challenge expirou (> 5 minutos) |
| `challenge_mismatch` | Challenge nao corresponde |
| `origin_not_allowed` | Origin nao autorizada para o projeto |
| `rp_id_hash_mismatch` | RP ID hash invalido |
| `user_not_verified` | Verificacao biometrica nao concluida |
| `signature_verification_failed` | Assinatura ECDSA invalida |
| `sign_count_replay_attack_detected` | Possivel replay attack |
| `credential_not_found_or_revoked` | Credencial inexistente ou revogada |
| `credential_already_registered` | Credencial ja registrada |
| `project_not_found` | projectId invalido |
| `network_error` | Erro de rede |
| `biometric_recovery_disabled` | Projeto nao habilitou a recuperacao por biometria |
| `invalid_biometric_assertion` | Assinatura/estrutura da asserção invalida, ou tenant/decisão incorretos |
| `expired_biometric_assertion` | Asserção expirou ou está fora da janela de idade permitida |
| `replayed_biometric_assertion` | Asserção já foi usada uma vez (replay) |
| `biometric_purpose_mismatch` | Asserção não tem `purpose=Recovery` |
| `unknown_biometric_user` | `user_ref` da asserção não é um `externalUserId` utilizável |
| `invalid_recovery_grant` | Grant de recuperação ausente, expirado, já usado ou divergente |
| `registration_ticket_required` | Projeto exige ticket de registro (`RegistrationMode.TicketRequired`) e nenhum foi informado |
| `invalid_registration_ticket` | Ticket ausente, expirado, já usado, ou não bate com o usuário/projeto |
| `unknown_error` | Erro desconhecido |

## Variaveis de Ambiente

```env
# Cliente (public)
NEXT_PUBLIC_NPK_PROJECT_ID=proj_abc123
NEXT_PUBLIC_NPK_API_URL=https://api-passkey.swepay.com.br/passkey
NEXT_PUBLIC_APP_URL=https://meuapp.com

# Servidor (privado)
NPK_PROJECT_ID=proj_abc123
NPK_API_URL=https://api-passkey.swepay.com.br/passkey
SESSION_SECRET=<chave-secreta-32-bytes>
# Chave de gestão do projeto (SPEC-passkey-0004) — SÓ no servidor, NUNCA com prefixo
# NEXT_PUBLIC_*. Usada para emitir o ticket de registro de uso único. Ver "Migração 1.x → 2.0".
NPK_MANAGEMENT_API_KEY=<chave-de-gestao-do-projeto>
```

## Comandos

```bash
# Instalar dependencias
pnpm install

# Build de todos os pacotes (respeita ordem de dependencia via Turborepo)
pnpm build

# Build de pacote especifico
pnpm --filter @swepay/native-passly-sdk build
pnpm --filter @swepay/native-passly-angular build
pnpm --filter @swepay/native-passly-react build

# Watch mode para desenvolvimento
pnpm --filter @swepay/native-passly-sdk dev
pnpm --filter @swepay/native-passly-react dev

# Rodar demo Next.js
pnpm --filter demo-nextjs dev

# Testes
pnpm test
pnpm --filter @swepay/native-passly-sdk test --coverage

# Typecheck
pnpm typecheck

# Lint
pnpm lint

# Versionamento (Changesets)
pnpm changeset          # Descrever mudanca
pnpm changeset version  # Aplicar versoes
pnpm changeset publish  # Publicar no npm
```

## Toolchain

| Ferramenta | Versao | Funcao |
|-----------|--------|--------|
| Node.js | 20 LTS | Runtime |
| pnpm | 9.x | Package manager + workspaces |
| Turborepo | 2.x | Orquestracao de build |
| tsup | 8.x | Build ESM + CJS + `.d.ts` (core/react) |
| ng-packagr | 21.x | Build da biblioteca Angular |
| TypeScript | 5.5+ | Tipagem estatica |
| Vitest | 2.x | Testes unitarios |
| Changesets | 2.x | Versionamento coordenado |

## Hierarquia de Build

```
packages/core
   ├── packages/angular   (dependsOn: core)
   └── packages/react     (dependsOn: core)
          └── apps/demo-nextjs
```

Turborepo gerencia a ordem automaticamente via `dependsOn: ["^build"]` no `turbo.json`.

## Publicacao

### npm — os 3 pacotes TypeScript (Changesets)

Os tres pacotes npm sao versionados em conjunto via Changesets `fixed`:

```bash
pnpm changeset   # Selecionar os 3 pacotes, descrever mudanca
pnpm changeset version
pnpm changeset publish
```

O workflow `.github/workflows/release.yml` automatiza esse processo via GitHub Actions ao mergear em `main`.

### pub.dev — native_passkey_flutter (OIDC)

O pacote Flutter e versionado **separadamente** (nao entra no fluxo Changesets) e publicado no pub.dev via **GitHub Actions OIDC**, sem tokens de longa duracao:

```bash
# 1. bump em packages/flutter/pubspec.yaml + entrada no CHANGELOG.md
# 2. tag git no formato esperado pelo pub.dev
git tag native_passkey_flutter-v0.1.0
git push origin native_passkey_flutter-v0.1.0
```

A tag dispara `.github/workflows/publish-flutter.yml`. Pre-requisito (uma vez): habilitar **Automated publishing** na pagina do package no pub.dev apontando para `swepay/native-passkey-sdk` + tag pattern `native_passkey_flutter-v{{version}}`. Detalhes em [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Licenca

MIT — Swepay / NativeGuard
