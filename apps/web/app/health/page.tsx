const API_URL =
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export const dynamic = 'force-dynamic';

type HealthResult = { ok: boolean; body: unknown };

async function consultarApi(): Promise<HealthResult> {
  try {
    const resposta = await fetch(`${API_URL}/health`, { cache: 'no-store' });
    const body: unknown = await resposta.json();
    return { ok: resposta.ok, body };
  } catch (erro) {
    return {
      ok: false,
      body: { erro: erro instanceof Error ? erro.message : 'falha ao consultar a api' }
    };
  }
}

export default async function HealthPage() {
  const { ok, body } = await consultarApi();

  return (
    <main>
      <h1>Health</h1>
      <p>
        api: {API_URL} — {ok ? 'ok' : 'indisponivel'}
      </p>
      <pre>{JSON.stringify(body, null, 2)}</pre>
    </main>
  );
}
