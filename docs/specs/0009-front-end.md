# Spec 0009 — Front novo do Acolhe (F8)

**Status:** decisões fechadas com o operador (2026-12-03) · **Fase:** F8 · **Peso:** apresentação da AV
**Fonte de requisitos:** `docs/prd.md` §9 (12 telas com conteúdo obrigatório) + `docs/API.md`

## 0. Decisões fechadas (2026-12-03, operador)

| # | Decisão | Escolha |
|---|---|---|
| D1 | Stack | **Next.js 16 App Router** (mantém a stack; dá BFF, SSR e metadata) |
| D2 | Público prioritário | **Paciente primeiro** — o caminho que o professor segue na demo |
| D3 | Ambiente da demo | **Local com API real** (compose + API + front na mesma máquina, seed demo) |
| D4 | Direção visual | **Editorial e marcante** — base neutra quente + acento terracota/âmbar; marca forte na Home e no topo das telas; resto sóbrio |
| D5 | Polimento | **Aprovação por tela** — esqueleto em texto (ASCII + grid + hierarquia + estados) antes de codar; uma tela por vez |
| D6 | Voz | **Clara e humana** — PT-BR com acentuação correta, frases curtas, sem jargão clínico, sem promessa de resultado |
| D7 | Ilustração | **Só tipografia e forma** — sem foto, sem ilustração vetorial; zero dependência externa, roda offline |
| D8 | Sessão | **Access token só em memória + refresh via BFF**; ao recarregar, revalida com `/api/auth/refresh` (cookie httpOnly do BFF) |
| D9 | Recuperação de senha | **"Em breve" honesto** — a tela mostra o campo desabilitado com aviso; nenhum endpoint falso |
| D10 | Busca geográfica | **Cidade/UF primeiro**; raio em km aparece onde `endereco.lat/lng` existir (a seed popula AL) |
| D11 | POO no front | **`packages/front-core` completo** — Strategy, State, Observer, Template Method, VOs, com testes unitários |
| D12 | Qualidade | **Unit + Testing Library + Playwright (3 fluxos) + axe a11y** |
| D13 | Base de código | **Apagar `apps/web` e reescrever do zero** (histórico git preserva o antigo; repo público limpo) |
| D14 | Idioma | **PT-BR com acento correto**, formatação brasileira de data/hora/moeda/número |
| D15 | Commits | **Um commit por tela aprovada** + um da fundação (design system + BFF) |
| D16 | Home | **Busca domina**: hero de 1 linha, três selects (especialidade, modalidade, cidade) + campo de texto, 3 atalhos em linha; abaixo: selo de verificação (bloco curto) e faixa de crise com **CVV 188 em destaque** e SAMU 192 menor. Home **não institucionaliza** |
| D17 | Crise | Presente **na Home e no rodapé** (não em todas as telas), conforme decisão do operador |
| D18 | Princípio de tela | **Mínimo de conteúdo que não perde função**: cada tela tem uma função só; melhor mais telas com menos coisas do que poucas telas abarrotadas. A Home não é vitrine, menu ou landing page — é o começo da busca. Bloco do selo vira tela `/confiavel`; rodapé e crise ficam em uma linha |

## 1. Diagnóstico do front atual (descontinuado pelo operador: feio e sem integração)

O operador encerrou o `apps/web` em 02/12/2026 com um veredito direto: **estava feio, o layout não
fazia sentido, a integração com o resto estava mal feita e o gosto nas escolhas estava errado.** O
diagnóstico abaixo explica, item a item, onde isso aparece no código — é a lista do que **não** pode
vir no front novo.

| Achado | Evidência | Impacto na AV |
|---|---|---|
| Layout sem hierarquia: tudo é `Card` com `p-5` e sombra de 1px; nenhum grid de página, nenhum container por seção, tudo "empilhado no centro" | `apps/web/app/page.tsx:13`, `apps/web/components/ui/card.tsx:7` | Visual de rascunho: não há eixo de leitura, nem respiro, nem densidade controlada |
| Shell sem estrutura: header só com 3 links e um botão de crise colado na direita; sem menu de conta, sem rodapé útil, `max-w-6xl` em tudo | `apps/web/app/layout.tsx:27-66` | Não existe "aplicação": falta navegação por papel, conta, e hierarquia de página |
| Escolhas de gosto sem critério: paleta teal/cinza genérica, `--radius-xl` só, fonte system sem escala tipográfica, zero iconografia, zero ilustração | `apps/web/app/globals.css:11-17` | Parece template; o produto não tem voz visual |
| Componentes "sem metade": `Card`/`Badge`/`Button`/`Input` são 4 arquivos de 25 linhas, sem diálogo, tabela, toast, menu, aba, passo de formulário | `apps/web/components/ui/` | Cada tela reimplementa o que faltou — por isso a integração entre telas ficou errada |
| Formulários como `useState` gigante com um objeto de campos e `setForm` manual | `apps/web/app/cadastro/page.tsx:22`, `apps/web/app/entrar/page.tsx:21` | Sem validação por campo, sem erro por campo, sem reuso — a "integração" vira colagem |
| Integração quebrada na sessão: `enableCors()` sem origem explícita (wildcard) + `credentials:'include'` | `apps/api/src/main.ts:11`, `apps/web/lib/sessao.ts:38` | Qualquer tela autenticada falha no navegador; demo ao vivo quebra |
| Refresh cookie `SameSite=Strict` + `Path=/auth` emitido pela origem da API | `apps/api/src/common/cookies.ts:31` | Front em outra origem não renova token; exige BFF same-origin ou `SameSite=None` |
| Telas mortas: Admin e Acompanhamento são stubs que dizem "fase F5/F6 não existe" | `apps/web/app/admin/page.tsx:18`, `apps/web/app/acompanhamento/page.tsx:23` | 2 das 12 telas do PRD §9 sem função, sendo que F5/F6 já estão na API |
| Conteúdo do PRD §9 ausente em telas existentes | Perfil de clínica sem profissionais/convênios/CNES; painel do paciente sem vínculos/consentimentos; painel do profissional sem solicitações/resumos/métricas; agendamento sem aceite de teleconsulta; busca sem convênio/UF/raio; login sem recuperação | Protótipo do professor não atendido |
| Texto sem acentuação em toda a interface | `apps/web/app/page.tsx:16`, `apps/web/app/globals.css` | Notas de apresentação; parece rascunho de curso, não produto |
| `@acolhe/domain` não é importável no browser (barrel exporta `node:crypto`) | `packages/domain/src/index.ts` exporta `./cifra/cifrador` | Trava reuso dos value objects no front sem split de entry point |
| Sem testes de front, sem e2e de UI, sem a11y verificada, sem deploy | — | Falta evidência de qualidade no repositório público |

**Veredito:** o problema não é falta de telas — é um wireframe sem direção de arte, com componentes
de bracecolagem e integração que não funciona. O front novo nasce do zero no visual, na navegação e
no fluxo de sessão; reaproveita apenas o contrato da API e os tipos.

## 2. Objetivo e escopo

**Objetivo:** front web que implementa as 12 telas do PRD §9, com sessão funcionando no browser,
direção de arte editorial e marcante, e pilares de POO demonstrados também no lado do cliente.

**Dentro do escopo:** `apps/web` reescrito do zero; `packages/front-core` (núcleo OO do front);
correção de duas lacunas de API que o PRD exige (perfil de clínica e busca por convênio/UF/raio)
**sem tocar no DDL**; suíte de teste de front (Vitest + Testing Library + Playwright + axe).

**Fora do escopo:** mudar `db/acolhe.sql` (congelado), diagnóstico/triagem por IA (continua stub),
integração com CNES/IBGE em tempo real, app mobile nativo, recuperação de senha (D9),
deploy público (D3: a demo roda local).

## 3. Decisões de arquitetura

### 3.1 Stack — Next.js 16 App Router (D1)

Mantém Next 16 + React 19 + Tailwind 4 já instalados; reescreve `app/`, `components/` e `lib/`.
Vantagens: Route Handlers dão o BFF (§3.2) sem servidor extra; `metadata` por tela serve ao PRD;
build local para a demo (D3).

### 3.2 Sessão — access token em memória + refresh via BFF (D8)

O browser fala **só** com o front; o Route Handler `/api/*` fala com a API e repassa o cookie
`acolhe_rt` com `HttpOnly`/`SameSite=Strict`. O access token vive **em memória** (nunca em
`localStorage`/`sessionStorage`) e é perdido ao recarregar — o front revalida com
`POST /api/auth/refresh` e recupera a sessão. Isso resolve CORS e cookie sem afrouxar a segurança do
backend (`apps/api/src/common/cookies.ts` não muda).

### 3.3 Direção de arte — editorial e marcante (D4, D6, D7, D18)

**Paleta:** base neutra quente (pedra/areia), acento terracota/âmbar queimado como cor de ação,
verde profundo reservado ao selo de registro verificado, vermelho separado e exclusivo para crise.
Sem azul institucional genérico, sem gradiente, sem neon.

**Tipografia:** escala 1.25 com hierarquia explícita (display → título → seção → corpo → apoio),
máximo dois pesos, números tabulares, texto com acentuação correta e formatação brasileira
(D14). Tipografia e forma carregam a marca — **sem foto e sem ilustração** (D7): zero dependência
externa, roda offline.

**Marca forte** apenas na Home e no topo das telas; o restante do produto fica sóbrio. Crise em
bloco separado, nunca misturada ao fluxo normal.

**Regra de ouro do front novo (contra o que foi diagnosticado acima):** nenhuma tela nasce sem
desenho de layout. Cada página nova vem com: (a) esqueleto de grid declarado (12 colunas, com
sidebar/rail só onde faz sentido — não `max-w-6xl` em tudo); (b) hierarquia tipográfica com escala
explícita; (c) uma decisão de identidade correta e sustentada, aplicada de forma consistente;
(d) estados reais de UI — carregando, vazio, erro, sucesso, carregando-mais — desenhados como parte
da tela, não deixados para o acaso; (e) denso o suficiente para uso real, com respiro para leitura.
Nenhuma tela vira uma pilha de cards genéricos com `p-5`.

**Princípio de conteúdo (D18, do operador):** cada tela tem **uma função só**, e vale o **mínimo de
conteúdo que não perde função nenhuma**. Melhor ter mais telas com menos coisas do que poucas telas
abarrotadas — tela cheia demais obriga a pessoa a decidir antes de agir, e é exatamente aí que o
produto fica "feio e sem sentido". Consequências: a Home não é vitrine nem menu (é o começo da
busca); o selo de registro verificado vira a tela `/confiavel`; a crise fica em uma linha na Home e
tem a página própria `/crise`; o rodapé é uma linha, não quatro colunas; cada tela nova é aprovada
pelo operador antes de existir.

### 3.4 POO no front — `packages/front-core` (D11)

O front também é avaliado em POO (60% da nota). Núcleo próprio, em TypeScript, com classes:

| Pilar | Onde no front | Por que não é enfeite |
|---|---|---|
| Abstração/DIP | `ClienteAcolhe` recebe um `Transportador` (fetch injetado) | Testes sem rede; troca de BFF por mock |
| Strategy | `EstrategiaOrdenacao` (nome, preço, nota), `CriterioDeFiltro` | A tela de busca monta filtros por estratégia, sem `if` por critério |
| State | `MaquinaDeEstadoAgendamento` espelha `trg_06` do DDL | A UI só oferece transições legais, com o mesmo estado do banco |
| Observer | `BarraDeEventos` + `DisponibilidadeObserver` | Slot ocupado por outro paciente dispara atualização da grade |
| Template Method | `FormularioBase` (validar → normalizar → enviar) | Cadastros e agendamento compartilham o mesmo fluxo |
| Encapsulamento/VO | `Preco`, `Cpf`, `Intervalo`, reusando `@acolhe/domain` | Split de entry point: `@acolhe/domain/browser` sem `node:crypto` |

Testes: Vitest para o núcleo (regras de transição, ordenação, Observer) + Testing Library para os
fluxos críticos (login, agendamento, compartilhar resumo).

### 3.5 Lacunas de API resolvidas sem mexer no DDL

1. `GET /clinica/:id` passa a devolver profissionais vinculados, convênios vigentes e CNES — via
   `SELECT` em `profissional_estabelecimento`, `rede_credenciada`/`plano`/`operadora` e
   `estabelecimento` (tabelas já existem; DDL intacto).
2. `GET /busca/profissionais` ganha `convenio` e `uf` já mapeados no service + `raioKm` usando
   `endereco.latitude/longitude` (colunas já existem; coordenadas populadas pela seed).
3. `GET /clinica/:id` e perfil público passam a expor endereço completo (CEP, logradouro, bairro).

## 4. Mapa: tela do PRD §9 → rota → endpoints → estado

| Tela PRD §9 | Rota | Endpoints | Lacuna atual |
|---|---|---|---|
| Home | `/` | `GET /busca/profissionais` (atalhos), `GET /crise/orientacoes` | visual sem identidade; sem mapa/mapa de crise |
| Busca/resultados | `/busca` | `GET /busca/profissionais` | falta convênio, UF, raio; ordenação fixa |
| Perfil do profissional | `/profissional/[id]` | `GET /profissional/:id`, `GET /agenda/disponibilidade` | falta aviso obrigatório de ausência de promessa de resultado |
| Perfil da clínica | `/clinica/[id]` | `GET /clinica/:id` + `GET /busca/profissionais` | falta profissionais, convênios, CNES, endereço, mapa |
| Cadastro de paciente | `/cadastro` | `POST /paciente` | falta fluxo de responsável legado completo e consentimento explícito |
| Login | `/entrar` | `POST /auth/login`, `POST /auth/refresh` | falta recuperação de senha (D9); sessão não funciona no browser |
| Painel do paciente | `/painel` | `GET /agendamentos`, `GET /vinculos`, `GET /acompanhamento/resumos`, `GET /consentimentos/teleatendimento` | hoje mostra só consultas |
| Agendamento | `/agendar` | `GET /agenda/disponibilidade`, `POST /agendamentos`, `POST /consentimentos/teleatendimento` | ONLINE bloqueado sem aceite de teleconsulta; falta resumo de preço e confirmação |
| Painel do profissional | `/painel-profissional` | `GET /agenda/horarios`, `GET /agenda/excecoes`, `GET /agendamentos`, `GET /vinculos`, `GET /acompanhamento/profissional/compartilhados` | falta solicitações, vinculados, resumos autorizados, métricas |
| Acompanhamento (paciente) | `/acompanhamento` | `POST/GET /acompanhamento/interacoes`, `/resumos`, `/compartilhamentos` | tela é stub |
| Admin | `/admin` | `GET /admin/registros`, `GET /admin/avaliacoes`, `GET /admin/auditoria` | tela é stub |
| Crise | `/crise` | `GET /crise/orientacoes`, `GET /sus/caps` | falta CAPS 24h mais próximo (estático, sem depender do banco) |

## 5. Fluxos

Caminho feliz (paciente):

```
Home ──busca──▶ /busca ──card──▶ /profissional/[id] ──"agendar"──▶ /agendar
                                                                      │ login (BFF /api/auth/login)
                                                                      ▼
                                                        slots + preço + aceite ONLINE
                                                                      ▼
                                                    POST /api/agendamentos ──▶ 201
                                                                      ▼
                                                    /painel (próximas, histórico, vínculos, consentimentos)
```

Caminho do erro (qualquer tela autenticada):

```
fetch /api/* ──401──▶ cliente tenta POST /api/auth/refresh (cookie HttpOnly)
                          │ 200 ──▶ repete a requisição original (1 retry, fila)
                          │ 401 ──▶ redirect /entrar?retorno=<url> + toast "sessão expirou"
                          └ erro de rede ──▶ estado de erro com "tentar de novo" (sem tela branca)
```

Erros de regra (vêm do banco, traduzidos pela API):

```
409 slot ocupado ──▶ "este horário acabou de ser reservado" + grade atualizada (Observer)
403 sem papel ──▶ "ação não disponível para o seu perfil" (sem stack trace)
400 validação ──▶ mensagem por campo, foco no primeiro campo inválido
```

## 6. Riscos

| Risco | Tamanho | Trava | Trava |
|---|---|---|---|
| Sessão não funcionar no browser (já quebrou) | alto | entrega | BFF same-origin (§3.2) + teste e2e de login |
| Front reprovado de novo por escopo incompleto | alto | nota | gate = checklist das 12 telas do PRD §9, linha por linha |
| Front bonito e inútil (aparência sem função real) | alto | nota | cada tela nasce de um esqueleto de layout aprovado e tem estados reais de UI |
| Escopo × tempo de entrega | alto | nota | fases F8.1–F8.7 com gate verde por fase; público primeiro (D2) |
| Recuperação de senha exigir endpoint novo | médio | não | D9: "em breve" honesto, sem endpoint falso |
| Busca por raio sem coordenadas populadas | médio | não | D10: cidade/UF no MVP; raio só onde `endereco.lat/lng` existir |
| POO no front virar classe morta | médio | nota | cada classe do `front-core` nasce de uma tela e tem teste |
| Deploy sem custo | baixo | não | D3: demo local; deploy público fora do escopo |
| Tela de crise depender de rede | médio | não | conteúdo estático em SSG, sem JS obrigatório |

## 7. Como o front passa a ser avaliado (evita o próximo "tá feio")

- **Revisão de layout por tela, antes de virar PR:** para cada tela do PRD §9, um esqueleto em texto
  com grid, hierarquia e estados. Revisão do operador antes de implementar (é o que faltou).
- **Checklist visual** por tela: hierarquia visível em 5 segundos · um só elemento por vez pede
  atenção · zero texto sem acento · zero card genérico como layout padrão · estados de UI todos
  desenhados · contraste AA · funciona em 360px e 1440px · sem scroll lateral.
- **Uma tela por vez, com aprovação.** Nada de "fazer todas as telas" em lote: é assim que sai
  front feio e mal integrado.

## 8. Faseamento

| Fase | Conteúdo | Gate |
|---|---|---|
| F8.1 | Fundação: tokens, tipografia, componentes base, shell, BFF `/api/*`, cliente HTTP com refresh em memória, splitter `@acolhe/domain/browser` | build + teste e2e de login no browser |
| F8.2 | **Home** (primeira tela, com aprovação por esqueleto) + tela `/confiavel` (selo de registro) | aprovação do operador + checklist visual |
| F8.3 | Público: Busca, Perfil profissional, Perfil clínica (+API da clínica), SUS, Crise | typecheck/lint/build + checklist §9 parcial |
| F8.4 | Paciente: Login, Cadastro, Agendamento (com aceite ONLINE), Painel, Acompanhamento | e2e do fluxo de agendamento |
| F8.5 | Profissional: painel completo (agenda, solicitações, exceções, vinculados, resumos, métricas) | e2e do fluxo do profissional |
| F8.6 | Admin: fila, moderação, auditoria, catálogo | e2e do fluxo admin |
| F8.7 | `packages/front-core` + testes dos pilares | testes unitários do núcleo verdes |
| F8.8 | Qualidade: axe a11y, responsivo, Lighthouse, e2e de UI, revisão do operador | relatório de gate |

## 9. Gate de conclusão da fase

```bash
docker compose up -d --wait && pnpm seed:demo
pnpm -r typecheck && pnpm -r lint && pnpm -r test && pnpm -r build
pnpm --filter @acolhe/web e2e     # Playwright contra API + front reais
```

Além do gate técnico: **checklist das 12 telas do PRD §9**, item por item, com o conteúdo obrigatório
marcado. Sem os 12 verdes, a fase não fecha.
