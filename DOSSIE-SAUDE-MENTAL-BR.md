# Dossiê — Saúde mental no Brasil
### Base factual para modelagem de requisitos e schema (NestJS + PostgreSQL)
**Versão:** 27/11/2026 · **Autor:** Kedr · **Escopo:** psicologia, psiquiatria, SUS/RAPS, rede privada, convênios, LGPD, publicidade, crise, mercado e dados de apoio.

---

## Como ler este documento

| Marca | Significado |
|---|---|
| **FATO** | Verificado em fonte primária (lei, resolução, portaria, API oficial) ou em duas fontes independentes. |
| **INTERPRETAÇÃO** | Dedução jurídica/técnica minha a partir do fato. Não é texto de lei. |
| **NÃO CONFIRMADO** | Indício plausível, sem fonte primária localizada até 27/11/2026. Não usar como regra de negócio sem validar. |
| **RISCO** | Ponto que pode gerar sanção, processo ou retrabalho de schema. |

Fontes numeradas no fim (`[S1]`…`[S35]`). Toda afirmação com número de norma tem link correspondente.

---

## Sumário executivo — 12 achados que mudam o modelo

1. **Psicólogo sem CRP não pode anunciar “psicoterapia”** usando título/ técnicas privativas. O app precisa de `conselho` + `numero_registro` + `status_registro` e bloquear publicação sem verificação. **[S6][S17]**
2. **Psiquiatra = CRM + RQE.** CRM sozinho não prova especialidade. O schema precisa separar `registro_profissional` (CRM) de `especialidade_registrada` (RQE). **[S7]**
3. **Psicanalista e “counselor” não são profissões regulamentadas** no Brasil. Podem existir no app, mas sem título de psicólogo e com aviso claro. **[S6][S17]**
4. **Telepsicologia mudou em 31/08/2024:** Res. CFP 09/2024 revogou a 11/2018 e a 011/2012, acabou o cadastro e-Psi; basta CRP ativo + responsabilidade técnica + registro por 5 anos. **[S14]**
5. **Telemedicina:** Res. CFM 2.314/2022 + Lei 14.510/2022. Primeira consulta pode ser virtual; gravação **não** é obrigatória; prontuário e consentimento são. **[S3][S18]**
6. **SUS não se “agenda” como particular.** O fluxo é UBS/CAPS → regulação (SISREG/central de regulação). Um app privado só pode fazer diretório, orientação e encaminhamento — não reservar vaga SUS sem integração formal. **[S10][S11]**
7. **CAPS é tipo CNES 70.** Dá para popular o diretório SUS com a API oficial do CNES (JSON, campo `codigo_tipo_unidade = 70`). **[S20][S34]**
8. **ANS não é “sessão ilimitada” nem “12 para todo mundo”.** O Rol (RN 465/2021) cobre psicoterapia conforme DUT: **DUT 105 = 12 sessões/ano** (pré-cirúrgico/ostomia); **DUT 106 = 40 sessões/ano** (F20–F29, F84, F50, F31/F33); **DUT 108 = 18 sessões/ano** (F40–F48 ansiedade, F51–F59, F90–F98, F80–F89, F30–F39, F10–F19, F60–F69); **DUT 137 = 2 consultas/ano por CID**. CIDs fora desses grupos não têm piso explícito. **[S13]**
9. **Coparticipação e reembolso não são a mesma coisa** e reembolso não é obrigatório por lei — é contrato. “Plano aceito” precisa ser modelado como **rede credenciada**, não texto livre. **[S5][S13]**
10. **Prontuário é o conflito central:** psicólogo guarda **5 anos** [S16]; médico guarda **20 anos** [S9][S18]. “Excluir conta” não pode apagar prontuário. O marketplace deve **não** ser dono da evolução de sessão. **[S4][S16]**
11. **Avaliação pública com estrelas é zona cinzenta:** não há norma federal que proíba explicitamente, mas CFP veda autopromoção e uso de caso clínico; CFM veda depoimento de paciente. Modelar rating público sem texto livre e com moderação. **[S17][S19]**
12. **Comissão por encaminhamento é vedada ao psicólogo** (CEPP art. 2º, “p”). Marketplace com 20% por sessão vive em risco ético; modelo SaaS é mais defensável. **[S17]**

---

# 1. Dores dos pacientes (o que dói, com evidência)

## 1.1 Evidência quantitativa

| Dor | Dado | Fonte | Confiança |
|---|---|---|---|
| **Custo** | 8 em cada 10 brasileiros veem custo como barreira a bons serviços de saúde; 76% consideram a espera por consulta longa | Ipsos — Monitor da Saúde 2026 [S25] | ALTA |
| **Custo (saúde mental)** | 49% já deixaram de buscar ajuda por não conseguir pagar consulta/terapia; 35% das famílias têm gasto com saúde mental | Pesquisa Serasa, divulgada na Gazeta da Semana [S27] | MÉDIA |
| **Desistência** | ~20% já desistiram de terapia por falta de dinheiro; 39,9% já fizeram terapia; 20,5% nunca cogitaram | CNN Brasil, 19/09/2025 [S26] | MÉDIA |
| **Prevalência** | Brasil com ~9,3% de prevalência de ansiedade (uma das maiores do mundo) | OMS via Agência Brasil [S24] | ALTA |
| **Tratamento** | 80% dos casos graves de saúde mental sem tratamento no mundo | OMS, citada por hospital [S24] | MÉDIA |
| **Espera** | 76% relatam espera longa por consulta | Ipsos 2026 [S25] | ALTA |

## 1.2 Dores qualitativas (mapeadas em fóruns, reclamações e literatura)

| Dor | Manifestação típica | Impacto no produto |
|---|---|---|
| **Não saber quem é “de verdade”** | “É psicólogo ou coach?”; “esse CRP existe?” | Selo de registro verificado + link para consulta pública |
| **Não saber qual profissional procurar** | psicólogo x psiquiatra x psicanalista; TCC x psicanálise | Busca por problema, abordagem, modalidade e faixa de preço |
| **Preço opaco** | “só descobre no WhatsApp”; “primeira sessão é grátis?” | Preço transparente por sessão e por pacote, sem “promoção” |
| **Logística** | deslocamento, horário comercial, fila | Filtro presencial/online + mapa + agenda real |
| **Medo do sigilo** | “isso fica registrado?”; “meu plano vê?” | Explicação de LGPD, controle de visibilidade, prontuário fora do marketplace |
| **Estigma** | medo de ser visto na recepção; medo de julgamento | Atendimento online, conteúdo educativo, identidade mínima |
| **Crise sem saída** | “não sei para onde ligar às 2h” | Botão de emergência com CVV 188, SAMU 192 e CAPS 24h |
| **Plano que “não cobre”** | negativa de psicoterapia; limite de sessões | Filtro por rede credenciada + explicação de DUT/coparticipação |

> **INTERPRETAÇÃO:** o produto não resolve “falta de profissional” — resolve **assimetria de informação, preço e acesso**. O schema deve favorecer busca e verificação, não “marketplace de reviews”.

---

# 2. Habilitação profissional — quem pode atender e com qual registro

## 2.1 Tabela de profissões

| Profissão | Pode atender saúde mental? | Registro | Base legal | O que o app deve exigir | Confiança |
|---|---|---|---|---|---|
| **Psicólogo** | Sim, psicoterapia, avaliação psicológica, diagnóstico psicológico | **CRP** (Conselho Regional de Psicologia) | Lei 4.119/1962 [S6]; Código de Ética [S17] | CRP ativo + número + região; verificação no Cadastro Nacional do CFP [S32] | ALTA |
| **Médico psiquiatra** | Sim, diagnóstico, prescrição, internação, psicoterapia | **CRM** + **RQE** em Psiquiatria | Lei 3.268/1957 [S7]; regras CFM [S18] | CRM ativo + RQE; separar os dois campos | ALTA |
| **Médico não psiquiatra** | Pode atender saúde mental geral, mas não se anunciar como psiquiatra | CRM | Lei 3.268/1957 [S7] | CRM; `especialidade = CLINICA_MEDICA` ou outra | ALTA |
| **Terapeuta ocupacional** | Sim, em reabilitação psicossocial, integração sensorial, saúde mental | **CREFITO** | Decreto-Lei 938/1969 + Lei 6.316/1975 | CREFITO ativo | ALTA |
| **Assistente social** | Sim, no campo socioassistencial e saúde mental (não faz psicoterapia) | **CRESS** | Lei 8.662/1993 [S8] | CRESS ativo | ALTA |
| **Enfermeiro(a)** | Sim, cuidado de enfermagem em saúde mental; não faz psicoterapia | **COREN** | Lei 7.498/1986 | COREN ativo | ALTA |
| **Psicanalista** | Pode exercer psicanálise, mas **não é profissão regulamentada** no Brasil; não pode usar título de psicólogo | Nenhum conselho federal específico | Não há lei federal regulamentadora; CFP/CFM regulam psicologia/medicina [S6][S17] | `tipo = PSICANALISTA`, `conselho = NENHUM`, aviso “profissão não regulamentada” | MÉDIA |
| **Counselor / terapeuta holístico / coach** | Não é profissão de saúde regulamentada; não pode fazer psicoterapia nem usar CRP | Nenhum | Não há regulamentação federal | Bloquear ou marcar como `NAO_REGULAMENTADO`; nunca permitir “psicoterapia” | MÉDIA |
| **Estudante de psicologia** | Só sob supervisão e em estágio formal | CRP do supervisor | Lei 4.119/1962; Res. CFP | Não pode ter perfil autônomo | ALTA |

> **FATO:** o título “psicólogo” e o exercício privativo são protegidos pela Lei 4.119/1962 [S6]. **INTERPRETAÇÃO:** quem não tem CRP não pode anunciar “psicoterapia” como serviço psicológico; pode, no máximo, oferecer “acompanhamento” de outra natureza, sem prometer tratamento.

## 2.2 Formato e validação de registro

| Conselho | Formato típico | Onde validar | API pública? |
|---|---|---|---|
| **CRP** | `06/12345` (região/inscrição) — 2 dígitos + 5 a 6 dígitos | Cadastro Nacional de Profissionais de Psicologia (CFP) [S32] | **Não documentada** — consulta web; exige ETL/scraping ou validação manual |
| **CRM** | `CRM-SP 123456` (UF + número) | Portal de consulta do CFM / CRM regional [S33] | **Não documentada** — cada regional tem portal próprio |
| **RQE** | `RQE 12345` | Mesmo portal do CRM | Não |
| **CREFITO** | `CREFITO-3 12345` | Portal do CREFITO | Não |
| **CRESS** | `CRESS 12345` | Portal do CRESS | Não |

**Implicação de schema:**
```sql
-- não guardar "conselho" como string livre
tipo_conselho ENUM ('CRP','CRM','CREFITO','CRESS','COREN','NENHUM');
-- registro com validade e evidência
registro_profissional (
  id, profissional_id, tipo_conselho, numero, uf, especialidade,
  status ENUM ('ATIVO','SUSPENSO','CANCELADO','NAO_VERIFICADO'),
  verificado_em, fonte_verificacao, evidencia_url
);
```
**CHECK:** `tipo_conselho = 'CRP'` exige `numero ~ '^[0-9]{2}/[0-9]{5,6}$'`; `CRM` exige `uf` de 2 letras e `numero` numérico.

## 2.3 Publicidade de “psicoterapia” sem CRP

| Situação | Pode? | Fundamento | Confiança |
|---|---|---|---|
| Pessoa sem CRP anuncia “psicoterapia” | **Não** | Lei 4.119/1962; CEPP art. 2º (exercício ilegal) [S6][S17] | ALTA |
| Psicanalista sem CRP anuncia “psicanálise” | Pode, com cautela | Profissão não regulamentada; não pode usar título de psicólogo | MÉDIA |
| Coach anuncia “terapia” ou “tratamento de ansiedade” | **Risco alto** | Pode configurar exercício ilegal e publicidade enganosa (CDC art. 37) | MÉDIA |
| Profissional com CRP anuncia “psicoterapia” | Pode | CEPP art. 20, desde que sem preço como propaganda, promessa de resultado ou autopromoção [S17] | ALTA |

**Regra de produto:** o campo `pode_anunciar_psicoterapia` é derivado, nunca digitado:
`tipo = PSICOLOGO AND registro.status = ATIVO` → `true`; senão `false`.

---

# 3. Teleatendimento

## 3.1 Psicologia — Resolução CFP nº 09/2024

| Item | Regra | Fonte | Impacto no schema |
|---|---|---|---|
| Norma vigente | **Res. CFP 09/2024**, em vigor desde 31/08/2024; revoga 11/2018 e 011/2012 | [S14] | `versao_termo_telepsicologia` |
| Cadastro e-Psi | **Não é mais necessário** | [S14] | Remover campo `registro_e_psi` |
| Requisito | CRP ativo + responsabilidade técnica + qualificação para TDIC | [S14] | `crp_ativo = true` no agendamento online |
| Ferramenta | Não há ferramenta obrigatória; o profissional escolhe e responde pela segurança | [S14] | `plataforma_video`, `criptografia`, `dpia` |
| Registro | Guarda do registro documental por **5 anos** (ou prazo legal específico) | [S14][S16] | `retencao_registro_ate` |
| Criança/adolescente | Autorização de ao menos um responsável legal (CEPP art. 8º) | [S14][S17] | `responsavel_legal_id` obrigatório |
| Crise | Profissional deve ter contatos de serviços de saúde da região do paciente e plano de crise | [S14] | `contato_emergencia`, `plano_crise` |
| Contrato | Res. CFP 13/2022 exige contrato (verbal ou escrito) para psicoterapia; recomendação de escrito | [S14][S15] | `contrato_aceito_em`, `contrato_url` |
| Prontuário | Registro documental obrigatório, meio seguro | [S14][S16] | fora do marketplace (ver §5) |

> **FATO:** a Res. 09/2024 não fixa tecnologia, mas exige que o profissional avalie sigilo, privacidade e viabilidade. **INTERPRETAÇÃO:** a plataforma que fornece a sala de vídeo assume corresponsabilidade prática pela segurança; precisa de DPIA e criptografia.

## 3.2 Medicina — Res. CFM 2.314/2022 + Lei 14.510/2022

| Item | Regra | Fonte | Impacto |
|---|---|---|---|
| Base legal | Lei 14.510/2022 inclui telessaúde no SUS para todas as profissões regulamentadas | [S3] | `modalidade = TELESSERVICO` |
| Teleconsulta | Permitida em tempo real (síncrona) e assíncrona | [S18] | `tipo_teleconsulta` |
| Primeira consulta | Pode ser virtual, atendidas condições técnicas | [S18] | `primeira_consulta_online = true` |
| Gravação | **Não é obrigatória**; mesmo princípio da consulta presencial | [S18] | Não exigir `gravacao_url` |
| Prontuário | Dados e imagens preservados conforme CFM/LGPD | [S18] | `prontuario_id` (se integrado) |
| Compartilhamento | Só com consentimento livre e esclarecido do paciente | [S18] | `consentimento_compartilhamento` |
| Documentos | Receita/atestado com assinatura digital ICP-Brasil (Res. CFM 2.381/2024) | [S18] | `assinatura_digital` |

## 3.3 O que a plataforma é obrigada a guardar e por quanto tempo

| Dado | Prazo | Base | Observação |
|---|---|---|---|
| Registro documental psicológico | **5 anos** | Res. CFP 001/2009 [S16] | Pode ser maior se lei específica |
| Prontuário médico | **20 anos** | Res. CFM 1.821/2007 + Lei 13.787/2018 [S9][S18] | Digitalização com certificação |
| Logs de acesso (Marco Civil) | **6 meses** | Lei 12.965/2014, art. 15 | Aplicável a provedor de aplicação |
| Dados de cadastro/transação | Enquanto necessário + prazos legais | LGPD art. 16 [S4] | Não há prazo único |
| Gravação de sessão | Só com consentimento específico | LGPD art. 11 [S4] | Não é obrigatória |

> **RISCO:** guardar gravação “por padrão” é coleta de dado sensível sem base legal específica. Se não há necessidade clínica, **não gravar**.

---

# 4. SUS e rede pública (RAPS)

## 4.1 Como o cidadão acessa

| Porta de entrada | Função | Encaminha para | Fonte |
|---|---|---|---|
| **UBS** | Acolhimento, cuidado em saúde mental, encaminhamento | CAPS, ambulatório, hospital | Portaria 3.088/2011 [S11] |
| **CAPS** | Atenção psicossocial especializada, PTS, grupos, medicação | UBS, hospital, SRT | [S11][S12] |
| **UPA / SAMU 192** | Urgência e emergência | CAPS 24h / hospital | [S11] |
| **Hospital geral** | Internação psiquiátrica breve | CAPS | [S11] |
| **Regulação (SISREG)** | Autoriza vaga em serviço especializado | Serviço executante | [S10] |

**Fluxo real:**
```
Paciente → UBS (acolhimento) → avaliação → encaminhamento → central de regulação (SISREG)
        → vaga autorizada → CAPS/ambulatório → contrarreferência para UBS
```
**FATO:** a RAPS é organizada por ponto de atenção e a regulação é municipal/estadual [S10][S11].
**INTERPRETAÇÃO:** um app privado **não pode** “agendar SUS” sem convênio com a gestão. Pode: (a) diretório de serviços; (b) orientação de fluxo; (c) registrar encaminhamento e status; (d) notificar o paciente.

## 4.2 CAPS — modalidades

| Modalidade | Público | Funcionamento | Porte populacional | Fonte |
|---|---|---|---|---|
| CAPS I | Transtornos mentais graves e persistentes + uso de substâncias, todas as idades | Dias úteis | > 20 mil hab. | [S11] |
| CAPS II | Adultos, transtornos graves e persistentes | Dias úteis | > 70 mil hab. | [S11] |
| CAPS III | Adultos, graves e persistentes | **24h**, inclusive feriados | > 200 mil hab. | [S11] |
| CAPS AD | Álcool e outras drogas | Dias úteis | > 70 mil hab. | [S11] |
| CAPS AD III | Álcool/drogas com cuidados contínuos | **24h**, até 12 leitos | > 200 mil hab. | [S11] |
| CAPS i | Crianças e adolescentes | Dias úteis | > 150 mil hab. | [S11] |

> Observação: a Portaria 3.088/2011 lista “CAPS I” duas vezes (erro de redação); a modalidade infantil é usualmente designada **CAPS i** [S11].

## 4.3 Identificar serviço SUS em dados oficiais

| Campo CNES | Uso | Exemplo |
|---|---|---|
| `codigo_cnes` | Chave do estabelecimento | 7 dígitos |
| `codigo_tipo_unidade` | **70 = CAPS** | [S34] |
| `descricao_natureza_juridica_estabelecimento` | Natureza jurídica | 1244 (municipal), 2062 (privada) |
| `tipo_gestao` | Municipal/Estadual/Dupla | `M`, `E`, `D` |
| `descricao_esfera_administrativa` | Esfera | MUNICIPAL, ESTADUAL, FEDERAL |
| `estabelecimento_faz_atendimento_ambulatorial_sus` | Atende SUS? | SIM/NÃO |
| `codigo_municipio` | IBGE | 355030 |
| `latitude/longitude` | Geo | -23.5… |
| `data_atualizacao` | Frescor | 2025-09-03 |

**FATO:** o CNES é atualizado mensalmente e a API de dados abertos entrega JSON paginável [S20].
**INTERPRETAÇÃO:** para seed, usar snapshot com `data_atualizacao`; para produção, ETL mensal — não consultar a API a cada request.

## 4.4 API CNES — como usar

```
GET https://apidadosabertos.saude.gov.br/cnes/estabelecimentos
```
Resposta (verificada em 27/11/2026): JSON com array `estabelecimentos`, campos acima [S20].
- **Não há** endpoint público documentado de “tipos de estabelecimento” nem de “profissionais” na mesma API (testado: 404).
- Para o mapa tipo→descrição, usar a tabela oficial do CNES/DATASUS [S34][S35].
- Paginação: verificar `limit`/`offset` na documentação do portal; o volume nacional é grande — filtrar por UF/município.

---

# 5. Convênios e ANS

## 5.1 Cobertura obrigatória

| Item | Regra | Fonte | Confiança |
|---|---|---|---|
| Rol | **Taxativo** (RN 465/2021, art. 2º) | [S13] | ALTA |
| Psicoterapia | Cobertura obrigatória na segmentação ambulatorial, conforme Anexo | RN 465/2021, art. 18, IV [S13] | ALTA |
| Sessão com psicólogo | **DUT 105: 12 sessões/ano** apenas para critérios pré-cirúrgicos/ostomia (esterilização, bariátrica, implante coclear, ostomia) | [S13] | ALTA |
| Sessão com psicólogo e/ou TO | **DUT 106: 40 sessões/ano** para F20–F29, F84, F50 e F31/F33 | [S13] | ALTA |
| Sessão de psicoterapia | **DUT 108: 18 sessões/ano** para F40–F48 (ansiedade), F51–F59, F90–F98, F80–F89, F30–F39, F10–F19, F60–F69 | [S13] | ALTA |
| Consulta/avaliação | **DUT 137: 2 consultas/ano por CID** apresentado | [S13] | ALTA |
| Fora dos grupos de CID | Não há piso explícito na DUT; cobertura existe, mas o número não é fixado pela norma | [S13] | MÉDIA |
| Psiquiatria | Consulta médica coberta; procedimentos de saúde mental cobertos | RN 465/2021, art. 10 [S13] | ALTA |
| Autolesão/tentativa de suicídio | Cobertura obrigatória, tratada como acidente pessoal | RN 465/2021, art. 10, §§1º-2º [S13] | ALTA |
| Internação psiquiátrica | Coberta; coparticipação só nos termos do contrato | RN 465/2021, art. 19, II [S13] | ALTA |

> **Correção importante (verificada no Anexo II da RN 465/2021):** circulam duas simplificações erradas: “ANS cobre sessões ilimitadas” e “ANS cobre 12 sessões/ano para todos”. O texto real é:
> - **DUT 105** — 12 sessões/ano **somente** para pacientes candidatos a esterilização, bariátrica, implante coclear ou ostomia.
> - **DUT 106** — 40 sessões/ano para esquizofrenia (F20–F29), transtornos globais do desenvolvimento (F84), transtornos alimentares (F50) e transtornos do humor (F31/F33).
> - **DUT 108** — 18 sessões/ano para transtornos neuróticos/ansiedade (F40–F48), síndromes comportamentais (F51–F59), transtornos da infância/adolescência (F90–F98), desenvolvimento psicológico (F80–F89), humor (F30–F39), substâncias (F10–F19) e personalidade (F60–F69).
> - **DUT 137** — 2 consultas/ano por CID para avaliação.
> - Fora desses grupos de CID, o procedimento está no Rol, mas a DUT não fixa piso; a cobertura é indicada pelo profissional e não pode ser negada por conveniência. [S13]

## 5.2 Coparticipação x reembolso

| Conceito | O que é | Obrigatório? | Onde mora no schema |
|---|---|---|---|
| **Cobertura** | Procedimento coberto pelo plano | Sim, se estiver no Rol e na segmentação | `cobertura_plano` |
| **Coparticipação** | Percentual pago pelo beneficiário a cada uso | Permitida, com regras (ex.: internação psiquiátrica) | `coparticipacao_percentual` |
| **Reembolso** | Plano devolve valor pago ao prestador fora da rede | **Não é obrigatório**; depende de contrato | `reembolso_config` |
| **Rede credenciada** | Prestadores contratados pela operadora | É o que define “aceita o plano” | `rede_credenciada` (N:N) |

## 5.3 Como modelar “planos aceitos” sem errar

**Errado:**
```sql
profissional.planos_aceitos TEXT  -- "Unimed, Bradesco, SulAmérica"
```
**Certo:**
```sql
operadora(id, ans_registro, nome)
plano(id, operadora_id, codigo, segmentacao, abrangencia)
contrato_rede(id, operadora_id, prestador_id, tipo, vigencia_inicio, vigencia_fim)
profissional_plano(profissional_id, plano_id, aceita, coparticipacao, fonte, verificado_em)
```
**Regras:**
- “Aceita” só é verdadeiro se existir `contrato_rede` vigente ou `profissional_plano.aceita = true` com fonte.
- Segmentação importa: plano ambulatorial cobre psicoterapia; hospitalar sem ambulatorial pode não cobrir.
- Carência e CPT (doença preexistente) mudam a resposta.
- **Nunca** prometer cobertura; exibir “consulte a operadora”.

---

# 6. LGPD, sigilo e prontuário

## 6.1 Base legal

| Tema | Regra | Fonte | Impacto |
|---|---|---|---|
| Dado de saúde | **Dado pessoal sensível** | LGPD art. 5º, II [S4] | Criptografia, DPIA, acesso restrito |
| Base legal | Consentimento **ou** tutela da saúde por profissionais/serviços de saúde **ou** obrigação legal | LGPD art. 11 [S4] | `base_legal` enum |
| Tutela da saúde | Pode ser feita por profissional de saúde/serviço de saúde | LGPD art. 11, §4º [S4] | Profissional é controlador do prontuário |
| Criança/adolescente | Melhor interesse + consentimento de responsável | LGPD art. 14 [S4] | `responsavel_legal` |
| Retenção | Até fim do tratamento + obrigação legal | LGPD art. 16 [S4] | `retencao_ate` |
| Exclusão | Direito do titular, mas não absoluto | LGPD art. 18 [S4] | Anonimizar, não deletar prontuário |

## 6.2 Prontuário — quem acessa e por quanto tempo

| Profissional | Prazo | Norma | Acesso |
|---|---|---|---|
| Psicólogo | **5 anos** | Res. CFP 001/2009 [S16] | Profissional, paciente (cópia), fiscalização CRP |
| Médico | **20 anos** | Res. CFM 1.821/2007 + Lei 13.787/2018 [S9][S18] | Médico, paciente, auditoria CFM |
| Clínica | Depende do profissional responsável | — | Não deve acessar conteúdo clínico |

**Conflito com “excluir conta”:**
```
Paciente pede exclusão → LGPD art. 18
        ↓
Existe prontuário com retenção legal (5/20 anos)
        ↓
Não pode apagar → anonimizar dados de cadastro, manter prontuário sob base legal
        ↓
Registrar a recusa fundamentada + trilha de auditoria
```
**FATO:** a LGPD não dá direito absoluto de eliminação quando há obrigação legal de retenção [S4, art. 16].
**INTERPRETAÇÃO:** o marketplace deve separar `dados_de_conta` (deletáveis) de `registro_clinico` (retenção legal, fora do marketplace).

## 6.3 Marketplace pode armazenar evolução de sessão?

| Opção | Risco | Recomendação |
|---|---|---|
| Marketplace guarda evolução | Vira controlador de dado sensível; aumenta superfície de vazamento; conflita com exclusão | **Não** |
| Profissional guarda em sistema próprio; marketplace só agenda/pagamento | Menor risco; profissional é controlador | **Sim** |
| Marketplace guarda “notas” criptografadas com chave do profissional | Risco médio; exige E2EE e contrato de operador | Só se houver demanda explícita |

**Regra de schema:** a tabela `prontuario`/`evolucao_sessao` **não deve existir** no banco do marketplace. No máximo `agendamento.observacao_nao_clinica`.

---

# 7. Publicidade e avaliações (crítico)

## 7.1 Psicologia — Código de Ética (Res. CFP 010/2005)

| Artigo | Regra | Efeito no produto |
|---|---|---|
| Art. 20, “a” | Pode promover serviços, com nome, CRP e título | Perfil público obrigatório |
| Art. 20, “b” | Não usar informação falsa, sensacionalista ou que fira sentimentos | Moderação de texto |
| Art. 20, “c” | Não prometer resultado | Bloquear “cura”, “garantia”, “100%” |
| Art. 20, “d” | **Não usar preço como forma de propaganda** | Sem “promoção”, “desconto”, “a partir de” |
| Art. 20, “e” | Não fazer diagnóstico/tratamento por meio de comunicação | Sem teleconsulta em comentário/post |
| Art. 20, “f” | Não fazer autopromoção em detrimento de outros | Sem ranking comparativo |
| Art. 20, “g” | Não expor casos que identifiquem pacientes | Sem “antes/depois”, sem print de paciente |
| Art. 2º, “p” | **Vedado receber/pagar porcentagem por encaminhamento** | Modelo de comissão por referral é risco |

## 7.2 Medicina — Res. CFM 2.336/2023

| Permitido | Proibido |
|---|---|
| Título, RQE, formação, endereço, horário | Superlativo (“melhor”, “referência”) |
| Preço de consulta, sem prazo/desconto/comparação | Depoimento de paciente |
| Conteúdo educativo | Prêmio como diferencial de mercado |
| Antes/depois com 4 elementos (problema, antes, depois, alerta) | Antes/depois sem os 4 elementos |
| Caso clínico desidentificado | Selfie com paciente como prova social |

Fonte: [S19].

## 7.3 Avaliação pública com estrelas — é lícito?

| Pergunta | Resposta | Confiança |
|---|---|---|
| Existe lei federal que proíba estrelas para profissional de saúde? | **Não localizei.** | MÉDIA |
| CFP permite? | O CEPP veda autopromoção e exposição de caso; não trata especificamente de “estrelas”. | MÉDIA |
| CFM permite? | A Res. 2.336/2023 veda **depoimento de paciente** com finalidade promocional; estrelas anônimas são zona cinzenta. | MÉDIA |
| Doctoralia faz? | Sim, com avaliações de pacientes. | ALTA |
| Risco de sanção? | Se a plataforma usar review como ranking promocional ou expuser caso clínico, sim. | MÉDIA |

**INTERPRETAÇÃO:** rating público de profissional de saúde **não é proibido por lei**, mas é **risco ético** se:
1. virar ranking de “melhor profissional”;
2. permitir texto que exponha caso clínico;
3. usar depoimento como propaganda;
4. permitir que o profissional solicite avaliação em massa.

**Recomendação de schema:**
```sql
avaliacao (
  id, agendamento_id UNIQUE,  -- só quem realizou pode avaliar
  nota INT CHECK (nota BETWEEN 1 AND 5),
  comentario TEXT,            -- moderado; ou NULL
  anonimato BOOLEAN,
  status ENUM ('PENDENTE','APROVADO','REJEITADO'),
  motivo_rejeicao
);
```
- **Não** criar `ranking_profissional`.
- **Não** exibir média antes de N avaliações.
- **Não** permitir avaliação sem `agendamento.realizado = true`.
- **Sim** permitir direito de resposta e denúncia.

---

# 8. Crise e emergência

| Obrigação | Existe? | Fonte | O que fazer |
|---|---|---|---|
| Telefone gratuito e sigiloso de apoio | **Sim** (política pública) | Lei 13.819/2019, art. 4º [S2] | Exibir **CVV 188** |
| Notificação compulsória de autolesão/tentativa | **Sim**, por estabelecimentos de saúde, sigilosa | Lei 13.819/2019, art. 6º [S2] | Profissional notifica; app não substitui |
| SAMU | 192 | Política pública | Exibir **192** |
| CAPS 24h | CAPS III / AD III | Portaria 3.088/2011 [S11] | Exibir serviços 24h no mapa |
| Dever legal específico de app | **Não localizado** | — | **NÃO CONFIRMADO** |
| Responsabilidade civil | Sim, por defeito do serviço | CDC art. 14; CC art. 927 | Disclaimer + protocolo + encaminhamento |

**Protocolo mínimo de crise (produto):**
1. Botão visível “Estou em crise” em todas as telas.
2. Card com CVV 188, SAMU 192, CAPS 24h mais próximo.
3. Nunca prometer sigilo absoluto em risco de vida (CEPP art. 10 permite quebra).
4. Se houver IA, **não** fazer triagem diagnóstica; apenas acolher e encaminhar.
5. Registrar `evento_crise` com timestamp e encaminhamento dado (sem detalhe clínico).

> **RISCO:** prometer “atendimento imediato” ou “salvamos vidas” sem plantão 24h é publicidade enganosa e aumenta a responsabilidade civil.

---

# 9. Mercado e referências

## 9.1 Plataformas ativas

| Plataforma | Modelo | Cobrança | Avaliação | Convênio | Fonte |
|---|---|---|---|---|---|
| **Zenklub** | Marketplace B2C/B2B | Plano básico sem mensalidade + **~20% por sessão** de cliente captado na plataforma | Não é o foco | Empresas/planos | [S30] |
| **Vittude** | Marketplace + B2B | Comissão por sessão | Não é o foco | Empresas | [S30] |
| **Psitto** | Marketplace | Assinatura/comissão | Não é o foco | Não | — |
| **Doctoralia** | Diretório + agendamento | Assinatura do profissional | **Sim, estrelas e reviews** | Filtro por convênio | [S31] |
| **Conexa** | Telemedicina B2B | Contrato com empresas/operadoras | Interna | Sim (B2B) | — |
| **Amparo** | Benefício corporativo | B2B | Não | Não | — |

## 9.2 Faixa de preço (referência de mercado, 2026)

| Serviço | Faixa | Fonte | Confiança |
|---|---|---|---|
| Psicólogo — iniciante | R$ 120–180/sessão | [S28] | MÉDIA |
| Psicólogo — experiente | R$ 200–300/sessão | [S28] | MÉDIA |
| Psicólogo — especialista | R$ 350+/sessão | [S28] | MÉDIA |
| Psicólogo — Sudeste/capital | ~R$ 250/sessão | [S28] | MÉDIA |
| Psicólogo — online | ~R$ 200 (vs. R$ 250 presencial) | [S28] | MÉDIA |
| Psiquiatra — particular | R$ 300–600/consulta | [S29] | MÉDIA |

> **NÃO CONFIRMADO:** não existe tabela nacional obrigatória de honorários. Os valores acima são pesquisa de mercado, não piso legal. O CFP não fixa preço; o Conselho apenas veda usar preço como propaganda [S17].

## 9.3 O que isso ensina para o modelo

- Preço é **atributo do profissional/serviço**, não do marketplace.
- Comissão por sessão é modelo dominante, mas **conflita com CEPP art. 2º, “p”** [S17]. Modelo SaaS (mensalidade) é mais defensável.
- Convênio não é “tag”; é **contrato de rede**.
- Rating é diferencial do Doctoralia, mas é o ponto de maior risco ético.

---

# 10. Dados de apoio para seed

| Fonte | Endpoint/arquivo | Formato | Licença | Volume | Uso |
|---|---|---|---|---|---|
| **CNES** | `https://apidadosabertos.saude.gov.br/cnes/estabelecimentos` [S20] | JSON | Dados abertos gov (Lei 12.527/2011) | ~500 mil estabelecimentos | Seed de clínicas/CAPS/hospitais |
| **CNES web** | `https://cnes.datasus.gov.br/` [S35] | HTML/CSV | Dados abertos | idem | Consulta e conferência |
| **IBGE localidades** | `https://servicodados.ibge.gov.br/api/v1/localidades/municipios` [S21] | JSON | Dados abertos | 5.570 municípios | Normalização de cidade/UF |
| **ViaCEP** | `https://viacep.com.br/ws/{cep}/json/` [S22] | JSON | Uso livre | — | Preenchimento de endereço |
| **CBO** | `http://www.mtecbo.gov.br/` | HTML | Governo | ~2.500 ocupações | Código de ocupação |
| **CFP — Cadastro Nacional** | `https://cadastro.cfp.org.br/` [S32] | HTML | Consulta pública | ~400 mil psicólogos | Verificação de CRP |
| **CRM** | Portal do CFM/regionais [S33] | HTML | Consulta pública | ~500 mil médicos | Verificação de CRM/RQE |

**Regras de seed:**
- CNES: filtrar `codigo_tipo_unidade = 70` para CAPS; usar `codigo_municipio` (IBGE) como FK.
- Normalizar `descricao_natureza_juridica_estabelecimento` para enum próprio.
- Guardar `fonte` e `data_atualizacao` em cada registro (proveniência).
- **Não** fazer scraping de CRP/CRM em tempo real sem avaliar termos de uso; preferir validação manual/parceria.

---

# 11. Implicações diretas no schema (o que muda de verdade)

## 11.1 Enums propostos

```sql
CREATE TYPE tipo_profissional AS ENUM (
  'PSICOLOGO','PSIQUIATRA','MEDICO_OUTRO','TERAPEUTA_OCUPACIONAL',
  'ASSISTENTE_SOCIAL','ENFERMEIRO','PSICANALISTA','COUNSELOR','OUTRO'
);
CREATE TYPE tipo_conselho AS ENUM ('CRP','CRM','CREFITO','CRESS','COREN','NENHUM');
CREATE TYPE status_registro AS ENUM ('ATIVO','SUSPENSO','CANCELADO','NAO_VERIFICADO');
CREATE TYPE modalidade AS ENUM ('PRESENCIAL','ONLINE','HIBRIDO');
CREATE TYPE financiamento AS ENUM ('PARTICULAR','CONVENIO','SUS','FILANTROPICO','SOCIAL');
CREATE TYPE tipo_estabelecimento AS ENUM (
  'CONSULTORIO','CLINICA_PRIVADA','CLINICA_POPULAR','CAPS_I','CAPS_II','CAPS_III',
  'CAPS_AD','CAPS_AD_III','CAPS_I_INFANTIL','UBS','UPA','HOSPITAL_GERAL',
  'HOSPITAL_PSIQUIATRICO','SRT','ONG'
);
CREATE TYPE status_agendamento AS ENUM (
  'SOLICITADO','AGUARDANDO_REGULACAO','CONFIRMADO','REALIZADO','FALTOU','CANCELADO'
);
CREATE TYPE origem_acesso AS ENUM (
  'DEMANDA_ESPONTANEA','UBS','CAPS','REGULACAO_SISREG','ENCAMINHAMENTO','TELEMEDICINA'
);
CREATE TYPE base_legal_lgpd AS ENUM (
  'CONSENTIMENTO','TUTELA_DA_SAUDE','OBRIGACAO_LEGAL','PROTECAO_DA_VIDA'
);
```

## 11.2 CHECKs que valem nota

| Regra | Implementação |
|---|---|
| Psicólogo exige CRP | `CHECK (tipo <> 'PSICOLOGO' OR tipo_conselho = 'CRP')` |
| Psiquiatra exige CRM + RQE | `CHECK (tipo <> 'PSIQUIATRA' OR (tipo_conselho='CRM' AND rqe IS NOT NULL))` |
| CRP formato | `CHECK (tipo_conselho <> 'CRP' OR numero ~ '^[0-9]{2}/[0-9]{5,6}$')` |
| CRM formato | `CHECK (tipo_conselho <> 'CRM' OR (uf ~ '^[A-Z]{2}$' AND numero ~ '^[0-9]{4,6}$'))` |
| CEP | `CHECK (cep ~ '^[0-9]{8}$')` |
| CNES | `CHECK (cnes ~ '^[0-9]{7}$')` |
| CNPJ | `CHECK (cnpj ~ '^[0-9]{14}$')` |
| Preço | `CHECK (preco_centavos >= 0)` |
| Duração | `CHECK (duracao_min > 0)` |
| Menor exige responsável | `CHECK (idade >= 18 OR responsavel_id IS NOT NULL)` |
| Consentimento LGPD | `NOT NULL` para dado sensível |
| Prontuário fora do marketplace | ausência de tabela `evolucao_sessao` |

## 11.3 Triggers definidas pelo usuário (requisito acadêmico)

| Trigger | Quando | O que faz |
|---|---|---|
| `trg_valida_registro_profissional` | BEFORE INSERT/UPDATE em `agendamento` | Bloqueia se profissional sem registro ATIVO |
| `trg_sem_overbooking` | BEFORE INSERT em `agendamento` | Impede dois agendamentos no mesmo slot |
| `trg_snapshot_preco` | BEFORE INSERT em `agendamento` | Congela `preco_centavos` vigente |
| `trg_audita_prontuario` | AFTER INSERT/UPDATE/DELETE em `registro_clinico` | Grava em `audit_log` |
| `trg_bloqueia_delete_paciente` | BEFORE DELETE em `paciente` | Converte em anonimização se houver registro clínico |
| `trg_valida_menor` | BEFORE INSERT em `agendamento` | Exige responsável legal |
| `trg_atualiza_media_avaliacao` | AFTER INSERT em `avaliacao` | Atualiza materialized view, não tabela |
| `trg_crise` | AFTER INSERT em `evento_crise` | Notifica equipe e registra encaminhamento |

## 11.4 Índices

```sql
CREATE INDEX idx_prof_uf_especialidade ON profissional (uf, especialidade);
CREATE INDEX idx_prof_modalidade ON profissional (modalidade);
CREATE INDEX idx_estab_municipio_tipo ON estabelecimento (codigo_municipio, tipo);
CREATE INDEX idx_agenda_prof_data ON agendamento (profissional_id, data_hora);
CREATE INDEX idx_avaliacao_prof_status ON avaliacao (profissional_id, status);
CREATE INDEX idx_rede_plano ON rede_credenciada (plano_id, prestador_id);
```

## 11.5 Roles e permissões

| Role | Pode | Não pode |
|---|---|---|
| `app_paciente` | Ver próprios dados, agendar, avaliar | Ver prontuário de outro, ver CRM de todos |
| `app_profissional` | Ver próprios agendamentos e pacientes | Ver dados de outro profissional |
| `app_clinica` | Ver agenda e faturamento agregado | Ver conteúdo clínico |
| `app_admin` | Gerir catálogo, moderar | Ler prontuário por padrão |
| `app_auditor` | Ler `audit_log` | Alterar dados |
| `etl_seed` | Escrever em tabelas de referência | Ler dado de paciente |

**Row-Level Security (RLS):** `paciente_id = current_setting('app.user_id')::uuid` para paciente; `profissional_id = ...` para profissional.

## 11.6 Views

| View | Conteúdo | Cuidado |
|---|---|---|
| `vw_profissional_publico` | Nome, CRP, especialidade, modalidade, preço | Sem CPF, sem endereço residencial |
| `vw_agenda_disponivel` | Slots livres | Sem dados de outro paciente |
| `vw_rede_credenciada` | Plano ↔ prestador vigente | Só contratos vigentes |
| `vw_avaliacao_agregada` | Média e contagem | Só avaliações aprovadas |
| `vw_caps_por_municipio` | CNES tipo 70 | Proveniência e data |

## 11.7 O que NÃO deve existir no banco

| Proibido | Por quê |
|---|---|
| `evolucao_sessao` / `prontuario` no marketplace | Dado sensível, retenção legal, exclusão de conta |
| `avaliacao.texto` sem moderação | Risco de expor caso clínico |
| `ranking_profissional` | Autopromoção/competição desleal |
| `preco_promocional` | CEPP veda preço como propaganda |
| `comissao_por_encaminhamento` | CEPP art. 2º, “p” |
| `diagnostico_publico` | Sigilo e LGPD |
| `gravacao_sessao` por padrão | Dado sensível sem base específica |
| `paciente.telefone` visível ao profissional antes do agendamento | Minimização |

---

## 11.8 Regras de cobertura ANS (por CID + DUT)

Cobertura **não** é booleano no plano. É regra por procedimento + CID + DUT + vigência.

```sql
CREATE TABLE cobertura_regra_ans (
  id UUID PRIMARY KEY,
  procedimento TEXT NOT NULL,   -- SESSÃO_COM_PSICOLOGO, SESSÃO_DE_PSICOTERAPIA, SESSÃO_COM_PSICOLOGO_TO, CONSULTA_AVALIACAO
  dut TEXT NOT NULL,            -- DUT_105, DUT_106, DUT_108, DUT_137
  cid_grupo TEXT NOT NULL,      -- 'F40-F48', 'F31', 'F33', 'F20-F29'...
  piso_anual INT NOT NULL,
  vigencia_inicio DATE NOT NULL,
  vigencia_fim DATE
);
```

| DUT | Procedimento | CID | Piso/ano |
|---|---|---|---|
| 105 | Sessão com psicólogo | Pré-cirúrgico/ostomia | 12 |
| 106 | Sessão com psicólogo e/ou TO | F20–F29, F84, F50, F31, F33 | 40 |
| 108 | Sessão de psicoterapia | F40–F48, F51–F59, F90–F98, F80–F89, F30–F39, F10–F19, F60–F69 | 18 |
| 137 | Consulta/avaliação | Qualquer CID da DUT 105/106 | 2 por CID |

**Regras de implementação:**
- Trigger de elegibilidade consulta `cid` da guia + `procedimento` + `dut` + vigência.
- **Nunca** criar CHECK que bloqueie sessão acima do piso: o piso é **mínimo**, não teto.
- Não debitar consulta de avaliação (DUT 137) no mesmo saldo da psicoterapia.
- Guardar o `cid` e a `dut` aplicada em cada guia — sem isso não há auditoria.

---

# 12. Decisões que preciso tomar (com recomendação)

| # | Decisão | Opções | Recomendação | Por quê |
|---|---|---|---|---|
| 1 | **Rating público** | (a) estrelas + texto; (b) só estrelas; (c) só “atendimento verificado”; (d) nenhum | **(c)** | Menor risco ético; ainda dá sinal de qualidade |
| 2 | **Prontuário no app** | (a) dentro; (b) integração; (c) fora | **(c)** | LGPD + retenção 5/20 anos + exclusão de conta |
| 3 | **Modelo de cobrança** | (a) % por sessão; (b) SaaS; (c) híbrido | **(b)** | CEPP veda comissão por encaminhamento |
| 4 | **Agendamento SUS** | (a) direto; (b) diretório + encaminhamento; (c) integração SISREG | **(b)** | Sem convênio formal, não há vaga |
| 5 | **Cobertura de plano** | (a) texto livre; (b) tabela de rede; (c) integração ANS | **(b)** | Evita promessa falsa |
| 6 | **Quem pode se cadastrar** | (a) todos; (b) só regulamentados; (c) regulamentados + psicanalista com aviso | **(c)** | Cobre mercado real sem exercício ilegal |
| 7 | **Menores** | (a) conta própria; (b) conta do responsável | **(b)** | LGPD art. 14 + CEPP art. 8º |
| 8 | **Crise** | (a) disclaimer; (b) protocolo + botão; (c) plantão próprio | **(b)** | Responsabilidade civil sem prometer o que não entrega |
| 9 | **Exclusão de conta** | (a) delete físico; (b) anonimizar + reter clínico | **(b)** | LGPD art. 16 |
| 10 | **Seed CNES** | (a) tempo real; (b) snapshot mensal | **(b)** | Volume e estabilidade |

---

# 13. Riscos legais do projeto

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| **Comissão por encaminhamento** | Alta | Sanção CFP/CFM + nulidade | Cobrar SaaS, não % por referral |
| **Vazamento de dado sensível** | Média | LGPD (multa até 2% do faturamento, limitada a R$ 50 mi) + dano moral | Criptografia, RLS, DPIA, pentest |
| **Rating expor caso clínico** | Média | Sanção ética + dano moral | Moderação + sem texto livre |
| **Profissional sem registro** | Alta | Exercício ilegal + responsabilidade solidária | Verificação obrigatória + bloqueio |
| **Promessa de resultado** | Média | CDC art. 37 + CFP | Política de conteúdo + moderação |
| **Crise sem protocolo** | Baixa/Média | CDC art. 14 + CC art. 927 | Botão + encaminhamento + log |
| **Prontuário no marketplace** | Média | LGPD + retenção | Fora do escopo |
| **Teleconsulta sem consentimento** | Média | CFM/CFP + LGPD | Termo específico + registro |
| **Publicidade de preço** | Média | CEPP art. 20, “d” | Preço informativo, sem “promoção” |
| **Scraping de CRP/CRM** | Média | Termos de uso + LGPD | Parceria ou validação manual |
| **Internação/urgência** | Baixa | Responsabilidade civil | Não oferecer; encaminhar |

---

# 14. Respostas diretas ao questionário do analista

| # | Pergunta | Resposta curta |
|---|---|---|
| 1 | Quem pode atender e com qual registro? | Psicólogo (CRP), psiquiatra (CRM+RQE), TO (CREFITO), assistente social (CRESS), enfermeiro (COREN); psicanalista/counselor sem conselho regulamentador. |
| 2 | Como validar CRP/CRM? | Consulta pública no CFP e no CRM; **não há API pública documentada**; exige ETL/manual. |
| 3 | Sem CRP pode anunciar “psicoterapia”? | Não. Lei 4.119/1962 + CEPP. |
| 4 | Resolução CFP de online? | **Res. CFP 09/2024** (revogou 11/2018 e 011/2012); sem e-Psi; CRP ativo; registro 5 anos. |
| 5 | Telemedicina? | Res. CFM 2.314/2022 + Lei 14.510/2022; primeira consulta online permitida; gravação não obrigatória. |
| 6 | O que guardar e por quanto tempo? | Psicólogo 5 anos; médico 20 anos; logs 6 meses. |
| 7 | Como acessa o SUS? | UBS/CAPS → regulação (SISREG); app não agenda direto. |
| 8 | Como identificar SUS? | CNES tipo 70 = CAPS; natureza jurídica, gestão, esfera. |
| 9 | API CNES? | `apidadosabertos.saude.gov.br/cnes/estabelecimentos` (JSON). |
| 10 | Cobertura ANS? | RN 465/2021; DUT 105 = 12 sessões/ano (pré-cirúrgico/ostomia); DUT 106 = 40 (F20–F29, F84, F50, F31/F33); DUT 108 = 18 (F40–F48, F51–F59, F90–F98, F80–F89, F30–F39, F10–F19, F60–F69); DUT 137 = 2 consultas/ano por CID. |
| 11 | Coparticipação x reembolso? | Coparticipação é % por uso; reembolso é contratual, não obrigatório. |
| 12 | Como modelar planos? | Tabela de rede credenciada (N:N), não texto livre. |
| 13 | LGPD? | Dado sensível; consentimento ou tutela da saúde; menores com responsável. |
| 14 | Prontuário x exclusão? | Retenção legal impede delete; anonimizar cadastro. |
| 15 | Marketplace guarda evolução? | Não. Profissional é controlador. |
| 16 | Publicidade CFP? | Sem preço como propaganda, sem promessa, sem autopromoção. |
| 17 | Publicidade CFM? | Res. 2.336/2023: sem depoimento, sem superlativo. |
| 18 | Rating é lícito? | Não há proibição legal explícita; risco ético se ranking/depoimento. |
| 19 | Crise? | CVV 188, SAMU 192, CAPS 24h; notificação compulsória é do estabelecimento de saúde. |
| 20 | Plataformas? | Zenklub (~20%/sessão), Vittude, Psitto, Doctoralia, Conexa, Amparo. |
| 21 | Preços? | Psicólogo R$ 120–350; psiquiatra R$ 300–600 (mercado, 2026). |
| 22 | Seed? | CNES, IBGE, ViaCEP, CBO; licença de dados abertos. |

---

# 15. Fontes

| ID | Fonte | URL |
|---|---|---|
| S1 | Lei 10.216/2001 — Reforma Psiquiátrica | https://www.planalto.gov.br/ccivil_03/leis/leis_2001/l10216.htm |
| S2 | Lei 13.819/2019 — Prevenção da automutilação e suicídio | https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2019/lei/l13819.htm |
| S3 | Lei 14.510/2022 — Telessaúde | https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2022/lei/l14510.htm |
| S4 | Lei 13.709/2018 — LGPD | https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm |
| S5 | Lei 9.656/1998 — Planos de saúde | https://www.planalto.gov.br/ccivil_03/leis/l9656.htm |
| S6 | Lei 4.119/1962 — Profissão de psicólogo | https://www.planalto.gov.br/ccivil_03/leis/l4119.htm |
| S7 | Lei 3.268/1957 — Conselhos de Medicina | https://www.planalto.gov.br/ccivil_03/leis/l3268.htm |
| S8 | Lei 8.662/1993 — Serviço Social | https://www.planalto.gov.br/ccivil_03/leis/l8662.htm |
| S9 | Lei 13.787/2018 — Prontuário eletrônico | https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13787.htm |
| S10 | Decreto 7.508/2011 — Regulamenta a Lei 8.080 | https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2011/decreto/d7508.htm |
| S11 | Portaria 3.088/2011 — RAPS | https://bvsms.saude.gov.br/bvs/saudelegis/gm/2011/prt3088_23_12_2011_rep.html |
| S12 | Portaria 336/2002 — CAPS | https://bvsms.saude.gov.br/bvs/saudelegis/gm/2002/prt0336_19_02_2002.html |
| S13 | RN 465/2021 — Rol ANS | https://bvsms.saude.gov.br/bvs/saudelegis/ans/2021/res0465_02_03_2021.html |
| S14 | Res. CFP 09/2024 — TDIC (FAQ CRP-SC) | https://site.crpsc.org.br/perguntas-frequentes/atendimento-online/ |
| S15 | Res. CFP 13/2022 — Psicoterapia | https://site.cfp.org.br/resolucao-sobre-psicoterapia-e-publicada-no-diario-oficial-da-uniao/ |
| S16 | Res. CFP 001/2009 — Registro documental | https://site.cfp.org.br/wp-content/uploads/2009/04/resolucao2009_01.pdf |
| S17 | Código de Ética do Psicólogo (Res. CFP 010/2005) | https://spsicologos.com/codigo-de-etica-profissional-do-psicologo/ |
| S18 | Res. CFM 2.314/2022 — Telemedicina | https://crmma.org.br/noticias/resolucao-cfm-no-2-314-2022-telemedicina-servicos-mediados-por-tecnologias-de-comunicacao/ |
| S19 | Res. CFM 2.336/2023 — Publicidade médica | https://www.salteclinic.com/blog/marketing-medico-cfm-2336-o-que-pode-postar |
| S20 | API CNES — Dados Abertos SUS | https://apidadosabertos.saude.gov.br/cnes/estabelecimentos |
| S21 | IBGE — Localidades | https://servicodados.ibge.gov.br/api/v1/localidades/municipios |
| S22 | ViaCEP | https://viacep.com.br/ws/01310100/json/ |
| S23 | ANS — O que o plano deve cobrir | https://www.gov.br/ans/pt-br/assuntos/consumidor/o-que-seu-plano-deve-cobrir |
| S24 | OMS/PAHO — Saúde mental | https://www.paho.org/pt/noticias/17-6-2022-oms-destaca-necessidade-urgente-transformar-saude-mental-e-atencao |
| S25 | Ipsos — Monitor da Saúde 2026 | https://www.ipsos.com/pt-br/8-em-cada-10-brasileiros-veem-custo-como-barreira-ao-acesso-bons-servicos-de-saude-no-pais |
| S26 | CNN Brasil — custo da terapia (2025) | https://www.cnnbrasil.com.br/saude/quase-20-dos-brasileiros-ja-desistiram-de-terapia-por-falta-de-dinheiro/ |
| S27 | Serasa — gastos com saúde mental | https://gazetadasemana.com.br/noticia/190756/gastos-com-saude-mental-integram-financas-de-pelo-menos-35-das-familias-brasileiras-revela-pesquisa-da-serasa |
| S28 | Psicotime — preços 2026 | https://www.psicotime.com/blog/quanto-cobrar-pela-sessao-de-terapia-em-2026 |
| S29 | Vagas para Médicos — salário/consulta psiquiatra | https://vagasparamedicos.com.br/guias/quanto-ganha-um-psiquiatra/ |
| S30 | Zenklub/Vittude — modelo de comissão | https://linksingular.com/psychology/pt/blog/zenklub-vittude-ou-consultorio-proprio |
| S31 | Doctoralia — avaliações | https://www.doctoralia.com.br/ |
| S32 | CFP — Cadastro Nacional de Profissionais | https://cadastro.cfp.org.br/ |
| S33 | CFM — Consulta de médicos | https://portal.cfm.org.br/ |
| S34 | Portaria SAS 481/2010 — CNES tipo 70 | https://bvsms.saude.gov.br/bvs/saudelegis/sas/2010/prt0481_20_09_2010_comp.html |
| S35 | CNES/DATASUS | https://cnes.datasus.gov.br/ |

---

## Nota final de honestidade

Este dossiê foi montado com **fontes primárias** para o núcleo legal (leis, resoluções, portarias) e **fontes secundárias** para mercado, preços e dores. Onde a fonte é secundária, marquei **MÉDIA**. Onde não achei norma, marquei **NÃO CONFIRMADO** em vez de inventar.

Os dois pontos que você já suspeitava continuam sendo os que mais mudam o desenho:
1. **Rating público** — não é ilegal por lei, mas é o maior risco ético do produto.
2. **Prontuário no app** — conflita com LGPD/exclusão de conta e com retenção legal de 5/20 anos. A recomendação é deixar fora.

— Kedr
