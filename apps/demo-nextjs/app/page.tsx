'use client';
// apps/demo-nextjs/app/page.tsx
import { useState } from 'react';
import {
  PasskeyButton,
  PasskeyManager,
  usePasskey,
  usePasskeySupport,
  type AuthenticateResult,
  type RegisterResult
} from '@swepay/native-passly-react';

const DEMO_USER_ID = 'demo-user-001';
// SEC-SDK-PK-01 — mantido só para esta demonstração do componente deprecated `PasskeyManager`
// (ver aviso na seção 3 abaixo); nunca coloque a chave de gestão real atrás de `NEXT_PUBLIC_*`
// em uma aplicação de verdade — ela vai parar no bundle do navegador.
const DEMO_API_KEY = process.env.NEXT_PUBLIC_NPK_DEMO_API_KEY ?? '';

export default function DemoPage() {
  const { support, isLoading: supportLoading } = usePasskeySupport();
  const { register, isLoading: registerLoading } = usePasskey();
  const [authResult, setAuthResult] = useState<AuthenticateResult | null>(null);
  const [registerResult, setRegisterResult] = useState<RegisterResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showManager, setShowManager] = useState(false);

  const handleAuthSuccess = (result: AuthenticateResult) => {
    setAuthResult(result);
    setErrorMsg(null);
  };

  const handleRegisterSuccess = (result: RegisterResult) => {
    setRegisterResult(result);
    setErrorMsg(null);
  };

  const handleError = (code: string) => {
    setErrorMsg(code);
  };

  // SPEC-passkey-0004 (Fase 1, SWP-73) — busca o ticket de uso único no backend do cliente
  // (rota `app/api/passkey/registration-ticket/route.ts`, servidor-a-servidor com a chave de
  // gestão) antes de abrir a cerimônia WebAuthn. Projetos em `RegistrationMode.TicketRequired`
  // (padrão para projetos novos) recusam `register/begin` sem ele.
  const fetchRegistrationTicket = async (): Promise<string | undefined> => {
    const res = await fetch('/api/passkey/registration-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ externalUserId: DEMO_USER_ID })
    });
    if (!res.ok) return undefined;
    const { ticketId } = await res.json() as { ticketId: string };
    return ticketId;
  };

  const handleRegisterClick = async () => {
    const ticket = await fetchRegistrationTicket();
    const result = await register({
      externalUserId: DEMO_USER_ID,
      userDisplayName: 'Usuario Demo',
      deviceName: 'Dispositivo Demo',
      ticket
    });
    result.success ? handleRegisterSuccess(result) : handleError(result.error?.code ?? 'error');
  };

  return (
    <main style={{ maxWidth: 600, margin: '0 auto', padding: '2rem', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.5rem' }}>
        NativePasskey SDK — Demo
      </h1>
      <p style={{ color: '#666', marginBottom: '2rem' }}>
        Demonstracao do SDK WebAuthn/FIDO2 do ecossistema Swepay/NativeGuard.
      </p>

      {supportLoading && (
        <p style={{ color: '#888' }}>Verificando suporte biometrico...</p>
      )}

      {!supportLoading && !support?.available && (
        <div style={{ padding: '1rem', background: '#fff3cd', border: '1px solid #ffc107', borderRadius: 8 }}>
          <strong>Biometria nao disponivel</strong>
          <p style={{ margin: '0.5rem 0 0' }}>
            Este dispositivo ou navegador nao suporta passkeys. Use Chrome 108+, Safari 16.4+ ou Edge 108+.
          </p>
        </div>
      )}

      {!supportLoading && support?.available && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

          <section style={{ padding: '1.5rem', border: '1px solid #e0e0e0', borderRadius: 12 }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.25rem' }}>
              Tipo de biometria detectado
            </h2>
            <p style={{ color: '#555', marginBottom: '1rem' }}>
              {support.biometricType === 'face' && 'Face ID (iOS)'}
              {support.biometricType === 'fingerprint' && 'Digital (Android)'}
              {support.biometricType === 'platform' && 'Windows Hello / Touch ID (macOS)'}
              {' — '}
              Conditional UI: {support.conditionalMediationAvailable ? 'disponivel' : 'indisponivel'}
            </p>
          </section>

          <section style={{ padding: '1.5rem', border: '1px solid #e0e0e0', borderRadius: 12 }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>
              1. Autenticar com biometria
            </h2>
            <PasskeyButton
              options={{ externalUserId: DEMO_USER_ID }}
              onSuccess={handleAuthSuccess}
              onError={handleError}
              style={{
                padding: '12px 24px',
                background: '#1a1a2e',
                color: '#fff',
                border: 'none',
                borderRadius: 10,
                fontSize: 16,
                fontWeight: 500,
                cursor: 'pointer',
                minWidth: 220
              }}
            >
              Entrar com biometria
            </PasskeyButton>
            {authResult?.success && (
              <div style={{ marginTop: '1rem', padding: '0.75rem', background: '#d4edda', borderRadius: 8 }}>
                <strong>Autenticado!</strong>
                <p style={{ margin: '0.25rem 0 0', fontSize: 13, wordBreak: 'break-all' }}>
                  userId: {authResult.externalUserId}
                </p>
                {authResult.assertionJwt && (
                  <p style={{ margin: '0.25rem 0 0', fontSize: 11, color: '#555', wordBreak: 'break-all' }}>
                    JWT: {authResult.assertionJwt.slice(0, 60)}...
                  </p>
                )}
              </div>
            )}
          </section>

          <section style={{ padding: '1.5rem', border: '1px solid #e0e0e0', borderRadius: 12 }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>
              2. Registrar nova chave biometrica
            </h2>
            <p style={{ color: '#888', fontSize: 13, marginBottom: '0.75rem' }}>
              SPEC-passkey-0004 (SWP-73): o ticket de uso único é buscado em{' '}
              <code>/api/passkey/registration-ticket</code> (backend desta demo, com a chave de
              gestão) antes de abrir a cerimônia — não usamos mais{' '}
              <code>PasskeyRegisterButton</code> sozinho porque ele não tem onde buscar o ticket
              de forma assíncrona antes do clique.
            </p>
            <button
              type="button"
              onClick={handleRegisterClick}
              disabled={registerLoading}
              aria-busy={registerLoading}
              style={{
                padding: '12px 24px',
                background: '#0d6efd',
                color: '#fff',
                border: 'none',
                borderRadius: 10,
                fontSize: 16,
                fontWeight: 500,
                cursor: 'pointer',
                minWidth: 220
              }}
            >
              {registerLoading ? 'Registrando...' : 'Registrar biometria'}
            </button>
            {registerResult?.success && (
              <div style={{ marginTop: '1rem', padding: '0.75rem', background: '#d4edda', borderRadius: 8 }}>
                <strong>Registrado!</strong>
                <p style={{ margin: '0.25rem 0 0', fontSize: 13 }}>
                  Dispositivo: {registerResult.deviceName}
                </p>
                <p style={{ margin: '0.25rem 0 0', fontSize: 13 }}>
                  credentialId: {registerResult.credentialId?.slice(0, 20)}...
                </p>
              </div>
            )}
          </section>

          {errorMsg && (
            <div style={{ padding: '0.75rem 1rem', background: '#f8d7da', border: '1px solid #f5c2c7', borderRadius: 8 }}>
              <strong>Erro:</strong> {errorMsg}
            </div>
          )}

          <section style={{ padding: '1.5rem', border: '1px solid #e0e0e0', borderRadius: 12 }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>
              3. Gerenciar dispositivos registrados
            </h2>
            <p style={{ color: '#a94442', fontSize: 13, marginBottom: '0.75rem' }}>
              <strong>Deprecated (SEC-SDK-PK-01):</strong> <code>PasskeyManager</code> envia a
              chave de gestão do projeto a partir do navegador. Mantido aqui só para
              demonstração; não copie este padrão — liste/revogue pelo seu backend. Ver
              ADR-0017 D2 e o aviso em runtime que o SDK já emite no console.
            </p>
            <button
              type="button"
              onClick={() => setShowManager(prev => !prev)}
              style={{
                padding: '10px 20px',
                background: '#6c757d',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontSize: 14,
                cursor: 'pointer',
                marginBottom: '1rem'
              }}
            >
              {showManager ? 'Ocultar' : 'Ver dispositivos'}
            </button>
            {showManager && DEMO_API_KEY && (
              <PasskeyManager
                externalUserId={DEMO_USER_ID}
                apiKey={DEMO_API_KEY}
                onRevoke={(id) => console.log('Revoked:', id)}
              />
            )}
            {showManager && !DEMO_API_KEY && (
              <p style={{ color: '#888', fontSize: 13 }}>
                Configure NEXT_PUBLIC_NPK_DEMO_API_KEY para listar credenciais.
              </p>
            )}
          </section>

        </div>
      )}

      <footer style={{ marginTop: '3rem', paddingTop: '1rem', borderTop: '1px solid #eee', color: '#aaa', fontSize: 12 }}>
        NativePasskey SDK v2.0.0 — Swepay / NativeGuard
      </footer>
    </main>
  );
}
