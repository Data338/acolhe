# Esqueleto de layout — Registro verificado (F8.2, proposta)

**Status:** aguardando aprovação do operador · **Spec:** `docs/specs/0009-front-end.md` (D18)
**Rota:** `/confiavel` · **Sem sessão** · **Conteúdo estático, sem API** · **Fonte:** PRD RF002/RF005

## 0. Função única

Explicar **o que o selo verifica e o que ele não garante**. Não é página institucional, cadastro ou
venda; a única ação ao final é voltar à busca.

## 1. Estrutura

Container de leitura com 720px dentro do grid de 1120px. Título 36px/600 desktop e 30px mobile;
subtítulos 20px/600; corpo 17px/400. Verde profundo só no pequeno selo e nas marcas de verificação.

```text
┌──────────────────────────────────────────────────────────────────┐
│ Registro verificado                                              │
│ O que conferimos antes de um profissional aparecer na busca.     │
│                                                                  │
│ ✓ Registro verificado                                            │
│ Conselho compatível com a profissão, situação ATIVA, evidência   │
│ e data registradas. Psiquiatria também exige RQE verificado.     │
│                                                                  │
│ Duas situações, dois selos                                       │
│ ┌──────────────────────────────────────────────────────────────┐ │
│ │ Profissão regulamentada                                      │ │
│ │ Exibe conselho, número e UF. Ex.: Psicóloga · CRP 06/00000. │ │
│ └──────────────────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────────────────┐ │
│ │ Profissão não regulamentada                                  │ │
│ │ Psicanalista e counselor: aprovação própria, sem conselho    │ │
│ │ fictício e sem título de psicólogo.                          │ │
│ └──────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ O selo não garante                                               │
│ Resultado de tratamento, qualidade clínica, disponibilidade ou   │
│ recomendação. Não compra posição na busca.                       │
│                                                                  │
│ [ Voltar para a busca ]                                          │
└──────────────────────────────────────────────────────────────────┘
```

## 2. Regras de conteúdo

- Dizer que a verificação registra **fonte, data e evidência**, sem sugerir scraping em tempo real.
- Para profissão regulamentada: conselho compatível + registro ATIVO; psiquiatra também exige RQE.
- Para psicanalista/counselor: selo distinto de aprovação e aviso de profissão não regulamentada.
- Nunca usar “certificado de qualidade”, “confiança garantida” ou promessa de resultado.
- Não exibir número fictício como se fosse um perfil real: o exemplo fica explicitamente marcado.

## 3. Estados e responsivo

Página estática: não há carregando, vazio ou erro. Em 360px, os dois blocos ficam em uma coluna,
sem tabela e sem scroll lateral. Link final com alvo ≥44px. Contraste AA e foco visível.

## 4. Gate depois do aval

- Conferir literalmente RF002 regras 1–7 e RF005 regra 1.
- Teste de renderização + axe; revisão de PT-BR e ausência de promessa clínica.
- Nenhuma implementação antes da aprovação deste esqueleto.
