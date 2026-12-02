import { Pool, type PoolClient } from 'pg';

/**
 * F6 — conexao administrativa SEPARADA (A07/D11). `acolhe_admin` e NOLOGIN no
 * DDL, entao a sessao abre com um login privilegiado e assume a role por
 * transacao (SET LOCAL ROLE). Em producao, DATABASE_URL_ADMIN deve apontar para
 * um login membro de acolhe_admin; em dev local usamos o postgres do compose.
 */
const connectionString =
  process.env.DATABASE_URL_ADMIN ?? 'postgres://postgres:acolhe_local@localhost:5432/acolhe';

export const poolAdmin = new Pool({ connectionString, max: 2 });

export async function comRoleAdmin<T>(trabalho: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await poolAdmin.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE acolhe_admin');
    const resultado = await trabalho(client);
    await client.query('COMMIT');
    return resultado;
  } catch (erro) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw erro;
  } finally {
    client.release();
  }
}
