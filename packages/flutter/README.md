# native_passkey_flutter

SDK Flutter **híbrido** de autenticação WebAuthn/FIDO2 (Passkey) do ecossistema
**Swepay / NativeGuard**.

Tenta a cerimônia **nativa** de Passkey (Android Credential Manager / iOS
ASAuthorization) e, quando o autenticador de plataforma não está disponível,
recorre automaticamente a um **fallback WebView** que carrega o app web
(`@swepay/native-passly-angular` ou `@swepay/native-passly-react`).

Faz parte do monorepo [`native-passkey-sdk`](https://github.com/swepay/native-passkey-sdk),
ao lado dos pacotes npm `@swepay/native-passly-sdk`, `-angular` e `-react`, com os quais
compartilha o mesmo contrato de API.

## Requisitos de plataforma

| Plataforma | Caminho nativo | Mínimo |
|-----------|----------------|--------|
| Android   | Credential Manager (Jetpack) | API 28 (Android 9) + Google Play Services |
| iOS       | ASAuthorization platform passkeys | iOS 16 |

Abaixo desses mínimos (ou em plataformas sem suporte), o SDK usa o fallback WebView
se `webFallbackUrl` estiver configurado.

## Instalação

```yaml
dependencies:
  native_passkey_flutter: ^0.1.0
```

### Android

- `minSdkVersion 23` no `android/app/build.gradle` (o caminho nativo ativa em 28+).
- Configure o **Digital Asset Links** (`assetlinks.json`) do seu domínio (RP ID).

### iOS

- iOS Deployment Target ≥ 12 (passkey nativo ativa em 16+).
- Configure o **Associated Domains** (`webcredentials:seu-dominio`) no entitlement.

## Uso

```dart
import 'package:native_passkey_flutter/native_passkey_flutter.dart';

final passkey = NativePasskey(
  const NativePasskeyConfig(
    projectId: 'proj_abc123',
    // Default: https://api-passkey.swepay.com.br/passkey
    webFallbackUrl: 'https://sso.swepay.com.br/passkey', // opcional
  ),
);

// Registro — `ticket` vem do SEU backend (SPEC-passkey-0004, SWP-73), nunca deste SDK;
// obrigatório quando o projeto está em RegistrationMode.TicketRequired (padrão para projetos
// novos). Ver "Ticket de registro" abaixo.
final ticketId = await obterTicketDoSeuBackend(userId: 'user_123');
final reg = await passkey.register(
  RegisterPasskeyOptions(
    externalUserId: 'user_123',
    userDisplayName: 'Ada Lovelace',
    deviceName: 'iPhone 16 Pro',
    ticket: ticketId,
  ),
  context: context, // necessário só para o fallback WebView
);

// Autenticação
final auth = await passkey.authenticate(context: context);
if (auth.success) {
  // Envie auth.assertionJwt ao seu backend para validar via JWKS.
}
```

### Recuperação de conta com asserção biométrica (SPEC-passkey-0002)

Quando o usuário perde o único dispositivo com a passkey, `registerWithRecoveryAssertion`
troca uma asserção `purpose=Recovery` do Native Biometrics (obtida fora deste SDK — este
pacote nunca decodifica nem persiste a string) por uma passkey nova:

```dart
final assertion = await obterAsercaoDeRecuperacao(); // Native Biometrics — fora deste SDK

final result = await passkey.registerWithRecoveryAssertion(
  const RegisterWithRecoveryAssertionOptions(
    assertion: assertion,
    deviceName: 'iPhone 16 Pro recuperado',
  ),
);
if (result.success) {
  // result.credentialId — dispositivo novo pronto para autenticar
}
```

**Limitação atual:** diferente de `register`/`authenticate`, este fluxo só tem o caminho
**nativo** (Credential Manager / ASAuthorization) — não há fallback WebView de recuperação
ainda; sem autenticador de plataforma disponível, o resultado é
`PasskeyErrorCode.unsupported`.

### Ticket de registro — prova de controle (SPEC-passkey-0004, SWP-73, ADR-0017)

Seu backend chama `POST /v1/projects/{projectId}/passkey/registration-tickets` com a chave de
gestão do projeto (`X-NativePasskey-ApiKey`), depois de confirmar a sessão do seu próprio
usuário — nunca aceite um `externalUserId` arbitrário vindo do app sem checar a sessão primeiro.
O `ticketId` retornado é de uso único (expira em minutos) e vai no `RegisterPasskeyOptions.
ticket` do passo acima. Sem ticket contra um projeto `TicketRequired`, `register` devolve
`PasskeyErrorCode.registrationTicketRequired`; ticket inválido/expirado/já usado devolve
`PasskeyErrorCode.invalidRegistrationTicket`. Detalhe completo (exemplo servidor-a-servidor) no
[README do monorepo](https://github.com/swepay/native-passkey-sdk#migra%C3%A7%C3%A3o-1x--20--ticket-de-registro-spec-passkey-0004-swp-73-adr-0017).

Projetos mantidos em `RegistrationMode.Open` não são afetados — omitir `ticket` preserva o
comportamento anterior.

**Gestão de credenciais (`listCredentials`/`revokeCredential`) é `@Deprecated`** a partir desta
versão (SEC-SDK-PK-01): eles enviam a chave de gestão do projeto a partir do app, o que o
ADR-0017 D2 proíbe. Continuam funcionando, com um aviso em runtime; implemente a listagem/
revogação no seu backend quando puder.

### Detecção de suporte

```dart
final support = await passkey.isAvailable();
if (!support.available) {
  // Não renderize o botão de biometria.
}
```

## Arquitetura híbrida

```
register() / authenticate()
        │
        ├─ preferNative && autenticador de plataforma disponível?
        │      └─ SIM → begin → cerimônia nativa (Credential Manager / ASAuthorization) → finish
        │
        └─ NÃO → webFallbackUrl configurado?
                   ├─ SIM → PasskeyWebView (app web executa begin + cerimônia + finish)
                   └─ NÃO → PasskeyError(unsupported)
```

A camada nativa apenas executa a cerimônia WebAuthn local; **toda a validação
criptográfica acontece no backend** (`/passkey/*/finish`).

## Publicação no pub.dev

Releases são automatizados via **GitHub Actions + OIDC** (sem tokens de longa
duração). Veja [CONTRIBUTING.md](https://github.com/swepay/native-passkey-sdk/blob/main/CONTRIBUTING.md).

## Licença

MIT © Swepay
