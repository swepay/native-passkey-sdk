// packages/react/src/server/PasskeyVerifier.test.ts
import { faker } from '@faker-js/faker';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const createRemoteJWKSetMock = vi.fn();
const jwtVerifyMock = vi.fn();

vi.mock('jose', () => ({
  createRemoteJWKSet: (url: URL, options: unknown) => {
    createRemoteJWKSetMock(url, options);
    return vi.fn();
  },
  jwtVerify: (...args: unknown[]) => jwtVerifyMock(...args)
}));

const { PasskeyVerifier } = await import('./PasskeyVerifier');

function projectId(): string {
  return `proj_${faker.string.alphanumeric(12)}`;
}

describe('PasskeyVerifier', () => {
  beforeEach(() => {
    createRemoteJWKSetMock.mockClear();
    jwtVerifyMock.mockClear();
  });

  describe('constructor', () => {
    it('busca o JWKS no host padrão sob o base path /passkey quando apiBaseUrl não é informado', () => {
      const id = projectId();

      new PasskeyVerifier({ projectId: id, audience: faker.internet.url() });

      expect(createRemoteJWKSetMock).toHaveBeenCalledWith(
        new URL(`https://api-passkey.swepay.com.br/passkey/v1/projects/${id}/.well-known/jwks.json`),
        expect.anything()
      );
    });

    it('usa apiBaseUrl customizado exatamente como informado, sem acrescentar /passkey', () => {
      const id = projectId();

      new PasskeyVerifier({
        projectId: id,
        apiBaseUrl: 'https://api-passkey-hml.swepay.com.br',
        audience: faker.internet.url()
      });

      expect(createRemoteJWKSetMock).toHaveBeenCalledWith(
        new URL(`https://api-passkey-hml.swepay.com.br/v1/projects/${id}/.well-known/jwks.json`),
        expect.anything()
      );
    });
  });

  describe('verify', () => {
    it('valid: true e devolve externalUserId e claims quando o usuário foi verificado', async () => {
      const sub = faker.string.uuid();
      const claims = { sub, npk_cred_id: faker.string.alphanumeric(24), npk_project: projectId(), npk_auth_method: 'webauthn' as const, npk_user_verified: true, npk_aaguid: faker.string.uuid() };
      jwtVerifyMock.mockResolvedValueOnce({ payload: claims });
      const verifier = new PasskeyVerifier({ projectId: projectId(), audience: faker.internet.url() });

      const result = await verifier.verify(faker.string.alphanumeric(40));

      expect(result).toEqual({ valid: true, externalUserId: sub, claims });
    });

    it('valid: false com user_not_verified quando npk_user_verified é false', async () => {
      jwtVerifyMock.mockResolvedValueOnce({
        payload: { sub: faker.string.uuid(), npk_user_verified: false }
      });
      const verifier = new PasskeyVerifier({ projectId: projectId(), audience: faker.internet.url() });

      const result = await verifier.verify(faker.string.alphanumeric(40));

      expect(result).toEqual({ valid: false, error: 'user_not_verified' });
    });

    it('valid: false com a mensagem do erro quando jwtVerify rejeita', async () => {
      const message = faker.lorem.sentence();
      jwtVerifyMock.mockRejectedValueOnce(new Error(message));
      const verifier = new PasskeyVerifier({ projectId: projectId(), audience: faker.internet.url() });

      const result = await verifier.verify(faker.string.alphanumeric(40));

      expect(result).toEqual({ valid: false, error: message });
    });

    it('valid: false com jwt_verification_failed quando a rejeição não é um Error', async () => {
      jwtVerifyMock.mockRejectedValueOnce('boom');
      const verifier = new PasskeyVerifier({ projectId: projectId(), audience: faker.internet.url() });

      const result = await verifier.verify(faker.string.alphanumeric(40));

      expect(result).toEqual({ valid: false, error: 'jwt_verification_failed' });
    });
  });
});
