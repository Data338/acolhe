# ADR 0001 — Regras de negócio no banco, não na aplicação

**Status:** aceito (2026-11-27, mantido em 2026-12-02)

## Contexto

O DDL entregue ao professor já traz triggers, constraints `EXCLUDE`, RLS e funções de
domínio (elegibilidade, overbooking, transição de status, titularidade, consentimento,
leitura auditada). Reescrever essas regras em TypeScript criaria duas fontes de verdade:
a API poderia aceitar o que o banco recusa, ou divergir na mensagem de erro.

## Decisão

O banco é a única autoridade de negócio. A API valida formato de entrada (Zod), fixa a
identidade da transação (`SET LOCAL app.usuario_id`) e traduz os erros do Postgres para
HTTP. Nenhuma checagem que a trigger já impõe é duplicada em service.

## Consequências

- **Positivas:** integridade garantida mesmo fora da API (psql, seed, outro cliente);
  testes e2e exercitam as regras reais; RLS impede vazamento entre titulares por construção.
- **Negativas:** o domínio OO fica anêmico — não há pilares de POO sendo demonstrados na
  camada de aplicação (ver `docs/specs/0008-camada-de-dominio-oo.md`). Erros de negócio
  chegam como exceções do Postgres e precisam de mapeamento (`common/erros.ts`).
- **Restrição:** o DDL entregue é congelado; limitações de modelo viram pendência em
  `docs/state.md`, nunca alteração silenciosa do script.
