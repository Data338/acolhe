# Roteiro de apresentação (5 minutos)

Preparo:

```bash
pnpm install
docker compose up -d --wait && sleep 2
pnpm seed:demo
pnpm --filter @acolhe/api start   # dist já buildado (pnpm -r build)
```

Senha de todas as contas demo: **Demo12345**. A API responde em `http://localhost:3001`.

## 1. Paciente (1 min)

- `GET /busca/profissionais?especialidade=Psicologia` → 3 profissionais **verificados**; o
  `demo.pendente` **não aparece** (regra de elegibilidade na view).
- `GET /profissional/<id-da-psicologa>` → registro, ofertas, avaliação média 4,67 (só com 3+).
- Login `demo.paciente@acolhe.test` → `POST /agendamentos` com um slot de
  `GET /agenda/disponibilidade?profissionalId=...` → 201, status `SOLICITADO`.
- Repetir o mesmo slot → **400/409** (EXCLUDE anti-overbooking no banco).

## 2. Profissional (1 min)

- Login `demo.psicologa@acolhe.test` → `GET /agendamentos` → `POST /agendamentos/:id/status`
  com `CONFIRMADO`. Tentar a mesma ação com o token do paciente → **400** (só o profissional).
- `POST /agenda/excecoes` → o slot some de `/agenda/disponibilidade`.

## 3. Acompanhamento e privacidade (1 min)

- `POST /acompanhamento/interacoes` com um relato → `POST .../resumos` → resumo **RASCUNHO**
  (`stub-local`, sem inferência clínica).
- `POST /acompanhamento/resumos/:id/status` APROVADO → `POST .../compartilhar`.
- `GET /acompanhamento/profissional/resumos/:id` com o token da psicóloga → conteúdo decifrado
  **com registro em `audit_log`**.
- `POST /acompanhamento/compartilhamentos/:id/revogar` → nova leitura → **400 (falha fechada)**.

## 4. Admin (1 min)

- Login `demo.admin@acolhe.test` → `GET /admin/registros?status=NAO_VERIFICADO` → verificar o
  registro do `demo.pendente` → ele passa a aparecer na busca.
- `GET /admin/avaliacoes?status=PENDENTE` → moderar; `GET /admin/auditoria` → trilha imutável.

## 5. SUS e crise (30 s)

- `GET /sus/caps?uf=AL` → CAPS com CNES, read-only.
- `GET /crise/orientacoes` → CVV 188 e SAMU 192, sem login e sem depender do banco.

## Fecho (30 s)

- **POO**: mostrar `packages/domain/src/registro/registro-profissional.ts` (classe abstrata +
  subclasses + factory) e `CatalogoRegistros` iterando sem `if` por conselho; value objects
  `Cpf`/`Dinheiro`; `Cifrador` injetado por abstração.
- **Testes**: `pnpm -r test` → 62 testes (54 e2e no Postgres real + 8 unitários de domínio).
