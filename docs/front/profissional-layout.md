# Esqueleto de layout — Perfil público do profissional (F8.3, proposta)

**Status:** aguardando aprovação do operador · **Spec:** `docs/specs/0009-front-end.md` (D18)
**Rota:** `/profissional/[id]` · **Sem sessão para ler** · **Fonte:** PRD RF006/RF007

## 0. Função única

Entender a oferta do profissional e escolher um horário. O perfil não vira currículo, vitrine ou
lista de depoimentos. Não expõe contato pessoal nem promete resultado.

## 1. Grid e hierarquia

Container 1120px, 12 colunas. Nome 36px/600; registro 15px/400; preço 18px/600. Conteúdo em 8
colunas e disponibilidade em 4. Sem foto, banner, métricas promocionais ou cards aninhados.

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Dra. Nome Pública                                    ✓ Registro verificado│
│ Psicóloga · CRP 06/00000/AL · RQE quando houver                          │
│ Psicologia Clínica · Ansiedade                                           │
│                                                                          │
│ ┌─ atendimento: 8 col. ────────────┐  ┌─ próximos horários: 4 col. ────┐ │
│ │ Online                           │  │ qua., 9 dez · 09:00             │ │
│ │ Maceió/AL, quando presencial     │  │ qua., 9 dez · 10:00             │ │
│ │                                  │  │ qui., 10 dez · 14:00            │ │
│ │ Ofertas                          │  │                                │ │
│ │ Online · particular · R$ 150     │  │ Escolher horário →             │ │
│ │ Presencial · convênio · R$ 180   │  │                                │ │
│ │                                  │  │ O agendamento só termina após  │ │
│ │ Média 4,67 (3 avaliações)        │  │ login e confirmação.           │ │
│ └──────────────────────────────────┘  └────────────────────────────────┘ │
│ Informação de preço, sem pacote ou desconto. Nenhuma promessa de        │
│ resultado. O Acolhe não substitui atendimento médico.                    │
└──────────────────────────────────────────────────────────────────────────┘
```

Mobile: nome/registro, ofertas e depois horários, tudo em uma coluna. Cada horário tem alvo ≥44px;
a grade não cria scroll horizontal.

## 2. Dados e endpoints

- `GET /profissional/:id`: nome público, tipo, conselho/número/UF, RQE, especialidades,
  modalidades, cidade/UF, preço mínimo, média com 3+ avaliações e ofertas ativas.
- `GET /agenda/disponibilidade?profissionalId=:id&limite=6`: apenas slots livres da view.
- Selo abre `/confiavel`; perfis não regulamentados usam texto distinto de aprovação, sem conselho
  fictício.
- Preço por oferta, financiamento e local são apresentados sem promoção. Avaliações individuais e
  identidades nunca aparecem.

## 3. Ação de agendar

Cada horário leva a `/agendar?profissionalId=:id&ofertaId=:oferta&inicio=:slot`, mantendo a escolha.
**Trava de navegação:** esses links só entram quando `/agendar` existir. Se o perfil for entregue
antes, os horários são informativos e não haverá botão apontando para 404. Sem sessão, a futura
tela de agendamento conduz ao login com retorno preservado.

## 4. Estados

| Estado | Desenho |
|---|---|
| Carregando | nome e regiões de conteúdo com espera, `aria-busy=true` |
| Perfil inexistente/inelegível | “Perfil não encontrado” + voltar à busca; HTTP 404 real |
| Falha do perfil | mensagem curta + tentar de novo, sem tela branca |
| Sem oferta | identidade permanece; “Nenhuma oferta pública ativa” |
| Sem horário | “Nenhum horário livre nos próximos 30 dias”; ofertas continuam visíveis |
| Falha só da agenda | ofertas continuam; aviso localizado + tentar carregar horários novamente |
| Sucesso | ofertas e slots reais, com data/hora de `America/Maceio` |

## 5. Gate depois do aval

- Conferir todos os campos de RF006 e ausência de CPF, e-mail, telefone e endereço residencial.
- Testar 404, agenda vazia/erro independente, preço e formatação brasileira.
- Testing Library + axe; 360px sem scroll; nenhum link para rota inexistente.
