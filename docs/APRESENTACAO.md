# Roteiro de apresentação (5 minutos)

Preparo (em dois terminais, depois de `pnpm -r build`):

```bash
docker compose up -d --wait && sleep 2
pnpm seed:demo
pnpm --filter @acolhe/api start
pnpm --filter @acolhe/web start   # outro terminal
```

Front em **http://localhost:3000** e API em `http://localhost:3001`.
Conta da demonstração: **demo.paciente@acolhe.test** · senha **Demo12345**.

## 1. Jornada do paciente no front (2 min)

- Abrir `http://localhost:3000`: busca com opções reais do banco e acesso a CVV/SUS.
- Clicar **Psicólogo** → **Dra. Helena Duarte**: registro, ofertas e avaliação 4,67.
- Escolher um horário **ONLINE** → **Entrar para continuar** → usar a conta demo.
- O login retorna ao mesmo horário; mostrar o aceite de teleatendimento e clicar **Confirmar horário**.
- Resultado esperado: **“Horário reservado”**, status `SOLICITADO`, preço copiado da oferta pelo
  servidor. Não repetir a reserva ao vivo: o banco impede overbooking e os testes já cobrem isso.

**Escopo honesto:** ainda não abrir `/painel`, `/cadastro`, `/clinica`, `/painel-profissional`,
`/acompanhamento` ou `/admin`: essas telas estão fora desta entrega parcial. Se perguntarem, dizer
que a jornada do paciente foi priorizada; os endpoints de profissional/admin podem ser mostrados
pela API abaixo, sem improvisar tela inexistente.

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
- **Testes**: `pnpm -r test` → **71 testes** (55 e2e no Postgres real + 8 unitários de domínio +
  8 do front). O fluxo ONLINE também foi verificado no Chrome, com login e retorno ao horário.
