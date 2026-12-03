# API

Base local: `http://localhost:3001`. Rotas marcadas com 🔒 exigem `Authorization: Bearer <accessToken>`
(JWT HS256 emitido em `/auth/login`). Erros do banco viram 400/401/403/404/409 via `traduzirErroBanco`.

## Auth

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | `/auth/login` | — | argon2id; devolve access token (15min) + refresh em cookie httpOnly (`Path=/auth`) |
| POST | `/auth/refresh` | cookie | rotação atômica; reuso de refresh revoga a família da sessão |
| POST | `/auth/logout` | cookie | revoga a sessão e limpa o cookie |

## Cadastros

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | `/paciente` | — | cria usuário+paciente+consentimento; menor exige responsável legal |
| POST | `/profissional` | — | cria usuário+profissional+registro (`NAO_VERIFICADO` até o admin verificar) |

## Busca e perfis (público)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/busca/opcoes` | opções dos filtros: especialidades, modalidades e cidades do acervo público |
| GET | `/busca/profissionais` | filtros q, especialidade, modalidade, financiamento, convenio, uf, cidade, precoMaxCentavos, notaMin, ordenar, pagina, porPagina |
| GET | `/busca/clinicas` | filtros q, uf, cidade, tipo, atendeSus, paginação |
| GET | `/profissional/:id` | perfil público + ofertas ativas; 404 se inexistente/uuid inválido |
| GET | `/clinica/:id` | tipo, natureza, cidade/uf, SUS, 24h |

## Agenda 🔒

| Método | Rota | Descrição |
|---|---|---|
| POST | `/agenda/horarios` | cria horário recorrente (exige profissional elegível) |
| PATCH | `/agenda/horarios/:id` | atualiza campos do próprio horário |
| DELETE | `/agenda/horarios/:id` | remove (RLS: só o titular) |
| GET | `/agenda/horarios` | lista os próprios horários |
| POST | `/agenda/excecoes` | bloqueio de período |
| DELETE | `/agenda/excecoes/:id` | remove bloqueio |
| GET | `/agenda/excecoes` | bloqueios futuros |
| GET | `/agenda/me` | `profissional_id`/`paciente_id` do usuário logado |
| GET | `/agenda/disponibilidade?profissionalId=&limite=` | **público**: slots livres via `vw_agenda_disponivel` |

## Agendamentos 🔒

| Método | Rota | Descrição |
|---|---|---|
| POST | `/agendamentos` | paciente agenda; preço/oferta preenchidos por `trg_01`; ONLINE exige aceite |
| GET | `/agendamentos` | lista do próprio usuário (RLS por partes) |
| GET | `/agendamentos/:id` | detalhe, só para as partes |
| POST | `/agendamentos/:id/status` | transição conforme `trg_06` (profissional confirma/realiza/falta; partes cancelam) |

## Vínculos, marcos e avaliações 🔒

| Método | Rota | Descrição |
|---|---|---|
| GET | `/vinculos` | vínculos do usuário com marcos derivados |
| POST | `/vinculos/:id/marcos` | `ALTA`/`ENCERRAMENTO` só pelo profissional; ALTA encerra o vínculo |
| POST | `/avaliacoes` | nota 1–5 por marco elegível (3ª sessão ou alta), anônima e `PENDENTE` |

## Consentimento de teleatendimento 🔒

| Método | Rota | Descrição |
|---|---|---|
| POST | `/consentimentos/teleatendimento` | registra aceite (titular = usuário logado) |
| GET | `/consentimentos/teleatendimento` | aceites vigentes do usuário |

## Acompanhamento 🔒

| Método | Rota | Descrição |
|---|---|---|
| POST | `/acompanhamento/interacoes` | relato do paciente, cifrado por coluna |
| POST | `/acompanhamento/interacoes/:id/resumos` | gera resumo stub (`stub-local`, RASCUNHO, versão incremental) |
| GET | `/acompanhamento/resumos` | lista do titular com conteúdo decifrado |
| POST | `/acompanhamento/resumos/:id/status` | APROVADO/REJEITADO; aprovado não reabre |
| POST | `/acompanhamento/resumos/:id/compartilhar` | exige resumo APROVADO; define profissional e expiração |
| GET | `/acompanhamento/compartilhamentos` | consentimentos do paciente |
| POST | `/acompanhamento/compartilhamentos/:id/revogar` | revoga acesso |
| GET | `/acompanhamento/profissional/compartilhados` | o que está vigente para o profissional |
| GET | `/acompanhamento/profissional/resumos/:id` | leitura auditada via `fn_ler_resumo_autorizado` (falha fechada) |

## SUS e crise (público)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/sus/estabelecimentos` | read-only; filtros uf, cidade, tipo, somente24h; inclui CNES |
| GET | `/sus/caps` | atalho do diretório com `tipo LIKE 'CAPS%'` |
| GET | `/crise/orientacoes` | CVV 188, SAMU 192, CAPS; conteúdo estático, sem banco |
| POST | `/crise/evento` | registra encaminhamento (paciente nulo sem sessão) |

## Admin 🔒 (papel `ADMIN` + role separada)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/admin/registros?status=` | fila de registros profissionais |
| POST | `/admin/registros/:id/verificar` | `fn_admin_verifica_registro` (ATIVO/SUSPENSO/CANCELADO + evidência) |
| GET | `/admin/avaliacoes?status=` | avaliações para moderação |
| POST | `/admin/avaliacoes/:id/moderar` | APROVADO/REJEITADO; rejeição exige motivo |
| GET | `/admin/auditoria?limite=` | trilha imutável de auditoria |

## Saúde

| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | `{status:"ok", service:"acolhe-api"}` |
