# Estado atual

Atualizado em: 2026-12-03

## Em andamento

- **F8 — front novo** (spec `docs/specs/0009-front-end.md`, em decisão do operador): reescrita das
  12 telas do PRD §9, BFF same-origin para a sessão, design system próprio e `packages/front-core`
  para demonstrar POO no front. O `apps/web` anterior foi encerrado pelo operador (02/12) por
  veredito visual e de integração ("feio, layout sem sentido, integração mal feita, gosto errado");
  o diagnóstico item a item está na spec §1 e é a lista do que não pode voltar.
- **F8 — continuação por jornada do paciente.** Home, `/busca`, `/confiavel`, `/crise`, `/entrar`,
  `/profissional/[id]` e `/agendar` estão funcionais. O fluxo ONLINE foi validado no Chrome:
  perfil → horário → login com retorno → aceite vigente → reserva `SOLICITADO`; a reserva de teste
  foi cancelada. O painel do paciente continua pendente; a confirmação fica na própria tela em vez
  de criar link para uma rota inexistente.

## Pronto (gate verde em 03/12)

- F0 scaffold, F1 auth+cadastros, F2 busca+perfil, F3 agenda+agendamento,
  F4 vínculo/marcos/avaliação+teleconsentimento, F5 acompanhamento com cifra e
  leitura auditada, F6 SUS/crise/admin.
- **71 testes** passando (55 e2e contra Postgres 16 + 8 unitários de `packages/domain` + 8 de
  `apps/web`); typecheck/lint/build verdes nos 4 pacotes.
- **F8.1 — fundação do front**: tokens e fontes locais, shell, BFF same-origin, access token só em
  memória, refresh compartilhado com um retry, split `@acolhe/domain/browser` e testes do cliente
  HTTP. Smoke real validou opções, login, refresh com rotação, rota protegida e logout pelo BFF.
- `GET /busca/opcoes` implementado somente com SELECT nas views públicas, com teste e2e e contrato
  em `@acolhe/shared`. O comando `pnpm dev` da API passa pelo `tsc`: o `tsx` anterior não emitia
  metadata dos decorators e deixava os services `undefined` na demonstração.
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

1. Painel do paciente com próximas consultas, histórico, vínculos e consentimentos; depois ligar
   a confirmação do agendamento e o sucesso do login ao painel.
2. Perfil da clínica e lacunas de API sem tocar no DDL: profissionais/convênios/CNES/endereço e
   busca por convênio/UF/raio (`endereco.lat/lng` existe).
3. Cadastro do paciente e `packages/front-core` com os pilares de POO e testes.

## Pendências

- Agendamento ONLINE não aparece na UI: precisa do aceite de teleatendimento no front
  (endpoint `POST /consentimentos/teleatendimento` já existe).
- `GET /clinica/:id` não retorna profissionais vinculados, convênios nem CNES na resposta
  (o diretório SUS já expõe CNES por `/sus/estabelecimentos`) — planejado na spec 0009 §3.5,
  resolvido por SELECT nas tabelas existentes, sem alterar o DDL.
- CORS da API está em wildcard (`apps/api/src/main.ts:11`) e o refresh cookie é `SameSite=Strict`
  (`apps/api/src/common/cookies.ts:31`): o front novo usa BFF same-origin (spec 0009 §3.2) para não
  afrouxar a segurança do backend.
- IA do resumo é stub local (decisão A03 do plano). Integração OpenAI-compatible só com
  aval do operador e revisão de escopo (IA não diagnostica nem aconselha).
- DDL congelado não modela `usuario` próprio do menor nem CPF/nome do responsável em
  `responsavel_legal`: o consentimento do menor fica com `representado_usuario_id` nulo.
- Recuperação de senha não implementada (fora do escopo do PRD entregue).
