# ADR 0002 — Administração com conexão e role separadas

**Status:** aceito (2026-12-02)

## Contexto

O DDL define `acolhe_admin` como **NOLOGIN** e reserva a ela as ações de moderação
(verificação de registro, moderação de avaliação, leitura de auditoria). O app comum usa
`acolhe_app`, que não tem esses privilégios. Ligar tudo na mesma role daria à API pública
acesso administrativo por construção.

## Decisão

`apps/api/src/db/admin.ts` abre um pool separado (`DATABASE_URL_ADMIN`) e, por transação,
executa `SET LOCAL ROLE acolhe_admin`. O controller exige `papel = 'ADMIN'` no JWT. As duas
barreiras são independentes: token sem papel admin → 403; conexão sem a role → erro do banco.

## Consequências

- **Positivas:** privilégio mínimo por caminho; admin não lê relato nem resumo de paciente
  (o GRANT do DDL não cobre isso); auditável e compatível com o DDL congelado.
- **Negativas:** exige configurar um login com membership em `acolhe_admin` em produção
  (em dev local usamos o `postgres` do compose). Duas credenciais para operar.
