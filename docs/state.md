# Estado atual

Atualizado em: 2026-12-02

## Em andamento

Nada.

## Pronto (gate verde em 02/12)

- F0 scaffold, F1 auth+cadastros, F2 busca+perfil, F3 agenda+agendamento,
  F4 vínculo/marcos/avaliação+teleconsentimento, F5 acompanhamento com cifra e
  leitura auditada, F6 SUS/crise/admin.
- **62 testes** passando (54 e2e contra Postgres 16 + 8 unitários de `packages/domain`);
  typecheck/lint/build verdes nos 4 pacotes.
- Documentação de organização escrita: AGENTS.md, arquitetura, state, API, ADRs, specs.
- **POO (spec 0008) implementado**: `packages/domain` com VOs imutáveis (`Cpf`, `Dinheiro`),
  hierarquia abstrata `RegistroProfissional` + factory + catálogo polimórfico, e abstrações
  `Cifrador`/`Relogio` injetadas (ADR 0005). Integrado em `cadastros.service.ts` e
  `acompanhamento.service.ts`; `common/cripto.ts` removido.

- **GitHub público**: https://github.com/Data338/acolhe (requisito da AV).
- **Seed de demonstração** (`pnpm seed:demo`, spec 0007): 3 profissionais verificados,
  1 pendente, clínica + CAPS com CNES, ofertas, agenda com 195 slots, 3 sessões realizadas,
  3 avaliações aprovadas (média 4,67) e 1 pendente. Idempotente; roteiro em
  `docs/APRESENTACAO.md`.

## Próximos passos

1. Nada obrigatório para a AV. Restante é evolução de produto (deploy, front novo, seed CNES real).

## Pendências

- Agendamento ONLINE não aparece na UI: precisa do aceite de teleatendimento no front
  (endpoint `POST /consentimentos/teleatendimento` já existe).
- `GET /clinica/:id` não retorna profissionais vinculados, convênios nem CNES na resposta
  (o diretório SUS já expõe CNES por `/sus/estabelecimentos`).
- `apps/web` descontinuado pelo operador em 02/12/2026: decidir se haverá front novo,
  PWA ou apenas demonstração por API.
- IA do resumo é stub local (decisão A03 do plano). Integração OpenAI-compatible só com
  aval do operador e revisão de escopo (IA não diagnostica nem aconselha).
- DDL congelado não modela `usuario` próprio do menor nem CPF/nome do responsável em
  `responsavel_legal`: o consentimento do menor fica com `representado_usuario_id` nulo.
- Recuperação de senha não implementada (fora do escopo do PRD entregue).
