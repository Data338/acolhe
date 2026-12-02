import { defineConfig } from 'drizzle-kit';

/**
 * O DDL avaliado e a fonte de verdade (db/entrega/01..05.sql, db/acolhe.sql).
 * `drizzle-kit generate` existe apenas para diff/consulta do app, nunca para
 * aplicar migracao em cima do schema entregue.
 */
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      'postgres://acolhe_app:troque_em_producao@localhost:5432/acolhe'
  },
  verbose: true,
  strict: true
});
