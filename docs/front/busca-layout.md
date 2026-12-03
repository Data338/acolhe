# Esqueleto de layout — Busca/resultados (F8.3, proposta)

**Status:** aguardando aprovação do operador · **Spec:** `docs/specs/0009-front-end.md` (D5, D18)
**Rota:** `/busca` · **Sem sessão obrigatória** · **Fonte:** PRD RF005/RF015 e §9

## 0. Função única

**Escolher um resultado e abrir seu perfil.** A tela não explica o produto, não mostra banner e não
vira painel. A URL carrega todos os filtros; recarregar ou compartilhar o endereço reproduz a busca.

## 1. Grid e hierarquia

Container 1120px, 12 colunas, gap 24px. Título 32px/600; contagem 16px/400; nome do resultado
20px/600; metadados 15px/400; preço 16px/600. Respiro entre blocos 32px, sem pilha de cards com
sombra: resultados são linhas de uma lista, separados por borda.

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Resultados da busca                                                      │
│ 12 profissionais · sem ordem promocional                                 │
│                                                                          │
│ [ Profissionais ] [ Clínicas ] [ SUS ]                                   │
│                                                                          │
│ ┌─ filtros: 3 col. ─┐  ┌─ resultados: 9 col. ─────────────────────────┐  │
│ │ texto             │  │ Dra. Nome                       Registro ✓   │  │
│ │ especialidade     │  │ Psicóloga · CRP 06/00000/SP                 │  │
│ │ modalidade        │  │ Ansiedade · Online · Maceió/AL               │  │
│ │ cidade + UF       │  │ A partir de R$ 150 · 4,67 (3 avaliações)      │  │
│ │ raio (se houver)  │  │                                              │  │
│ │ preço máximo      │  ├──────────────────────────────────────────────┤  │
│ │ convênio          │  │ próximo resultado…                           │  │
│ │ financiamento     │  │                                              │  │
│ │ ordenar           │  │                                              │  │
│ │ [Aplicar] [Limpar]│  │                                              │  │
│ └───────────────────┘  │ ‹ Anterior   Página 1 de 3   Próxima ›       │  │
│                        └──────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
```

Mobile: título, abas com rolagem horizontal, `<details>` nativo “Filtros (2)” e resultados em uma
coluna. Nenhum drawer obrigatório nem scroll lateral da página. Desktop: filtros ficam visíveis na
coluna esquerda; a lista nunca é empurrada para baixo deles.

## 2. Abas e contratos

| Aba | URL | Endpoint | Resultado |
|---|---|---|---|
| Profissionais | `aba=profissionais` (default) | `GET /busca/profissionais` | perfil elegível, selo, conselho, especialidades, modalidades, local, preço e média |
| Clínicas | `aba=clinicas` | `GET /busca/clinicas` | nome, tipo, cidade/UF, convênio/SUS/24h quando existir |
| SUS | `aba=sus` | `GET /sus/estabelecimentos` | razão social, tipo, CNES, município/UF, 24h, fonte/atualização; sem botão de agendar |

O atalho CAPS da Home abre `aba=sus&tipo=CAPS`. SUS sempre informa: “Diretório de serviços; não
reserva vaga nem garante atendimento imediato.” Não há ranking pago nem “destaque”.

## 3. Filtros

- Texto (`q`), especialidade, modalidade, cidade e UF vêm da Home pela URL.
- Preço máximo em reais, convênio e financiamento completam RF005.
- Ordenação apenas **nome** ou **menor preço**; padrão nome, com desempate único vindo da API.
- Raio aparece somente com cidade/UF e coordenadas disponíveis. Até a lacuna de API ser fechada,
  cidade/UF é o filtro funcional; não haverá controle de raio fingindo funcionar.
- “Aplicar” navega com os parâmetros; “Limpar” preserva apenas a aba. Paginação muda `pagina` e
  mantém os demais parâmetros. `porPagina=20` fixo nesta entrega.
- Opções de especialidade/modalidade/cidade usam `/busca/opcoes`; falha das opções não apaga os
  filtros já presentes na URL nem impede a consulta.

## 4. Resultado de profissional

Ordem de leitura: nome → tipo + conselho/número/UF → especialidades → modalidade + cidade/UF →
preço mínimo informativo → média apenas quando existir. Selo “Registro verificado” abre `/confiavel`;
perfis não regulamentados aprovados usam selo distinto. Clique no nome ou “Ver perfil” abre
`/profissional/[id]`. Sem foto, chamada promocional, promessa de resultado ou botão duplicado.

## 5. Estados obrigatórios

| Estado | Desenho |
|---|---|
| Carregando | título e filtros preservados; três linhas de espera na lista, com `aria-busy=true` |
| Vazio | “Nenhum resultado com estes filtros.” + ação “Limpar filtros”; nenhum card vazio |
| Erro | “Não foi possível carregar os resultados.” + “Tentar de novo” na mesma URL; filtros preservados |
| Sucesso | contagem real + lista + paginação estável |
| Carregando outra página | filtros e lista atuais ficam visíveis; paginação marcada como ocupada |
| URL inválida | parâmetros desconhecidos são ignorados; valores inválidos voltam ao padrão, sem tela branca |

## 6. Pontos de julgamento

1. **Três abas (recomendado):** Profissionais, Clínicas e SUS. Separa contratos e cumpre a “aba SUS”
   do RF015 sem esconder o diretório em outro menu.
2. **Filtros na lateral (recomendado):** são muitos para uma barra horizontal; no mobile viram um
   `<details>` nativo, sem criar outra tela.
3. **Raio condicionado a dados reais (recomendado):** cidade/UF primeiro; raio só quando a API e as
   coordenadas sustentarem o cálculo, conforme D10.
4. **Resultados como linhas (recomendado):** lista escaneável, sem transformar cada item em um card
   genérico e sem competição visual com o selo.

## 7. Gate desta tela (depois da aprovação)

- Testes de parsing da URL, filtros, abas e paginação; Testing Library + axe.
- Conferir os campos obrigatórios de RF005/RF015 e a ordenação neutra.
- Smoke real nos três endpoints; 360px sem scroll da página; alvos de toque ≥44px.
- Nenhuma implementação antes do aval deste esqueleto.
