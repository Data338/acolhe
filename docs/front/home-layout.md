# Esqueleto de layout — Home (F8.2)

**Status:** revisado após feedback do operador (2026-12-03) · **Spec:** `docs/specs/0009-front-end.md` (D16)
**Rota:** `/` · **Sem sessão obrigatória** · **Opções dos selects lidas no servidor; sem busca de resultados**

## 0. Princípio (do operador, 03/12/2026)

> Não pense "qual é o máximo de coisa que cabe aqui". Pense "qual é o **mínimo** de coisa que dá pra
> colocar aqui **sem perder função de nada**". É melhor ter mais telas com menos coisas: a tomada de
> decisão fica mais fácil. Tela abarrotada = tela ruim.

Consequência prática: **cada tela tem uma função só**; a Home não é vitrine, não é menu e não é
landing page de marketing. É o **começo da busca**. Tudo que não serve para iniciar a busca sai
da Home — inclusive o bloco do selo e a faixa de crise, que ganham telas próprias (já existentes:
`/crise`; nova: `/confiavel`).

## 1. Grid e estrutura

Container: **1120px**. Grid de **12 colunas**, gap 24px. Margem lateral 24px (mobile) / 48px (desktop).
Respiro entre seções: **72px** desktop / 40px mobile.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ [Acolhe]                                    [Entrar]                      │  ← topo, 64px
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Encontre quem pode te ajudar.                            ← display 40px  │
│  Profissionais de saúde mental com registro verificado.  ← apoio 18px   │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │ [Especialidade ▾] [Modalidade ▾] [Cidade ▾]                        │  │  ← 3 selects
│  │ [Nome ou especialidade ou pensamento …            ] [ Buscar → ]  │  │  ← campo + botão
│  └────────────────────────────────────────────────────────────────────┘  │
│                                                                          │
│  Psicólogo ›   Psiquiatra ›   CAPS ›                    ← 3 atalhos      │
│                                                                          │
├──────────────────────────────────────────────────────────────────────────┤
│  Em crise?  CVV 188 · apoio 24h, gratuito.  Ligar agora →   SAMU 192 ›   │  ← 1 linha
├──────────────────────────────────────────────────────────────────────────┤
│  O Acolhe não substitui atendimento médico.   Privacidade · Termos       │
└──────────────────────────────────────────────────────────────────────────┘
```

**O que saiu da Home:** bloco do selo de registro verificado (vira `/confiavel`), "como funciona",
rodapé de 4 colunas (vira 1 linha), a faixa de crise em bloco (vira 1 linha), link para o diretório
SUS como seção própria.

## 2. Hierarquia visual

| Nível | Elemento | Tamanho | Peso | Cor |
|---|---|---|---|---|
| 1 | Título | 40px / 1.15 | 600 | tinta (`#1c1917`) |
| 2 | Campo de texto da busca | 18px | 400 | tinta |
| 2 | Botão "Buscar" | 16px | 600 | terracota (`#b4532a`), texto branco |
| 3 | Subtítulo de apoio | 18px | 400 | grafite (`#57534e`) |
| 3 | Atalhos | 16px | 500 | grafite |
| 4 | Linha de crise (rodapé) | 15px | 500 | grafite, `188` em terracota |
| 5 | Aviso legal (rodapé) | 13px | 400 | grafite claro |

Escala 1.25 arredondada: 13 · 16 · 20 · 25 · 32 · 40. Dois pesos (400 e 600).

## 3. Bloco de busca

- **Desktop (≥1024px):** primeira linha com os três selects (Specialidade, Modalidade, Cidade);
  segunda linha com o campo de texto ocupando ~8 colunas e o botão "Buscar" nas 4 restantes.
  *Motivo:* quatro controles em uma linha ficam estreitos e a busca perde o foco. Em duas linhas, o
  campo — que é o filtro mais usado — fica largo.
- **Tablet (640–1023px):** selects em uma linha, campo e botão na linha seguinte.
- **Mobile (<640px):** campo de texto primeiro (largura total), os três selects em uma fileira com
  rolagem horizontal, botão em largura total.

- **Selects:** Especialidade (Psicologia, Psiquiatria, Terapia Ocupacional, Fonoaudiologia,
  Serviço Social), Modalidade (Todos, Presencial, Online), Cidade (Todas, Maceió, Arapiraca,
  Palmas). Valor inicial = rótulo do campo.
- **Campo:** placeholder "Nome, especialidade ou o que você procura", ícone de lupa à esquerda.
- **Botão:** "Buscar" com seta. Default terracota; hover -8% de luminosidade; em voo, vira
  "Buscando…" e desabilita.
- **Comportamento:** submit → `GET /busca/profissionais?q=…&especialidade=…&modalidade=…&cidade=…`
  → navega para `/busca` com esses parâmetros na URL. A Home **não** busca nem mostra resultados: a
  URL carrega o estado, e a `/busca` executa.
- **Erro:** a Home não executa a busca nem mostra resultados; erro de busca pertence à `/busca`. As opções dos selects são lidas no servidor via `GET /busca/opcoes`; se a API estiver indisponível, entra um fallback estático silencioso, sem estado de erro na Home.

## 4. Atalhos (3, em linha)

"Psicólogo" · "Psiquiatra" · "CAPS" — separados por barra vertical, seta `→` no hover. Cada um leva
a `/busca` com o filtro pronto. Sem card, sem borda, sem imagem.

## 5. Crise (1 linha, no rodapé da Home)

Não é faixa, não é bloco: é **uma linha**, separando a página com uma borda superior.

```
Em crise?  CVV 188 — apoio emocional 24h, gratuito.  Ligar agora →      SAMU 192 ›
```

- "Em crise?" em 15px peso 600.
- "CVV 188" em terracota, peso 600, com `tel:188` no link "Ligar agora".
- "SAMU 192 ›" à direita, link para `/crise` (página completa).
- Vermelho de alerta fica reservado para a página `/crise`; na Home o destaque é terracota, para
  não competir com a busca.

## 6. Rodapé (1 linha)

```
O Acolhe não substitui atendimento médico.        Privacidade · Termos · Registro verificado
```

13px, grafite claro. Sem 4 colunas, sem mapa do site, sem newsletter. "Registro verificado" leva a
`/confiavel`.

## 7. Topo (64px)

Logo "Acolhe" à esquerda (peso 600, 20px). À direita, só "Entrar". **Sem menu de navegação no
topo** — quem não sabe o que existe clica nos atalhos ou digita a busca. Após login, o topo ganha
"Meu painel" + "Sair".

Justificativa: menu com 4 itens para uma Home que tem uma função leva a pessoa a decidir antes de
começar. A navegação por papel aparece quando há sessão.

## 8. Comportamento por largura

| Largura | Layout |
|---|---|
| 360–639px | Coluna. Título 32px. Campo em cima, selects em rolagem horizontal, botão em largura total. Atalhos quebram em 2 linhas. |
| 640–1023px | Título 36px. Selects em uma linha; campo e botão na linha seguinte. |
| 1024px+ | Título 40px. Selects na linha 1; campo (8 col.) + botão (4 col.) na linha 2. Container 1120px. |

Sem scroll horizontal em 360px. Alvos de toque ≥44px. Foco visível em todos os controles.

## 9. Estados da tela

A Home **não tem estados de carregamento, vazio ou erro**: não busca nada e não depende da API. É
renderizada no servidor e pronta. O único estado é o botão desabilitado durante o submit (navegação
imediata, <100ms).

## 10. Checklist visual

- [ ] Título com no máximo 2 linhas em 360px
- [ ] Campo de texto visivelmente maior que os selects
- [ ] Um único elemento pede atenção por vez
- [ ] Todo texto com acentuação correta
- [ ] Nenhum card genérico, nenhuma seção institucional
- [ ] Crise presente mas subordinada (1 linha, no rodapé)
- [ ] Contraste AA em texto e no botão terracota
- [ ] Sem scroll horizontal em 360px
- [ ] Zero foto, zero ilustração — tipografia e forma
- [ ] Foco visível; alvos de toque ≥44px

## 11. O que este esqueleto deliberadamente **não** tem

- Lista de profissionais na Home (a busca entrega para `/busca`)
- Bloco do selo de registro verificado (vira `/confiavel`)
- Faixa de crise em bloco (vira 1 linha aqui; página própria em `/crise`)
- Seção institucional, "como funciona", FAQ, números, depoimentos
- Rodapé de 4 colunas, mapa do site, newsletter
- Toggle claro/escuro
- Slider de "profissionais em destaque" — sem ranking pago, por princípio do produto
- Menu de navegação no topo (só "Entrar" até haver sessão)
- Busca de resultados na Home (a URL carrega o estado; a `/busca` executa). A única leitura é a das opções dos selects no servidor, com fallback silencioso.
