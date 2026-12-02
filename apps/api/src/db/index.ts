import { sql } from 'drizzle-orm';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

/**
 * A aplicacao conecta como acolhe_app (nunca owner/superuser) e define a
 * identidade por transacao com SET LOCAL app.usuario_id (db/LEIA-ME.txt).
 */
const connectionString =
  process.env.DATABASE_URL ??
  'postgres://acolhe_app:troque_em_producao@localhost:5432/acolhe';

export const pool = new Pool({ connectionString, max: 10 });

export const db = drizzle(pool, { schema });

export { schema };

export type Transacao = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Abre transacao e fixa a identidade usada pelas policies de RLS.
 * `set_config(..., true)` e local a transacao: nao vaza para outra request
 * que reuse a mesma conexao do pool.
 */
export async function comIdentidade<T>(
  usuarioId: string,
  trabalho: (tx: Transacao) => Promise<T>
): Promise<T> {
  return db.transaction(async (tx) => {
    await definirIdentidade(tx, usuarioId);
    return trabalho(tx);
  });
}

export async function definirIdentidade(
  executor: Pick<Transacao, 'execute'>,
  usuarioId: string
): Promise<void> {
  await executor.execute(sql`select set_config('app.usuario_id', ${usuarioId}, true)`);
}

/** Ping usado por diagnostico/health; nunca derruba o processo em falha. */
export async function pingDatabase(): Promise<boolean> {
  try {
    await pool.query('select 1');
    return true;
  } catch {
    return false;
  }
}

export async function fecharPool(): Promise<void> {
  await pool.end();
}
