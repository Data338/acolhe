# Estado atual

Atualizado em: 2026-12-02

## Em andamento

Nada.

## Pronto (gate verde em 02/12)

- F0 scaffold, F1 auth+cadastros, F2 busca+perfil, F3 agenda+agendamento,
  F4 vínculo/marcos/avaliação+teleconsentimento, F5 acompanhamento com cifra e
  leitura auditada, F6 SUS/crise/admin.
- **54 testes e2e** passando contra Postgres 16 do compose; typecheck/lint/build verdes.
- Documentação de organização escrita: AGENTS.md, arquitetura, state, API, ADRs, specs.

## Próximos passos

1. **POO (60% da nota)**: implementar a camada de domínio orientada a objetos —
   `docs/specs/0008-camada-de-dominio-oo.md`. Hoje os pilares não estão demonstrados.
2. **Git/GitHub**: repo local sem git. A AV exige código em GitHub/Gitlab **público**.
3. **Seed de demonstração** (`docs/specs/0007-seed-e-apresentacao.md`) para apresentar
   o fluxo sem cadastrar tudo na mão.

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
