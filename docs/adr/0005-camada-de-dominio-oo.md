# ADR 0005 — Camada de domínio OO sem duplicar as regras do banco

**Status:** aceito (2026-12-02)

## Contexto

O ADR 0001 concentrou as regras de negócio no Postgres (integridade fora da API), mas isso
deixou o domínio anêmico: a AV de POO cobra encapsulamento, herança, polimorfismo e abstração
(60% da nota). Reescrever as regras das triggers em TypeScript criaria duas fontes de verdade.

## Decisão

Criar `packages/domain` com artefatos OO usados de verdade pela API:

- **Value objects imutáveis** `Cpf` (formato + DV por módulo 11) e `Dinheiro` (centavos,
  operações sem ponto flutuante), com invariantes no construtor e `Object.freeze`.
- **Hierarquia abstrata** `RegistroProfissional` (`Crp`, `Crm`, `SemConselho`, `OutroConselho`)
  com `validar()` específico por subclasse, `descricao()` como template method, factory
  `criarRegistro()` e `CatalogoRegistros` iterando polimorficamente, sem `if` por conselho.
- **Abstrações injetadas** `Cifrador` e `Relogio`: o service de acompanhamento recebe
  `Cifrador` por `@Inject('CIFRADOR')`; a implementação concreta (`CifradorAesGcm`) é registrada
  só na borda do módulo. `common/cripto.ts` foi removido (fonte única no domínio).

O banco continua sendo a autoridade final: a camada OO valida entrada e isola infraestrutura,
sem reimplementar trigger.

## Consequências

- **Positivas:** os quatro pilares ficam demonstráveis em código e em teste (8 testes unitários
  novos), os 54 e2e continuam verdes, e a injeção permite dublês determinísticos.
- **Negativas:** mais um pacote para buildar antes dos testes (`pnpm --filter @acolhe/domain build`);
  validação de formato aparece em dois níveis (Zod na borda e VO no service) — aceito por serem
  responsabilidades diferentes (request vs. invariante de domínio).
