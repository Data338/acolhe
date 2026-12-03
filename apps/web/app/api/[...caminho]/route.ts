import type { NextRequest } from 'next/server';
import { encaminharParaApi } from '@/lib/bff';

export const dynamic = 'force-dynamic';

type Contexto = { params: Promise<{ caminho: string[] }> };

async function encaminhar(requisicao: NextRequest, contexto: Contexto): Promise<Response> {
  const { caminho } = await contexto.params;
  return encaminharParaApi(requisicao, caminho, requisicao.nextUrl);
}

export { encaminhar as DELETE, encaminhar as GET, encaminhar as PATCH, encaminhar as POST, encaminhar as PUT };
