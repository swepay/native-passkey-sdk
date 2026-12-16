// packages/core/src/types.ts

export interface NativePasskeyConfig {
  /** projectId do NativePasskey (ex: "proj_abc123") */
  projectId: string;
  /** URL base da API. Default: "https://api-passkey.swepay.com.br/passkey" */
  apiBaseUrl?: string;
}

// ── Registro ──────────────────────────────────────────────────────────────────

export interface RegisterPasskeyOptions {
  externalUserId: string;
  userDisplayName: string;
  /** Label do dispositivo (ex: "iPhone 16 Pro") */
  deviceName: string;
  /**
   * Ticket de registro de uso único (SPEC-passkey-0004, ADR-0017 D1). Obtido pelo **backend do
   * cliente** — nunca pelo navegador — chamando `POST /v1/projects/{projectId}/passkey/
   * registration-tickets` com a chave de gestão do projeto (`X-NativePasskey-ApiKey`), e
   * repassado ao navegador pelo canal de sessão que o cliente já usa com o próprio usuário.
   * Enviado como `ticketId` em `register/begin`.
   *
   * Obrigatório quando o projeto está em `RegistrationMode.TicketRequired` (padrão para
   * projetos novos a partir desta versão); opcional só em projetos explicitamente mantidos em
   * `Open` (legado, com data de fim). Omitir contra um projeto `TicketRequired` resulta em
   * `PasskeyErrorCode.registration_ticket_required`. Ver guia de migração no README.
   */
  ticket?: string;
}

export interface RegisterResult {
  success: boolean;
  credentialId?: string;
  deviceName?: string;
  registeredAt?: string;
  error?: PasskeyError;
}

// ── Recuperação por asserção biométrica (SPEC-passkey-0002) ────────────────────

export interface RegisterWithRecoveryAssertionOptions {
  /**
   * JWS compacto opaco emitido pelo Native Biometrics SDK (`@swepay/biometrics-react`,
   * `useFaceVerification` com `purpose: 'recovery'`). O Passly SDK nunca decodifica nem
   * persiste este valor — só o repassa ao backend (ADR-0003: nenhum produto depende do
   * código de outro; aqui a integração é só "a string").
   */
  assertion: string;
  /** Label do novo dispositivo (ex: "iPhone 16 Pro recuperado") */
  deviceName: string;
}

// ── Autenticação ──────────────────────────────────────────────────────────────

export interface AuthenticateOptions {
  /** Omitir = discoverable credential flow (passkey puro, sem digitar usuário) */
  externalUserId?: string;
}

export interface AuthenticateResult {
  success: boolean;
  /**
   * JWT ES256 assinado com a chave do projeto.
   * Enviar ao backend do cliente para validar via JWKS e criar sessão.
   */
  assertionJwt?: string;
  externalUserId?: string;
  error?: PasskeyError;
}

// ── Credenciais ───────────────────────────────────────────────────────────────

export interface PasskeyCredential {
  credentialId: string;
  deviceName: string;
  createdAt: string;
  lastUsedAt?: string;
  aaguid: string;
  transports: string[];
  isActive: boolean;
}

// ── Suporte de dispositivo ────────────────────────────────────────────────────

export interface PasskeySupport {
  /** false = não renderizar botão de biometria */
  available: boolean;
  /** Chrome 108+ / Safari 16.4+: autofill passkey (Conditional UI) */
  conditionalMediationAvailable: boolean;
  /** Tipo de biometria predominante no dispositivo */
  biometricType: 'face' | 'fingerprint' | 'platform' | 'none';
}

// ── Erros ─────────────────────────────────────────────────────────────────────

export type PasskeyErrorCode =
  | 'user_cancelled'
  | 'invalid_request'
  | 'invalid_client_data_json'
  | 'challenge_expired'
  | 'challenge_mismatch'
  | 'origin_not_allowed'
  | 'rp_id_hash_mismatch'
  | 'user_not_verified'
  | 'signature_verification_failed'
  | 'sign_count_replay_attack_detected'
  | 'credential_not_found_or_revoked'
  | 'credential_already_registered'
  | 'project_not_found'
  | 'network_error'
  // SPEC-passkey-0002 — RFC 9457 problem+json types under
  // https://errors.swepay.com.br/passly/biometric-recovery/*, mapeados a partir do slug final
  // do campo `type` (ver `mapProblemTypeToErrorCode` em client.ts).
  | 'biometric_recovery_disabled'
  | 'invalid_biometric_assertion'
  | 'expired_biometric_assertion'
  | 'replayed_biometric_assertion'
  | 'biometric_purpose_mismatch'
  | 'unknown_biometric_user'
  | 'invalid_recovery_grant'
  // SPEC-passkey-0004 (Fase 1, SWP-73) — ticket de registro de uso único, RFC 9457 problem+json
  // sob https://errors.swepay.com.br/passly/registration/*, mesmo mapeamento genérico de
  // `problemTypeToErrorCode` em client.ts.
  | 'registration_ticket_required'
  | 'invalid_registration_ticket'
  | 'unknown_error';

export class PasskeyError extends Error {
  constructor(
    public readonly code: PasskeyErrorCode,
    message?: string
  ) {
    super(message ?? code);
    this.name = 'PasskeyError';
  }
}

// ── DTOs internos da API (não exportados na public API) ───────────────────────

export interface BeginRegistrationResponse {
  challengeId: string;
  challengeBase64Url: string;
  rpId: string;
  rpName: string;
  userIdBase64Url: string;
  userDisplayName: string;
  pubKeyCredParams: number[];
  excludeCredentials: Array<{ credentialIdBase64Url: string; transports: string[] }>;
}

export interface BeginAuthResponse {
  challengeId: string;
  challengeBase64Url: string;
  rpId: string;
  allowCredentials?: Array<{ credentialIdBase64Url: string; transports: string[] }>;
}

/** Resposta de `POST .../passkey/recovery/biometric/registration-options` (SPEC-passkey-0002). */
export interface BeginBiometricRecoveryRegistrationResponse {
  recoveryGrantId: string;
  expiresInSeconds: number;
  challengeId: string;
  challengeBase64Url: string;
  rpId: string;
  rpName: string;
  /** Bytes UTF-8 do `externalUserId` resolvido pelo backend a partir da asserção, em base64url. */
  userIdBase64Url: string;
  /** Igual ao `externalUserId` decodificado de `userIdBase64Url` — não há nome de exibição próprio neste fluxo. */
  userDisplayName: string;
  pubKeyCredParams: number[];
  excludeCredentials: Array<{ credentialIdBase64Url: string; transports: string[] }>;
}

/** Corpo `application/problem+json` (RFC 9457) — GS-04, novos endpoints/erros do ecossistema. */
export interface ProblemDetailsBody {
  type: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  traceId?: string;
}
