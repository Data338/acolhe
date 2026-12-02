# Regras essenciais

- O DDL entregue ao professor (`db/acolhe.sql`, `db/entrega/*.sql`) é **congelado**: não alterar, não criar migration, não editar view/trigger/role. Se faltar algo no banco, registre em `docs/state.md` em vez de mudar o script.
- **Regra de negócio mora no banco** (triggers, EXCLUDE, RLS, funções). O service não duplica checagem que o banco já garante: ele mapeia o erro do Postgres para HTTP (`apps/api/src/common/erros.ts`).
- A aplicação conecta como `acolhe_app`, nunca owner/superuser. Toda escrita sensível acontece dentro de transação com `set_config('app.usuario_id', '<uuid>', true)` (ver `apps/api/src/db/index.ts`).
- INSERT usa **SQL explícito nas colunas com GRANT** (o DDL concede por coluna); Drizzle é usado para SELECT e para `sql` parametrizado. Nada de concatenação de string em SQL.
- Admin (`acolhe_admin`) é NOLOGIN: ações administrativas usam a conexão separada de `apps/api/src/db/admin.ts` com `SET LOCAL ROLE`, e exigem `papel = 'ADMIN'` no token.
- Conteúdo clínico (relato e resumo) é **cifrado por coluna** com AES-256-GCM (`apps/api/src/common/cripto.ts`). Chave fora do banco (`ACOLHE_DATA_KEY`). A IA é stub local: não diagnostica, não faz triagem, não aconselha. Resumo nasce RASCUNHO e só é compartilhável após APROVADO.
- `apps/web` está **descontinuado por decisão do operador** (02/12/2026): não evoluir nem usar como referência visual.

# Ao iniciar e concluir

- Ao iniciar, leia `docs/state.md`: trabalho em andamento, próximos passos e pendências.
- Ao concluir uma tarefa, atualize `docs/state.md` e retire o que estiver resolvido.

# Antes de alterar código

- Leia `docs/arquitetura.md` (camadas e convenções) e a spec da funcionalidade em `docs/specs/`.
- Antes de mudar qualquer regra de negócio, confira a trigger/função correspondente em `db/acolhe.sql` — a fonte da verdade é o DDL, não a intuição.

# Gate obrigatório antes de fechar uma fase

```bash
docker compose up -d --wait
pnpm --filter @acolhe/shared build   # shared muda? rebuild antes do vitest (dist stale)
pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build
# smoke HTTP contra dist quando houver endpoint novo
docker compose down -v
```

Sem gate verde, a fase não está concluída. Testes e2e usam banco real do compose, com seed aleatória por execução (`apps/api/test/seed.ts`) e sem skip silencioso.

# Documentação

- Requisitos do produto: `docs/prd.md` (formato do professor) e `PLANO-ACOLHE.json`.
- Arquitetura: `docs/arquitetura.md`. Decisões: `docs/adr/`. Specs: `docs/specs/`.
- Endpoints: `docs/API.md`.
