# Spec 0008 — Camada de domínio orientada a objetos (pilares de POO)

**Status:** implementado em 2026-12-02 (62 testes verdes, ADR 0005) · **Peso na AV:** 60%

## Diagnóstico

O backend atual é *database-centric* (ADR 0001): as regras vivem no Postgres. Funciona e está
testado, mas **não demonstra herança, polimorfismo, encapsulamento e abstração**, que são o
maior peso da avaliação. A camada abaixo demonstra os pilares **sem duplicar** as regras que
já pertencem ao banco.

## Escopo — novo pacote `packages/domain`

### 1. Encapsulamento (value objects imutáveis)

- `Cpf`: valida 11 dígitos e dígitos verificadores no construtor; expõe `formatado()`.
- `Dinheiro`: guarda centavos (inteiro), `formatar()` em BRL, `somar()`, `comparar()`.
- Invariantes no construtor; sem setters; erro de domínio tipado (`ErroDominio`).

### 2. Herança (hierarquia de registro profissional)

Classe abstrata `RegistroProfissional` com estado protegido e métodos abstratos:

```ts
abstract class RegistroProfissional {
  constructor(protected readonly numero: string | null, protected readonly uf: string | null) {}
  abstract conselho(): 'CRP' | 'CRM' | 'NENHUM';
  abstract validar(): void;                 // regra diferente por subclasse
  descricao(): string { return `${this.conselho()} ${this.numero}/${this.uf}`; }
}
class Crp extends RegistroProfissional { /* NN/NNNNN, UF obrigatória */ }
class Crm extends RegistroProfissional { /* 4–6 dígitos + RQE para psiquiatria */ }
class SemConselho extends RegistroProfissional { /* rejeita numero/uf/rqe */ }
```

### 3. Polimorfismo

Coleção `RegistroProfissional[]` processada por `validar()`/`descricao()` **sem `if` por tipo**,
no fluxo de cadastro e na montagem do perfil público — o mesmo padrão dos exercícios da AV
(`Veiculo`, `Conta`, `ItemBiblioteca`).

### 4. Abstração e inversão de dependência

- `Cifrador` (interface) com `CifradorAesGcm` (implementação atual) e `CifradorDeTeste` (dublê).
- `Relogio` (interface) com `RelogioSistema` e `RelogioFixo` para testes determinísticos.
- Services passam a receber as abstrações por injeção, não instâncias concretas.

## Integração (para não virar código decorativo)

- `cadastros.service.ts` usa a hierarquia de registro para validar a entrada antes do INSERT
  (o banco continua sendo a autoridade final — ADR 0001).
- `acompanhamento.service.ts` recebe `Cifrador` por injeção.
- Testes unitários novos em `packages/domain/test` provando cada pilar + os 54 e2e atuais verdes.

## Critérios de aceite

1. Classe abstrata não pode ser instanciada; subclasses têm comportamentos distintos testados.
2. Nenhum `if (tipoConselho === ...)` no caminho de validação: decisão por polimorfismo.
3. Value objects imutáveis com invariantes testadas (CPF inválido rejeitado).
4. `Cifrador` injetável: teste unitário de acompanhamento roda com dublê, sem chave real.
5. `pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build` verdes.
6. `docs/adr/0005-camada-de-dominio-oo.md` explicando a convivência com o ADR 0001.

## Fora de escopo

Reescrever triggers em TypeScript, trocar o banco, reintroduzir `apps/web`, ORM novo.
