// packages/react/src/components/PasskeyManager.tsx
'use client';
import type { PasskeyCredential } from '@swepay/native-passly-sdk';
import { usePasskeyCredentials } from '../hooks/usePasskeyCredentials';

interface PasskeyManagerProps {
  externalUserId: string;
  /**
   * @deprecated SEC-SDK-PK-01 — chave de gestão do projeto, enviada a partir deste componente,
   * que roda no navegador. Ver `@deprecated` em `usePasskeyCredentials`/`NativePasskeyClient.
   * listCredentials`. Sem data de remoção decidida (PR da SPEC-passkey-0004 Fase 1, SWP-73).
   */
  apiKey: string;
  onRevoke?: (credentialId: string) => void;
  renderCredential?: (cred: PasskeyCredential, onRevoke: () => void) => React.ReactNode;
}

/**
 * @deprecated SEC-SDK-PK-01 (`docs/security/assessment-2026-09.md`): expõe `apiKey` (chave de
 * gestão) via prop, enviada pelo navegador (ADR-0017 D2). Mantido por compatibilidade; construa
 * a listagem/revogação no seu backend e passe só os dados já resolvidos ao seu próprio
 * componente de UI.
 */
export function PasskeyManager({ externalUserId, apiKey, onRevoke, renderCredential }: PasskeyManagerProps) {
  const { credentials, isLoading, revoke } = usePasskeyCredentials(externalUserId, apiKey);

  const handleRevoke = async (credentialId: string) => {
    await revoke(credentialId);
    onRevoke?.(credentialId);
  };

  if (isLoading) return <div role="status">Carregando credenciais...</div>;
  if (credentials.length === 0) return <div>Nenhum dispositivo biométrico registrado.</div>;

  return (
    <ul role="list" aria-label="Dispositivos biométricos">
      {credentials.map(cred => (
        <li key={cred.credentialId}>
          {renderCredential
            ? renderCredential(cred, () => handleRevoke(cred.credentialId))
            : (
              <div>
                <div>
                  <strong>{cred.deviceName}</strong>
                  <span> — {new Date(cred.createdAt).toLocaleDateString('pt-BR')}</span>
                </div>
                <button type="button" onClick={() => handleRevoke(cred.credentialId)}>Remover</button>
              </div>
            )
          }
        </li>
      ))}
    </ul>
  );
}
