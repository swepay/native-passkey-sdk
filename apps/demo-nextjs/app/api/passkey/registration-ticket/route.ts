// apps/demo-nextjs/app/api/passkey/registration-ticket/route.ts
//
// SPEC-passkey-0004 (Fase 1, SWP-73) — exemplo mínimo do "backend do cliente" que todo
// integrador precisa ter a partir desta versão do SDK. Roda só no servidor: lê a chave de
// gestão de uma variável de ambiente SEM o prefixo `NEXT_PUBLIC_`, então ela nunca chega ao
// navegador (ADR-0017 D2). O navegador chama esta rota (mesma origem, sem a chave); esta rota
// chama o backend Passkey com a chave e devolve só o `ticketId` de uso único ao navegador.
import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL = process.env.NPK_API_URL ?? 'https://api-passkey.swepay.com.br/passkey';
const PROJECT_ID = process.env.NPK_PROJECT_ID;
const MANAGEMENT_API_KEY = process.env.NPK_MANAGEMENT_API_KEY;

export async function POST(request: NextRequest): Promise<NextResponse> {
  const { externalUserId } = await request.json() as { externalUserId?: string };
  if (!externalUserId) {
    return NextResponse.json({ error: 'missing_external_user_id' }, { status: 400 });
  }
  if (!PROJECT_ID || !MANAGEMENT_API_KEY) {
    return NextResponse.json({ error: 'ticket_issuer_not_configured' }, { status: 500 });
  }

  // Em produção, resolva `externalUserId` da sessão já autenticada do seu próprio usuário —
  // nunca aceite um `externalUserId` arbitrário vindo do corpo sem checar a sessão primeiro;
  // senão esta rota reintroduz a mesma falha de prova de controle que o ticket corrige (SWP-73).
  const res = await fetch(
    `${API_BASE_URL}/v1/projects/${PROJECT_ID}/passkey/registration-tickets`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-NativePasskey-ApiKey': MANAGEMENT_API_KEY
      },
      body: JSON.stringify({ externalUserId })
    }
  );

  if (!res.ok) {
    return NextResponse.json({ error: 'ticket_issuance_failed' }, { status: 502 });
  }

  const { ticketId, expiresInSeconds } = await res.json() as { ticketId: string; expiresInSeconds: number };
  return NextResponse.json({ ticketId, expiresInSeconds });
}
