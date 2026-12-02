# Acolhe

Plataforma que conecta pacientes a profissionais e serviços de saúde mental no Brasil, com
acompanhamento longitudinal documentado entre consultas. Projeto de AV (Cesmac, 2026.2).

## O que já funciona

Cadastro e login com refresh rotacionado, busca de profissionais verificados com filtros,
perfil público sem dado sensível, agenda com bloqueios, agendamento presencial e online com
anti-overbooking no banco, vínculo e avaliação anônima por marco, acompanhamento com conteúdo
cifrado e compartilhamento revogável com leitura auditada, diretório SUS com CNES, página de
crise sem login e admin com verificação/moderção/auditoria.

**62 testes** (54 e2e contra Postgres real + 8 unitários de domínio); typecheck, lint e build
verdes (02/12/2026). Pilares de POO demonstrados em `packages/domain` (ver `docs/adr/0005`).

## Rodar local

Pré-requisitos: Node 22+, pnpm 11, Docker com compose (SELinux já tratado no mount `:z`).

```bash
pnpm install
docker compose up -d --wait   # Postgres 16 com as 30 tabelas do db/acolhe.sql
pnpm seed:demo                # dados de demonstração (senha Demo12345, só local)
pnpm dev                      # API em :3001 e web em :3000 (web descontinuado)
```

A API responde em `http://localhost:3001/health`. O banco sobe **vazio**: profissional só
aparece na busca depois de verificado pelo admin (ver `docs/specs/0007-seed-e-apresentacao.md`).

## Gate de qualidade

```bash
pnpm --filter @acolhe/shared build
pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build
docker compose down -v
```

## Estrutura

```
apps/api            NestJS + Fastify + Drizzle (controllers/services por domínio)
apps/web            Next 16 — DESCONTINUADO pelo operador em 02/12/2026
packages/shared     enums do DDL + schemas Zod
packages/domain     pilares de POO: VOs, hierarquia de registro, abstrações (Cifrador/Relogio)
db/                 acolhe.sql e entrega/01..05.sql (CONGELADOS)
docs/               prd, arquitetura, state, API, adr/, specs/
```

## Documentação

| Documento | Conteúdo |
|---|---|
| `AGENTS.md` | regras do projeto e gate obrigatório |
| `docs/state.md` | o que está pronto, próximos passos e pendências |
| `docs/arquitetura.md` | camadas, convenções e mapa de módulos |
| `docs/API.md` | todos os endpoints com auth e regra |
| `docs/prd.md` (+ `.pdf`) | PRD no formato do professor (entregue) |
| `docs/adr/` | decisões: regras no banco, admin separado, cifra, refresh |
| `docs/specs/` | specs do que falta desenvolver |
| `entrega/ENTREGA-BANCO.md` (+ `.pdf`) | entrega de Banco de Dados (27/11/2026) |

## Decisões que não mudam

- Paciente não paga a plataforma; monetização B2B, sem comissão por sessão.
- IA não diagnostica, não faz triagem e não aconselha; resumo nasce RASCUNHO (stub local).
- Marketplace não guarda prontuário nem evolução de sessão.
- SUS é diretório read-only; não há reserva de vaga.
- Avaliação só por estrelas anônimas, em marcos, sem texto público e sem ranking.
- Dado sensível cifrado por coluna; chaves fora do banco.
- RLS por titular; `acolhe_app` não é owner e não tem `BYPASSRLS`.
- **O DDL entregue ao professor é congelado.**

## Uso de IA

Desenvolvido com agentes (Kedr/OpenCode). Domínio levantado em `DOSSIE-SAUDE-MENTAL-BR.md`,
prompts documentados em `docs/prd.md` (Apêndice A) e `entrega/ENTREGA-BANCO.md` (seção 7).
