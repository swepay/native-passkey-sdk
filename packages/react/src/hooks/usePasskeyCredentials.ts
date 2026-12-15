// packages/react/src/hooks/usePasskeyCredentials.ts
'use client';
import { useCallback, useEffect, useState } from 'react';
import type { PasskeyCredential } from '@swepay/native-passly-sdk';
import { usePasskeyContext } from '../providers/PasskeyProvider';

/**
 * @deprecated SEC-SDK-PK-01 (`docs/security/assessment-2026-09.md`, `native-passkey-sdk`):
 * recebe `apiKey` (a chave de gestão do projeto) como prop e a envia a partir do navegador via
 * `NativePasskeyClient.listCredentials`/`revokeCredential`, que o ADR-0017 D2 proíbe ("chave de
 * gestão nunca vai em SDK de cliente"). O core já avisa uma vez no console a cada chamada; este
 * hook só repassa. Implemente a listagem/revogação no seu backend e sirva o resultado já pronto
 * para o seu componente de UI. Sem data de remoção decidida — ver PR da SPEC-passkey-0004 Fase 1
 * (SWP-73).
 */
export function usePasskeyCredentials(externalUserId: string, apiKey: string) {
  const { client } = usePasskeyContext();
  const [credentials, setCredentials] = useState<PasskeyCredential[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try { setCredentials(await client.listCredentials(externalUserId, apiKey)); }
    finally { setIsLoading(false); }
  }, [client, externalUserId, apiKey]);

  const revoke = useCallback(async (credentialId: string) => {
    await client.revokeCredential(externalUserId, credentialId, apiKey);
    setCredentials(prev => prev.filter(c => c.credentialId !== credentialId));
  }, [client, externalUserId, apiKey]);

  useEffect(() => { load(); }, [load]);

  return { credentials, isLoading, reload: load, revoke };
}
