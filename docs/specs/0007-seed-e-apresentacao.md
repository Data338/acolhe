# Spec 0007 — Seed de demonstração e roteiro de apresentação

**Status:** implementado em 2026-12-02 · **Fase:** F7 · **Peso na AV:** apresentação (10%)

## Objetivo

Subir o sistema com dados plausíveis em um comando, para demonstrar o fluxo completo sem
cadastrar tudo manualmente, e ter um roteiro curto de apresentação.

## Escopo

1. `apps/api/test/seed-demo.ts` (ou `scripts/seed-demo.mjs`) executável com `pnpm seed:demo`:
   - 3 profissionais **verificados** (psicólogo CRP, psiquiatra CRM+RQE, terapeuta ocupacional);
   - 1 profissional `NAO_VERIFICADO` (para mostrar a fila do admin);
   - 1 clínica privada com endereço/IBGE e 1 CAPS público com CNES;
   - ofertas PRESENCIAL e ONLINE com preços distintos, operadora/plano/rede credenciada;
   - horários recorrentes nos próximos dias e 1 bloqueio;
   - 1 paciente adulto + 1 paciente menor com responsável;
   - 1 admin (`papel = ADMIN`);
   - 3 agendamentos passados REALIZADO (vínculo + marcos) e avaliações APROVADO/PENDENTE.
2. Senhas de demo fixas apenas para ambiente local, documentadas no README da seed.
3. `docs/APRESENTACAO.md`: roteiro de 5 minutos cobrindo paciente, profissional e admin.

## Critérios de aceite

- `docker compose up -d --wait && pnpm seed:demo` termina sem erro em banco vazio.
- `GET /busca/profissionais` retorna os 3 verificados e **não** retorna o não verificado.
- `GET /agenda/disponibilidade` retorna slots para o psicólogo.
- Execução duplicada não quebra (idempotente ou reset explícito com `down -v`).

## Fora de escopo

Deploy em produção, dados reais de pessoas, qualquer alteração do DDL congelado.
