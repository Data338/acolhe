import { NextResponse } from 'next/server';

const ORIGEM_API = process.env.ACOLHE_API_URL ?? 'http://127.0.0.1:3001';

/**
 * O cookie nasce na API com Path=/auth. No browser ele precisa pertencer ao
 * BFF same-origin, por isso somente o path muda; HttpOnly/SameSite/Secure são
 * preservados exatamente como emitidos pelo backend.
 */
function cookieParaBff(cabecalho: string): string {
  return cabecalho.replace(/Path=\/auth(?=;|$)/i, 'Path=/api/auth');
}

function falhaDeRede(): NextResponse {
  return NextResponse.json(
    { message: 'Não foi possível falar com o serviço. Tente novamente.' },
    { status: 502 }
  );
}

export async function encaminharAutenticacao(
  requisicao: Request,
  acao: 'login' | 'refresh' | 'logout'
): Promise<Response> {
  const cabecalhos = new Headers({ accept: 'application/json' });
  const cookie = requisicao.headers.get('cookie');
  const agente = requisicao.headers.get('user-agent');
  if (cookie) cabecalhos.set('cookie', cookie);
  if (agente) cabecalhos.set('user-agent', agente);

  let corpo: string | undefined;
  if (acao === 'login') {
    cabecalhos.set('content-type', 'application/json');
    corpo = await requisicao.text();
  }

  try {
    const resposta = await fetch(`${ORIGEM_API}/auth/${acao}`, {
      method: 'POST',
      headers: cabecalhos,
      body: corpo,
      cache: 'no-store'
    });
    const saida = new Headers({ 'cache-control': 'no-store' });
    const tipo = resposta.headers.get('content-type');
    const setCookie = resposta.headers.get('set-cookie');
    if (tipo) saida.set('content-type', tipo);
    if (setCookie) saida.set('set-cookie', cookieParaBff(setCookie));

    return new Response(resposta.status === 204 ? null : resposta.body, {
      status: resposta.status,
      headers: saida
    });
  } catch {
    return falhaDeRede();
  }
}

export async function encaminharParaApi(
  requisicao: Request,
  caminho: string[],
  destino: URL
): Promise<Response> {
  if (caminho.some((parte) => !parte || parte === '.' || parte === '..')) {
    return NextResponse.json({ message: 'Caminho inválido.' }, { status: 400 });
  }

  const url = new URL(caminho.map(encodeURIComponent).join('/'), `${ORIGEM_API}/`);
  url.search = destino.search;

  const cabecalhos = new Headers({ accept: requisicao.headers.get('accept') ?? 'application/json' });
  const autorizacao = requisicao.headers.get('authorization');
  const tipo = requisicao.headers.get('content-type');
  if (autorizacao) cabecalhos.set('authorization', autorizacao);
  if (tipo) cabecalhos.set('content-type', tipo);

  const metodo = requisicao.method.toUpperCase();
  const corpo = metodo === 'GET' || metodo === 'HEAD' ? undefined : await requisicao.arrayBuffer();

  try {
    const resposta = await fetch(url, {
      method: metodo,
      headers: cabecalhos,
      body: corpo,
      cache: 'no-store',
      redirect: 'manual'
    });
    const saida = new Headers({ 'cache-control': 'no-store' });
    const tipoResposta = resposta.headers.get('content-type');
    if (tipoResposta) saida.set('content-type', tipoResposta);
    return new Response(resposta.status === 204 ? null : resposta.body, {
      status: resposta.status,
      headers: saida
    });
  } catch {
    return falhaDeRede();
  }
}
