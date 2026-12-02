# Arquitetura

Monorepo pnpm com três pacotes. A regra central: **o Postgres é a autoridade de negócio**; a API é uma camada fina de validação de entrada, identidade e tradução de erros.

## Pacotes

| Pacote | Papel |
|---|---|
| `packages/shared` | Enums espelhados do DDL e schemas Zod usados na borda (API e, quando existir, front). |
| `apps/api` | NestJS 12 + Fastify + Drizzle/`pg`. Controllers, services, guards, helpers. |
| `apps/web` | Next 16 scaffold + telas escritas em 01/12. **Descontinuado pelo operador** — não é referência. |
| `db/` | `acolhe.sql` (script único), `entrega/01..05.sql`, `LEIA-ME.txt`. Congelado. |

## Fluxo de uma requisição

```
HTTP → Controller (valida com Zod do shared)
     → GuardAutenticado (JWT HS256, sub = usuario.id)
     → Service (comIdentidade: BEGIN + SET LOCAL app.usuario_id)
     → SQL explícito / Drizzle → triggers, EXCLUDE, RLS, funções do DDL
     → erro Postgres → traduzirErroBanco → 400/403/404/409
```

## Convenções por camada

**Controllers (`apps/api/src/modules/<dominio>/<dominio>.controller.ts`)**
- Só recebem a requisição, validam com `validarCorpo(schema, corpo)` e chamam o service.
- Não contêm SQL nem regra de negócio. Rotas autenticadas usam `@UseGuards(GuardAutenticado)` e `@UsuarioAtual()`.
- `POST` de transição de estado usa `@HttpCode(200)` (não cria recurso).

**Services (`<dominio>.service.ts`)**
- Encapsulam transações via `comIdentidade(usuarioId, tx => ...)`.
- SQL explícito nas colunas com GRANT; funções do DDL (`fn_criar_usuario`, `fn_current_paciente`, `fn_ler_resumo_autorizado`, `fn_admin_*`) são o caminho previsto.
- Não duplicam regra que a trigger já impõe: elegibilidade, overbooking, transição de status, titularidade, consentimento, avaliação por marco.

**Banco (`apps/api/src/db/`)**
- `index.ts`: pool de `acolhe_app`, `comIdentidade`, `definirIdentidade`, `pingDatabase`.
- `admin.ts`: pool separado para admin com `SET LOCAL ROLE acolhe_admin` por transação.
- `schema.ts`: Drizzle espelha apenas as tabelas usadas em F1 (demais ficam em comentário `// F2+`).

**Criptografia (`apps/api/src/common/cripto.ts`)**
- AES-256-GCM, formato `iv(12) | tag(16) | dados`, `key_version = 1`.
- Usada em `interacao_ia.texto_cifrado` e `resumo_gerado.conteudo_cifrado`.

## Módulos

| Módulo | Rotas principais | Regra de negócio que o banco garante |
|---|---|---|
| `auth` | login, refresh, logout | `fn_autenticar`, `sessao` com hash/rotação/reuso |
| `cadastros` | `POST /paciente`, `POST /profissional` | `fn_criar_usuario`, conselho compatível, menor + responsável |
| `busca` | `GET /busca/profissionais`, `GET /busca/clinicas` | `vw_profissional_publico`, `vw_oferta_publica` |
| `perfis` | `GET /profissional/:id`, `GET /clinica/:id` | views públicas (sem CPF/e-mail/telefone) |
| `agenda` | horários, exceções, `GET /agenda/disponibilidade`, `me`, listas | `vw_agenda_disponivel`, RLS por titular |
| `agendamento` | criar, listar, obter, transicionar | `trg_01..trg_06`, `EXCLUDE`, preço imutável |
| `vinculos` | vínculos+marcos, avaliações, teleconsentimento | `fn_marca_sessao`, `fn_valida_avaliacao`, `trg_03` |
| `acompanhamento` | interações, resumos, status, compartilhar, revogar, leitura auditada | `fn_resumo_titularidade`, `fn_ler_resumo_autorizado`, `audit_log` |
| `sus` | `GET /sus/estabelecimentos`, `GET /sus/caps` | `ck_estabelecimento_sus` (SUS exige CNES) |
| `crise` | `GET /crise/orientacoes`, `POST /crise/evento` | conteúdo estático sem login |
| `admin` | registros, avaliações, auditoria | `fn_admin_verifica_registro`, policies `FOR ALL TO acolhe_admin` |

## O que este desenho NÃO demonstra (ver docs/state.md)

É uma arquitetura **database-centric**: o domínio OO é anêmico de propósito nesta fase.
Para a AV de POO (60% da nota em pilares), a camada de domínio orientada a objetos
está especificada em `docs/specs/0008-camada-de-dominio-oo.md`.
