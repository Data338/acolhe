# Esqueleto de layout — Agendamento (F8.4, proposta)

**Status:** aguardando aprovação do operador · **Spec:** `docs/specs/0009-front-end.md` (D8, D18)
**Rota:** `/agendar` · **Leitura pública; confirmação exige sessão de paciente** · **Fonte:** PRD RF007

## 0. Função única

Confirmar **um horário e uma oferta já escolhidos no perfil**. Não é nova busca, não é painel e não
permite trocar preço, profissional ou datas manualmente.

## 1. Grid e hierarquia

Container 960px, 12 colunas. Título 32px/600. Resumo em 8 colunas e confirmação em 4; mobile em uma
coluna, com o botão depois do consentimento. Sem etapas escondidas nem resumo de preço promocional.

```text
┌──────────────────────────────────────────────────────────────────┐
│ Confirmar horário                                                │
│                                                                  │
│ ┌─ escolha: 8 col. ────────────────┐ ┌─ confirmação: 4 col. ────┐ │
│ │ Dra. Nome Pública                │ │ Particular               │ │
│ │ Psicologia Clínica               │ │ R$ 150 por sessão        │ │
│ │ Online                           │ │                          │ │
│ │ qua., 9 dez de 2026 · 09:00–09:50│ │ [ ] Li e aceito o termo  │ │
│ │ Fuso de Maceió                   │ │ de teleatendimento v1    │ │
│ │                                  │ │ (somente ONLINE)         │ │
│ │ O preço vem da oferta ativa e    │ │                          │ │
│ │ fica congelado na reserva.       │ │ [ Confirmar horário ]    │ │
│ └──────────────────────────────────┘ └────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

## 2. Dados e contratos

- URL: `profissionalId`, `ofertaId`, `inicio` e `fim`; a oferta e os slots são relidos no servidor,
  para não confiar em preço ou horário vindos do browser.
- Perfil: `GET /profissional/:id`; slot continua válido em
  `GET /agenda/disponibilidade?profissionalId=:id&limite=60`.
- Sem sessão: `/entrar?retorno=<URL codificada>`; o login devolve para a mesma escolha. Papel errado
  recebe “ação disponível apenas para pacientes”, sem apagar o retorno.
- Antes do POST, `GET /consentimentos/teleatendimento` procura aceite vigente quando ONLINE.
- Novo aceite: `POST /consentimentos/teleatendimento` com `{versaoTermo:'termo-tele-v1'}`. A resposta
  fornece `id`, `versao_termo` e `aceito_em`, mapeados para `consentimentoId`, `contratoVersao` e
  `contratoAceitoEm`.
- Reserva: `POST /agendamentos` com `ofertaId`, `inicio`, `fim` e, apenas para ONLINE, os três campos
  de consentimento. O servidor copia o preço; o front nunca envia valor.

## 3. Regras de interação

- A caixa de aceite só aparece para ONLINE e é obrigatória antes do POST da reserva.
- Presencial não exige consentimento de teleatendimento e não envia campos nulos desnecessários.
- O botão fica desabilitado durante o envio; uma submissão por vez.
- Oferta SUS não é agendável: explica o diretório e oferece voltar à busca, sem chamar POST.
- A confirmação bem-sucedida mostra data, horário, modalidade e status inicial. O link “Ver no
  painel” só entra quando `/painel` existir; até lá, confirmação permanece na própria tela.

## 4. Estados

| Estado | Comportamento |
|---|---|
| Escolha inválida | explica que oferta/slot não é mais válido e devolve ao perfil, sem POST |
| Sem sessão | preserva a escolha e oferece entrar com retorno |
| Sessão expirada | refresh único pela BFF; se falhar, volta ao login com retorno |
| Aceite pendente | botão de reserva desabilitado e termo visível |
| Enviando | resumo preservado, botão “Confirmando…” |
| 409 conflito | “Este horário acabou de ser reservado”; agenda recarregada e escolha removida |
| 400/403 | mensagem da API em linguagem clara, sem stack trace |
| Erro de rede | mantém os dados e oferece tentar de novo, sem afirmar que reservou |
| Sucesso | confirmação real da resposta; nenhum estado otimista |

## 5. Gate depois do aval

- Fluxo real presencial e ONLINE, incluindo aceite e reload com refresh.
- Teste de 409 sem dupla reserva, termo obrigatório e ausência de preço no payload.
- Testing Library + axe + e2e do caminho feliz; 360px sem scroll e nenhum link para rota inexistente.
