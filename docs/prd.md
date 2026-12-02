# Documento de Requisitos

**SISTEMA ACOLHE**
**ACOLHE SAÚDE MENTAL LTDA.**

---

## Sumário

1. Introdução
   1.1 Visão geral do documento
   1.2 Convenções, termos e abreviações
   1.2.1 Identificação dos requisitos
   1.2.2 Prioridades dos requisitos
2. Descrição geral do sistema
   2.1 Abrangência e sistemas relacionados
3. Requisitos funcionais (casos de uso)
4. Requisito não Funcional
5. Requisito de Segurança
6. Matriz de Avaliação de Risco
7. Matriz de Rastreabilidade – Requisito Funcional
8. Ponto de função
9. Protótipo
10. Referências
11. Apêndice A – Uso de IA

---

## 1. Introdução

Este documento especifica os requisitos do sistema **Acolhe**, fornecendo aos desenvolvedores as informações necessárias para o projeto e implementação, assim como para a realização dos testes e homologação do sistema.

### 1.1 Visão geral do documento

Além desta seção introdutória, as seções seguintes estão organizadas como descrito abaixo.

- **Seção 2 – Descrição geral do sistema:** apresenta o escopo, os atores e o que está fora do sistema.
- **Seção 3 – Requisitos funcionais (casos de uso):** especifica todos os casos de uso, com fluxo, campos, regras, alteração, exclusão, pesquisa e protótipo.
- **Seção 4 – Requisitos não-funcionais:** usabilidade, desempenho, segurança, privacidade, disponibilidade, portabilidade, acessibilidade e observabilidade.
- **Seção 5 – Requisitos de segurança:** perigos identificados e soluções.
- **Seção 6 – Matriz de Avaliação de Risco:** posiciona cada requisito de segurança por probabilidade e severidade.
- **Seção 7 – Matriz de Rastreabilidade:** registra a ligação entre os requisitos funcionais.
- **Seção 8 – Ponto de função:** mede o tamanho funcional do software.
- **Seção 9 – Protótipo:** descreve as telas e o conteúdo de cada uma.
- **Seção 10 – Referências:** fontes normativas e técnicas.

### 1.2 Convenções, termos e abreviações

| Termo | Significado |
|---|---|
| **ANS** | Agência Nacional de Saúde Suplementar |
| **APF** | Análise por Pontos de Função |
| **CAPS** | Centro de Atenção Psicossocial |
| **CEPP** | Código de Ética Profissional do Psicólogo (Res. CFP 010/2005) |
| **CNES** | Cadastro Nacional de Estabelecimentos de Saúde |
| **CRP / CRM** | Conselho Regional de Psicologia / Conselho Regional de Medicina |
| **DUT** | Diretriz de Utilização da ANS |
| **LGPD** | Lei Geral de Proteção de Dados (Lei 13.709/2018) |
| **RAPS** | Rede de Atenção Psicossocial |
| **RQE** | Registro de Qualificação de Especialista |
| **SUS** | Sistema Único de Saúde |

#### 1.2.1 Identificação dos requisitos

Por convenção, a referência a requisitos é feita pelo identificador único:

- **[RF001]** — requisito funcional;
- **[RNF01]** — requisito não-funcional;
- **[RS001]** — requisito de segurança.

A numeração é incremental e não é reutilizada.

#### 1.2.2 Prioridades dos requisitos

| Prioridade | Definição |
|---|---|
| **Essencial** | Sem o requisito o sistema não entra em funcionamento. |
| **Importante** | Sem o requisito o sistema funciona de forma insatisfatória. |
| **Desejável** | Não compromete as funcionalidades básicas; pode ficar para versão posterior. |

---

## 2. Descrição geral do sistema

O **Acolhe** é uma plataforma web que conecta pacientes a profissionais e serviços de saúde mental no Brasil e mantém um acompanhamento longitudinal documentado entre consultas. O sistema opera em três camadas:

1. **Diretório:** busca de profissionais, clínicas privadas, filantrópicas e serviços públicos do SUS. O SUS é exibido como diretório e orientação de fluxo; não há reserva de vaga.
2. **Transação:** agendamento, convênio e avaliação verificada na rede privada e filantrópica.
3. **Acompanhamento:** o paciente registra relatos do cotidiano; uma IA organiza o relato em um resumo estruturado, que só é compartilhado com o profissional após aprovação e consentimento explícitos.

**Atores:** paciente, responsável legal, profissional, clínica e administrador.

**Princípios invioláveis:**

- a IA não diagnostica, não faz triagem e não aconselha;
- o marketplace não guarda prontuário nem evolução de sessão;
- o paciente nunca paga a plataforma;
- não há ranking de profissionais nem comissão por encaminhamento;
- a rede pública não é agendada pelo sistema.

### 2.1 Abrangência e sistemas relacionados

| Item | Dentro do escopo | Fora do escopo |
|---|---|---|
| Cadastro e verificação de profissionais | Sim | — |
| Cadastro de clínicas e serviços SUS | Sim | Integração com SISREG |
| Busca e perfil público | Sim | Ranking pago |
| Agendamento e agenda | Sim | Pagamento dentro da plataforma |
| Convênios | Sim, como rede credenciada | Promessa de cobertura |
| Acompanhamento por IA | Sim, com revisão humana | Diagnóstico, triagem ou terapia por IA |
| Prontuário | Não | Sistema de prontuário próprio |
| Teleconsulta | Sala externa indicada pelo profissional | Provedor de vídeo próprio |
| Crises | Encaminhamento para CVV/SAMU/CAPS | Plantão próprio 24h |

**Sistemas relacionados:** CNES/DATASUS (diretório público), IBGE (municípios), ViaCEP (endereço), cadastro público do CFP e do CFM (verificação de registro).

---

## 3. Requisitos funcionais (casos de uso)

### RF001 – Cadastro de paciente

| Requisito | Descrição |
|---|---|
| **RF001 – Cadastro de paciente** | Requisito responsável pelo cadastro da pessoa física que busca atendimento, com vínculo obrigatório de responsável legal quando menor de idade. |

**Campos:**

- CPF: String, 11 dígitos, obrigatório, único, válido;
- Nome completo: String, 120 caracteres, obrigatório;
- E-mail: String, 200 caracteres, obrigatório, único;
- Celular: String, 14 caracteres, obrigatório;
- Data de nascimento: Date, obrigatória;
- Senha: String, obrigatória, armazenada com hash argon2id;
- Responsável legal (se menor): nome, CPF, parentesco e consentimento.

**Regras e observações:**

1. CPF e e-mail são únicos na base.
2. Menor de 18 anos exige consentimento específico de ao menos um responsável legal (LGPD art. 14; CEPP art. 8º).
3. Coletar apenas o necessário; dados de saúde não entram no cadastro (LGPD art. 6º, III).
4. O vínculo com o responsável vive em `responsavel_legal`, sem ponteiro redundante em `paciente`.
5. A criação de paciente, vínculo e consentimento é atômica e validada por constraint trigger diferível.
6. Alteração de nascimento, responsável ou consentimento revalida a condição; a revogação suspende operações dependentes sem impedir o direito de revogar.
7. O consentimento é validado por titular/representado, aceitante e finalidade; consentimento de outro menor não vale.
8. Após a revogação, novas interações de acompanhamento do menor são bloqueadas.
9. O aceite deve ser manifestado pelo próprio aceitante autenticado; ser titular não autoriza atribuir o aceite a terceiro.

**Alteração:** permitida ao próprio paciente; campos CPF e data de nascimento exigem revalidação do vínculo quando alterados.

**Exclusão:** não há exclusão física imediata. Dados de cadastro são anonimizados e os relatos/resumos são eliminados quando cessa a finalidade, salvo retenção fundamentada (LGPD arts. 15, 16 e 18).

**Pesquisa:** por nome, CPF e e-mail, restrita ao administrador e ao próprio titular.

**Protótipo:** tela “Cadastro de paciente”.

---

### RF002 – Cadastro e verificação de profissional

| Requisito | Descrição |
|---|---|
| **RF002 – Cadastro e verificação de profissional** | Requisito responsável pelo cadastro do profissional, com registro de conselho, status verificável e bloqueio de anúncio de psicoterapia sem habilitação. |

**Campos:**

- Tipo de profissional: seleção única (PSICOLOGO, PSIQUIATRA, MEDICO_OUTRO, TERAPEUTA_OCUPACIONAL, ASSISTENTE_SOCIAL, ENFERMEIRO, PSICANALISTA, COUNSELOR, OUTRO);
- Conselho: seleção única (CRP, CRM, CREFITO, CRESS, COREN, NENHUM);
- Número do registro: String, obrigatório para conselho regulamentado;
- UF do registro: String, 2 letras;
- RQE: String, obrigatório para psiquiatra;
- Especialidades: seleção múltipla;
- Evidência de verificação: URL e data.

**Regras e observações:**

1. Psicólogo exige CRP; psiquiatra exige CRM + RQE; demais profissões exigem o conselho compatível.
2. Psicanalista e counselor não são profissões regulamentadas: permitidos com aviso, sem título de psicólogo e sem conselho fictício.
3. `pode_anunciar_psicoterapia` é derivado (tipo PSICOLOGO e registro ATIVO), nunca digitado.
4. Formato CRP `^\d{2}/\d{5,6}$`; CRM com UF de 2 letras e número numérico.
5. Trigger valida a correspondência `profissional.tipo` ↔ conselho e exige RQE de Psiquiatria verificado.
6. Elegibilidade para publicar e agendar consulta o registro compatível, nunca qualquer registro ATIVO.
7. Verificação registrada com fonte, data e evidência; sem scraping em tempo real.
8. Psiquiatra exige RQE com especialidade PSIQUIATRIA; campo textual sozinho não basta.
9. Mudança de tipo revalida o registro existente e pode exigir nova verificação.
10. Aprovação cadastral (`aprovado_em`) é ato administrativo; a aplicação não a informa.
11. Alterar número, UF, conselho, RQE ou especialidade do RQE invalida a verificação anterior e exige nova aprovação.

**Alteração:** somente o próprio profissional ou o administrador; mudança de tipo ou conselho exige nova verificação.

**Exclusão:** desativação lógica; registros de verificação são preservados para auditoria.

**Pesquisa:** por nome, tipo, conselho, número, UF e especialidade.

**Protótipo:** tela “Admin – fila de verificação”.

---

### RF003 – Cadastro de estabelecimento

| Requisito | Descrição |
|---|---|
| **RF003 – Cadastro de estabelecimento** | Requisito responsável pelo cadastro de clínica privada, filantrópica ou serviço público, com CNES e endereço. |

**Campos:**

- Tipo: CONSULTORIO, CLINICA_PRIVADA, CLINICA_POPULAR, CAPS I/II/III, CAPS AD, CAPS AD III, CAPS i, UBS, UPA, HOSPITAL_GERAL, HOSPITAL_PSIQUIATRICO, SRT, ONG;
- CNPJ: String, 14 dígitos;
- CNES: String, 7 dígitos, obrigatório quando atende SUS;
- Razão social e nome fantasia;
- Endereço: CEP, logradouro, número, bairro, município IBGE, complemento;
- Atende SUS: booleano;
- Funcionamento 24h: booleano;
- Fonte e data de atualização.

**Regras e observações:**

1. CNPJ com 14 dígitos; CNES com 7 dígitos quando público.
2. Serviço SUS não aceita plano de saúde; convênio só em PRIVADA ou FILANTROPICA.
3. Endereço normalizado por CEP e município IBGE.
4. Proveniência e data de atualização obrigatórias para registro importado do CNES.
5. O código municipal do CNES (6 posições) é convertido para o código IBGE (7 posições) por correspondência validada.

**Alteração:** administrador ou gestor do estabelecimento; mudança de município exige novo endereço.

**Exclusão:** desativação lógica; serviços importados do CNES são inativados quando somem da fonte.

**Pesquisa:** por CNPJ, CNES, razão social, município e tipo.

**Protótipo:** tela “Perfil da clínica”.

---

### RF004 – Autenticação e autorização por papel

| Requisito | Descrição |
|---|---|
| **RF004 – Autenticação e autorização por papel** | Requisito responsável pelo login, sessão e controle de acesso por papel. |

**Campos:**

- E-mail e senha;
- Refresh token em cookie httpOnly;
- Papel: PACIENTE, PROFISSIONAL, CLINICA, ADMIN.

**Regras e observações:**

1. Senha com hash argon2id.
2. Access token curto; refresh com hash persistido, rotação atômica e detecção de reutilização.
3. Logout revoga o refresh; token substituído não emite nova sessão.
4. Logs de acesso retidos por 6 meses (Marco Civil, art. 15).
5. RLS por titular nas tabelas sensíveis; identidade definida por transação (`SET LOCAL`).
6. Admin não lê conteúdo de acompanhamento por padrão.

**Alteração:** troca de senha e de e-mail pelo próprio usuário.

**Exclusão:** revogação de sessões e anonimização do cadastro.

**Pesquisa:** sessões ativas por usuário, restrita ao administrador.

**Protótipo:** tela “Login”.

---

### RF005 – Busca e filtro de profissionais e clínicas

| Requisito | Descrição |
|---|---|
| **RF005 – Busca e filtro** | Requisito responsável por encontrar profissional ou serviço por especialidade, modalidade, localização, preço, convênio e financiamento. |

**Campos:**

- Especialidade; modalidade (PRESENCIAL, ONLINE, HIBRIDO);
- UF, cidade e raio em km;
- Preço máximo;
- Convênio;
- Financiamento (PARTICULAR, CONVENIO, FILANTROPICO, SOCIAL, SUS).

**Regras e observações:**

1. Só aparecem perfis elegíveis: regulamentado com conselho compatível ATIVO ou não regulamentado aprovado, com selos distintos.
2. Ordenação neutra; proibido ranking promocional ou impulsionamento.
3. Serviço SUS aparece como diretório, sem agendamento.
4. Preço exibido de forma informativa, sem promoção.
5. Consulta e contagem na mesma granularidade, com desempate único e paginação estável.

**Alteração:** não se aplica.

**Exclusão:** não se aplica.

**Pesquisa:** é o próprio requisito.

**Protótipo:** tela “Busca/resultados”.

---

### RF006 – Perfil público do profissional e da clínica

| Requisito | Descrição |
|---|---|
| **RF006 – Perfil público** | Requisito responsável por exibir o perfil sanitizado do profissional e da clínica. |

**Campos exibidos:** nome completo público, tipo, conselho, número, UF, RQE, especialidades, modalidades, cidade/UF, preço mínimo informativo, média de avaliações aprovadas.

**Regras e observações:**

1. Nunca expor CPF, e-mail, telefone ou endereço residencial.
2. Sem promessa de resultado, superlativo ou depoimento de paciente.
3. Média só aparece com no mínimo 3 avaliações aprovadas; abaixo disso, nula.
4. Preço informativo, sem desconto ou pacote promocional.
5. Avaliações individualizadas e identidade de avaliadores não são públicas.
6. Perfil e preço vêm da oferta ativa; modalidade, financiamento e local são persistidos na oferta.

**Alteração:** somente pelo profissional ou administrador, com auditoria.

**Exclusão:** desativação lógica do perfil.

**Pesquisa:** por slug ou identificador público.

**Protótipo:** telas “Perfil do profissional” e “Perfil da clínica”.

---

### RF007 – Agendamento de consulta

| Requisito | Descrição |
|---|---|
| **RF007 – Agendamento** | Requisito responsável por reservar horário com profissional, congelando o preço e impedindo sobreposição de agenda. |

**Campos:**

- Profissional, modalidade e estabelecimento (quando houver);
- Financiamento;
- Data e hora de início e fim;
- Preço em centavos;
- Consentimento de teleconsulta;
- Versão do contrato aceito.

**Regras e observações:**

1. Sem overbooking: `EXCLUDE USING gist` garante a exclusão concorrente; a trigger é demonstração acadêmica.
2. O agendamento referencia uma oferta (profissional, local, modalidade, financiamento) e só existe se ela estiver ativa.
3. O preço é copiado da oferta no servidor e imutável; UPDATE de preço, oferta ou profissional é rejeitado.
4. Teleconsulta exige consentimento do próprio titular, finalidade TELEATENDIMENTO, não revogado, e contrato com versão (Res. CFP 09/2024, art. 7º).
5. Menor exige responsável legal com consentimento vinculado ao menor.
6. Profissional inativo não cria nova reserva, mas o cancelamento de reserva existente continua permitido.
7. Oferta SUS é bloqueada para reserva no marketplace.
8. `CHECK (fim > inicio)` e `CHECK (financiamento <> 'SUS')`.
9. Reprecificar a oferta não altera reservas antigas: o preço copiado fica fora da chave referenciada.
10. Transições de status são por ator: paciente cancela; profissional confirma, realiza e registra falta; sessão futura não pode ser realizada.
11. Cancelar, faltar ou realizar encerra o atendimento e não exige consentimento vigente; a revogação bloqueia nova prestação, não o encerramento.

**Alteração:** confirmar, cancelar e reagendar conforme RF008.

**Exclusão:** cancelamento lógico; o histórico é preservado.

**Pesquisa:** por paciente, profissional, período e status.

**Protótipo:** tela “Agendamento”.

---

### RF008 – Gestão de agenda

| Requisito | Descrição |
|---|---|
| **RF008 – Gestão de agenda** | Requisito responsável por disponibilidade, bloqueios, confirmação, cancelamento, reagendamento e no-show. |

**Campos:**

- Dia da semana, hora de início e fim, duração, fuso IANA;
- Vigência da grade;
- Bloqueios datados (início, fim, motivo);
- Ação: confirmar, cancelar, reagendar, registrar falta.

**Regras e observações:**

1. Cancelamento com antecedência mínima configurável (padrão 24h).
2. Transições de status válidas apenas via service, com auditoria.
3. Reagendamento é atômico e revalida a disponibilidade.
4. No-show registrado sem cobrança automática.
5. Grade gerada no fuso do atendimento; intervalos validados por inteiro.
6. Transições de status obedecem ao ator e ao estado anterior; realização exige profissional responsável e horário já iniciado.
7. Cancelamento e encerramento não são bloqueados por revogação de consentimento ou suspensão do profissional.

**Alteração:** pelo profissional ou gestor da clínica.

**Exclusão:** bloqueios podem ser removidos; agendamentos não.

**Pesquisa:** agenda por profissional e período.

**Protótipo:** tela “Painel do profissional”.

---

### RF009 – Vínculo terapêutico e marcos

| Requisito | Descrição |
|---|---|
| **RF009 – Vínculo terapêutico** | Requisito responsável por representar o tratamento ao longo do tempo e os marcos que habilitam avaliação e acompanhamento. |

**Campos:**

- Paciente, profissional, início, fim, status;
- Marco: INICIO, TERCEIRA_SESSAO, ALTA, ENCERRAMENTO;
- Origem do marco e agendamento que o originou.

**Regras e observações:**

1. Um vínculo ativo por paciente + profissional.
2. Cada agendamento é associado ao vínculo; marcos de sessão contam somente sessões daquele vínculo.
3. Marcos de sessão são derivados de agendamentos REALIZADOS, nunca digitados.
4. Alta e encerramento só pelo profissional responsável.
5. Novo tratamento não herda marcos do anterior.
6. `POST /marcos` e `POST /vinculos` são comandos autorizados e idempotentes.

**Alteração:** encerramento e alta pelo profissional responsável.

**Exclusão:** vínculo não é excluído; é encerrado.

**Pesquisa:** vínculos por paciente e profissional.

**Protótipo:** tela “Painel do profissional”.

---

### RF010 – Avaliação verificada por marco

| Requisito | Descrição |
|---|---|
| **RF010 – Avaliação verificada** | Requisito responsável por permitir avaliação anônima por estrelas apenas em marcos do tratamento. |

**Campos:**

- Marco avaliado; nota de 1 a 5; anonimato;
- Comentário privado (não público); status de moderação; motivo de rejeição.

**Regras e observações:**

1. Somente paciente do vínculo, com marco TERCEIRA_SESSAO ou ALTA.
2. Terceira sessão exige 3 agendamentos REALIZADOS no vínculo; alta exige vínculo encerrado.
3. Uma avaliação por marco; nota entre 1 e 5; anonimato obrigatório.
4. Status nasce PENDENTE por trigger; o avaliador não escolhe status de moderação.
5. Sem texto livre público; comentário só privado e moderado; proibido ranking.
6. Média pública só com 3 ou mais avaliações aprovadas — escolha de produto, não obrigação normativa.

**Alteração:** não se aplica após envio; moderação pode rejeitar.

**Exclusão:** não se aplica; avaliação rejeitada permanece para auditoria.

**Pesquisa:** por profissional e marco, restrita ao administrador.

**Protótipo:** tela “Painel do paciente”.

---

### RF011 – Convênios e rede credenciada

| Requisito | Descrição |
|---|---|
| **RF011 – Convênios** | Requisito responsável por modelar operadora, plano e contrato de rede vigente, exibindo aceite sem prometer cobertura. |

**Campos:**

- Operadora: registro ANS e nome;
- Plano: código, segmentação e abrangência;
- Contrato: estabelecimento, profissional (opcional), vigência, coparticipação, URL do contrato.

**Regras e observações:**

1. Aceite só é verdadeiro com contrato vigente.
2. Coparticipação e reembolso são conceitos distintos.
3. Piso ANS é mínimo, nunca teto; não bloquear sessões acima do piso.
4. Nunca prometer cobertura; exibir “consulte a operadora”.
5. SUS não aceita plano.
6. Contrato de um profissional não é herdado pela clínica inteira.
7. Vigência com fim exclusivo; `vigencia_fim` nula significa sem prazo.

**Alteração:** pelo gestor da clínica ou administrador.

**Exclusão:** cancelamento lógico com `cancelado_em`.

**Pesquisa:** por operadora, plano, estabelecimento e vigência.

**Protótipo:** tela “Perfil da clínica”.

---

### RF012 – Acompanhamento longitudinal por IA

| Requisito | Descrição |
|---|---|
| **RF012 – Acompanhamento por IA** | Requisito responsável por registrar relatos do cotidiano e gerar resumo estruturado em rascunho, sem diagnóstico e sujeito à aprovação do paciente. |

**Campos:**

- Texto do relato (cifrado); humor e contexto (opcionais);
- Resumo: versão, origem, modelo, versão de prompt, conteúdo cifrado, status;
- Aprovação: data e autor.

**Regras e observações:**

1. A IA não diagnostica, não faz triagem e não aconselha; apenas organiza o relato.
2. O LLM nunca escreve direto no banco; a saída é validada por schema e por conteúdo.
3. Saídas com diagnóstico, aconselhamento ou recomendação clínica são rejeitadas e não exibidas.
4. Todo resumo nasce RASCUNHO e depende de aprovação humana.
5. Registrar origem, modelo, versão de prompt e timestamp.
6. Relato e resumo são cifrados por coluna; chaves fora do banco e dos backups.
7. Crise detectada aciona RF016, sem conteúdo clínico.
8. Envio de relato real ao provedor só após base legal, informação ao titular, contrato de operador, retenção e transferência internacional definidos.
9. O conteúdo do resumo é imutável; edição cria nova versão RASCUNHO, sem herdar aprovação ou consentimento.
10. O resumo guarda o paciente derivado da interação; o consentimento usa FK composta (resumo, versão, paciente).

**Alteração:** edição gera nova versão RASCUNHO, sem herdar aprovação.

**Exclusão:** relato e resumo eliminados quando cessa a finalidade ou por pedido aplicável, salvo retenção fundamentada.

**Pesquisa:** por paciente e período, restrita ao titular.

**Protótipo:** tela “Acompanhamento (paciente)”.

---

### RF013 – Compartilhamento com profissional e auditoria

| Requisito | Descrição |
|---|---|
| **RF013 – Compartilhamento e auditoria** | Requisito responsável por conceder e revogar acesso do profissional ao resumo aprovado, com escopo, prazo e trilha imutável. |

**Campos:**

- Profissional destinatário; resumo e versão; escopo; prazo; revogação.

**Regras e observações:**

1. Consentimento explícito, específico e revogável.
2. Acesso apenas ao mínimo necessário.
3. Leitura exige titularidade, destinatário, versão APROVADA, prazo vigente e `revogado_em IS NULL`.
4. O destinatário é derivado da sessão autenticada; a função não aceita profissional informado pelo cliente.
5. PostgreSQL não tem trigger de SELECT: a leitura passa por função `SECURITY DEFINER` que grava auditoria antes de liberar o conteúdo e falha fechado.
6. `EXECUTE` da função é revogado de `PUBLIC` e concedido só à aplicação; admin e readonly não leem resumo.
7. Edição de resumo gera nova versão; aprovação e autorização não são herdadas.
8. Revogação invalida cache; novas leituras não usam autorização antiga.

**Alteração:** nova concessão ou revogação pelo paciente.

**Exclusão:** revogação lógica com `revogado_em`.

**Pesquisa:** por paciente, profissional e período.

**Protótipo:** tela “Acompanhamento (paciente)”.

---

### RF014 – Administração e moderação

| Requisito | Descrição |
|---|---|
| **RF014 – Administração e moderação** | Requisito responsável por aprovar profissionais, moderar avaliações, gerir catálogo e acompanhar métricas operacionais. |

**Campos:**

- Fila de verificação; denúncias; ação; justificativa.

**Regras e observações:**

1. Segregação de função: admin não edita conteúdo clínico.
2. Toda decisão administrativa exige justificativa.
3. Moderação de avaliação registra motivo.
4. Admin não acessa resumo/relato por padrão.

**Alteração:** executada pelo administrador.

**Exclusão:** desativação lógica; histórico preservado.

**Pesquisa:** por profissional, avaliação e período.

**Protótipo:** tela “Admin”.

---

### RF015 – Diretório SUS (RAPS)

| Requisito | Descrição |
|---|---|
| **RF015 – Diretório SUS** | Requisito responsável por listar CAPS, UBS e hospitais públicos com dados do CNES e orientar o fluxo de acesso. |

**Campos:**

- CNES, razão social, tipo, funcionamento 24h;
- Município IBGE,UF, endereço;
- Fonte e data de atualização.

**Regras e observações:**

1. Diretório é read-only; não reserva vaga SUS.
2. CAPS aceita demanda espontânea e encaminhamento.
3. Registrar fonte e data de atualização do CNES.
4. Nunca prometer atendimento imediato.
5. Importação idempotente; registros inativos são tratados.

**Alteração:** somente pelo processo de importação.

**Exclusão:** inativação quando o serviço some da fonte.

**Pesquisa:** por município, tipo e funcionamento 24h.

**Protótipo:** tela “Busca/resultados” (aba SUS).

---

### RF016 – Protocolo de crise

| Requisito | Descrição |
|---|---|
| **RF016 – Protocolo de crise** | Requisito responsável por oferecer acesso rápido a CVV, SAMU e CAPS 24h em todas as telas. |

**Campos:**

- Localização opcional; encaminhamento exibido; registro do evento.

**Regras e observações:**

1. Exibir CVV 188 e SAMU 192.
2. Notificação compulsória é do estabelecimento de saúde, não do app.
3. Quebra de sigilo só nas hipóteses legais, com registro.
4. Sem triagem diagnóstica pela IA.
5. Disponível sem autenticação, sem depender de banco, localização ou diretório.
6. Encaminhamento mínimo é condição de entrega do acompanhamento.

**Alteração:** não se aplica.

**Exclusão:** não se aplica.

**Pesquisa:** não se aplica.

**Protótipo:** tela “Crise”.

---

## 4. Requisito não Funcional

| ID | Requisito | Descrição | Prioridade |
|---|---|---|---|
| [RNF01] | Usabilidade | Interface intuitiva, com ajuda contextual e glossário de termos (DUT, coparticipação, CRP). | Importante |
| [RNF02] | Usabilidade | Mensagens de erro claras e específicas para toda ação rejeitada. | Essencial |
| [RNF03] | Desempenho | Busca responde em até 500 ms para 10 mil profissionais em base local. | Importante |
| [RNF04] | Segurança | Dados sensíveis cifrados em trânsito (TLS) e em repouso (por coluna). | Essencial |
| [RNF05] | Privacidade | Minimização, privacy by design e RIPD documentado para dados de saúde. | Essencial |
| [RNF06] | Disponibilidade | Demo em ambiente único com healthcheck e backup diário do Postgres. | Importante |
| [RNF07] | Portabilidade | Stack containerizada; nenhum serviço externo obrigatório para rodar a demo. | Importante |
| [RNF08] | Acessibilidade | WCAG 2.1 AA nas telas principais; navegação por teclado. | Desejável |
| [RNF09] | Idioma | Interface em pt-BR, datas e moeda nacionais. | Essencial |
| [RNF10] | Observabilidade | Logs estruturados, correlation id e trilha de auditoria separada. | Importante |
| [RNF11] | Retenção | Exclusão por classe de dado e base legal; backup com expiração; revogação de sessões e acessos. | Essencial |
| [RNF12] | Criptografia | Relato e resumo cifrados por coluna; chaves fora do banco e dos backups. | Essencial |

**Justificativas:** RNF04, RNF05, RNF11 e RNF12 derivam da LGPD (arts. 6º, 11, 15, 16, 18, 46 e 49). Os demais são decisões de engenharia para a demonstração. O mínimo de três avaliações é escolha conservadora de produto, não exigência normativa.

---

## 5. Requisito de Segurança

| ID | Perigo | Soluções |
|---|---|---|
| [RS001] | Acesso indevido a dado sensível de paciente. | RBAC + RLS por titular; criptografia; auditoria; mínimo necessário. |
| [RS002] | Dois pacientes no mesmo horário do mesmo profissional. | `EXCLUDE USING gist` + trigger; transação; teste concorrente. |
| [RS003] | Profissional sem registro ativo anuncia psicoterapia. | Verificação obrigatória; campo derivado; trigger bloqueia agendamento. |
| [RS004] | Vazamento de resumo gerado por IA. | Resumo RASCUNHO por padrão; consentimento por escopo e prazo; leitura auditada. |
| [RS005] | Exclusão de conta apaga auditoria ou registro com retenção legal. | Exclusão por classe de dado; auditoria retida; sem CASCADE em dados sensíveis. |
| [RS006] | Escalada de privilégio. | Papéis no servidor; guards; tokens com escopo; testes de autorização. |
| [RS007] | IA produz diagnóstico ou recomendação clínica. | Prompt restrito; schema fechado; validação de conteúdo; revisão humana. |
| [RS008] | Avaliação pública expõe caso clínico. | Sem texto público; estrelas anônimas; moderação; sem ranking. |
| [RS009] | Sequestro de sessão por refresh token vazado. | httpOnly; SameSite; rotação; detecção de reuso; revogação no logout. |
| [RS010] | Seed CNES desatualizado exibe serviço inexistente. | Data e fonte; job mensal; aviso de proveniência. |
| [RS011] | Cobrança indevida do paciente pela plataforma. | Monetização B2B; paciente sem cobrança; sem comissão por sessão. |
| [RS012] | Perda de dados por ausência de backup. | Backup diário; retenção; teste de restore. |
| [RS013] | Profissional lê resumo de outro destinatário ou admin lê conteúdo clínico. | Função deriva o profissional da sessão; `EXECUTE` revogado de `PUBLIC`; admin sem grant. |
| [RS014] | Preço do agendamento alterado após a reserva. | Preço copiado da oferta por trigger e imutável; `UPDATE` bloqueado. |
| [RS015] | Paciente promove conta a ADMIN ou profissional autoaprova registro. | Grants por coluna; trigger de papel; funções administrativas restritas à role admin. |
| [RS016] | Credencial alterada mantém verificação e evidência antigas. | Trigger invalida a verificação ao mudar número, UF, conselho ou RQE. |
| [RS017] | Paciente declara sessão futura como realizada e fabrica marcos. | Transições por ator; realização só pelo profissional e após o início. |
| [RS018] | Reprecificação da oferta quebra reservas antigas. | Preço copiado e imutável; preço fora da chave referenciada. |
| [RS019] | Titular forja aceite de terceiro no consentimento. | Aceite só pelo aceitante autenticado; trigger e política RLS. |

---

## 6. Matriz de Avaliação de Risco

| Segurança / Probabilidade | Catastrófico (1) | Crítico (2) | Marginal (3) | Insignificante (4) |
|---|---|---|---|---|
| **Frequente (A)** | | | | |
| **Provável (B)** | RS001, RS003, RS004, RS013, RS015, RS019 | | | |
| **Ocasional (C)** | RS006 | RS005, RS007 | RS002, RS014, RS018 | RS017 |
| **Remota (D)** | RS009, RS012 | RS008, RS016 | RS011 | |
| **Improvável (E)** | | | | RS010 |
| **Eliminado (F)** | | | | |

---

## 7. Matriz de Rastreabilidade – Requisito Funcional

Legenda: **R** = requisito origem; **D** = dependência.

| ID | RF001 | RF002 | RF003 | RF004 | RF005 | RF006 | RF007 | RF008 | RF009 | RF010 | RF011 | RF012 | RF013 | RF014 | RF015 | RF016 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **RF001** | R | | | | | | | | | | | | | | | |
| **RF002** | | R | | | | | | | | | | | | | | |
| **RF003** | | | R | | | | | | | | | | | | | |
| **RF004** | D | D | D | R | | | | | | | | | | | | |
| **RF005** | | D | D | | R | D | | | | | D | | | | | |
| **RF006** | | D | D | | | R | | | | | | | | | | |
| **RF007** | | | | D | D | | R | D | | | | | | | | |
| **RF008** | | D | | D | | | | R | | | | | | | | |
| **RF009** | | | | | | | D | | R | | | | | | | |
| **RF010** | | | | | | | | | D | R | | | | | | |
| **RF011** | | | D | | | | | | | | R | | | | | |
| **RF012** | D | | | D | | | | | | | | R | | | | D |
| **RF013** | | | | | | | | | | | | D | R | | | |
| **RF014** | | D | | D | | | | | | D | | | | R | | |
| **RF015** | | | D | | | | | | | | | | | | R | |
| **RF016** | | | | | | | | | | | | | | | | R |

---

## 8. Ponto de função

Para que seja conhecido o tamanho funcional do software, são realizadas medições da quantidade de funcionalidades que o software possui. A Análise por Pontos de Função (APF) divide o aplicativo em partes menores e conta ALI, AIE, EE, SE e CE.

**Tipo de contagem:** projeto em desenvolvimento.
**Escopo e fronteira:** módulos internos do Acolhe; integrações com CNES, IBGE e ViaCEP não entram na fronteira.

### 8.1 Tabela de valores

| Complexidade | ALI | AIE | SE | EE | CE |
|---|---|---|---|---|---|
| ALTA | 15 | 10 | 7 | 6 | 6 |
| MÉDIA | 10 | 7 | 5 | 4 | 4 |
| BAIXA | 7 | 0 | 4 | 0 | 3 |

### 8.2 Contagem por requisito

| Requisito | Complexidade | ALI | AIE | SE | EE | CE | TOTAL |
|---|---|---|---|---|---|---|---|
| RF001 | ALTA | 15 | 10 | 7 | 6 | 6 | 44 |
| RF002 | ALTA | 15 | 10 | 7 | 6 | 6 | 44 |
| RF003 | MÉDIA | 10 | 7 | 5 | 4 | 4 | 30 |
| RF004 | MÉDIA | 10 | 7 | 5 | 4 | 4 | 30 |
| RF005 | ALTA | 15 | 10 | 7 | 6 | 6 | 44 |
| RF006 | MÉDIA | 10 | 7 | 5 | 4 | 4 | 30 |
| RF007 | ALTA | 15 | 10 | 7 | 6 | 6 | 44 |
| RF008 | MÉDIA | 10 | 7 | 5 | 4 | 4 | 30 |
| RF009 | MÉDIA | 10 | 7 | 5 | 4 | 4 | 30 |
| RF010 | BAIXA | 7 | 0 | 4 | 0 | 3 | 14 |
| RF011 | MÉDIA | 10 | 7 | 5 | 4 | 4 | 30 |
| RF012 | ALTA | 15 | 10 | 7 | 6 | 6 | 44 |
| RF013 | MÉDIA | 10 | 7 | 5 | 4 | 4 | 30 |
| RF014 | BAIXA | 7 | 0 | 4 | 0 | 3 | 14 |
| RF015 | BAIXA | 7 | 0 | 4 | 0 | 3 | 14 |
| RF016 | BAIXA | 7 | 0 | 4 | 0 | 3 | 14 |
| **TOTAL** | | **173** | **99** | **86** | **58** | **70** | **486** |

**Pontos de função não-ajustados: 486 PF.**

---

## 9. Protótipo

| Tela | Conteúdo obrigatório |
|---|---|
| **Home** | Busca por especialidade/cidade; atalhos para psicólogo, psiquiatra e CAPS; botão de crise; explicação do selo de registro verificado. |
| **Busca/resultados** | Filtros de especialidade, modalidade, cidade/raio, preço, convênio e financiamento; cards sem ranking pago; selo de verificação; paginação. |
| **Perfil do profissional** | Nome, CRP/CRM+RQE, especialidades, modalidades, preço informativo, avaliação agregada (mínimo 3), botão agendar, aviso de ausência de promessa de resultado. |
| **Perfil da clínica** | Tipo (privada/pública/filantrópica), endereço e mapa, profissionais, convênios vigentes, CNES quando SUS. |
| **Cadastro de paciente** | Dados mínimos, consentimento LGPD, fluxo de responsável para menor. |
| **Login** | E-mail/senha, recuperação, mensagens genéricas de erro. |
| **Painel do paciente** | Próximas consultas, histórico, vínculos, acompanhamento por IA, consentimentos ativos. |
| **Agendamento** | Slots disponíveis, modalidade, resumo de preço, consentimento de teleconsulta, confirmação. |
| **Painel do profissional** | Agenda, solicitações, pacientes vinculados, resumos autorizados, métricas. |
| **Acompanhamento (paciente)** | Campo de relato, lista de resumos com status, aprovar/editar/rejeitar, conceder acesso. |
| **Admin** | Fila de verificação de registro, moderação de avaliações, catálogo, auditoria. |
| **Crise** | CVV 188, SAMU 192, CAPS 24h mais próximo, disponível sem login, sem depender de banco/localização/diretório, sem promessa de atendimento imediato. |

---

## 10. Referências

| ID | Fonte | URL |
|---|---|---|
| S1 | Lei 10.216/2001 — Reforma Psiquiátrica | https://www.planalto.gov.br/ccivil_03/leis/leis_2001/l10216.htm |
| S2 | Lei 13.819/2019 — prevenção da automutilação e do suicídio | https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2019/lei/l13819.htm |
| S3 | Lei 14.510/2022 — telessaúde | https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2022/lei/l14510.htm |
| S4 | Lei 13.709/2018 — LGPD | https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm |
| S5 | Lei 9.656/1998 — planos de saúde | https://www.planalto.gov.br/ccivil_03/leis/l9656.htm |
| S6 | Lei 4.119/1962 — profissão de psicólogo | https://www.planalto.gov.br/ccivil_03/leis/l4119.htm |
| S7 | Lei 3.268/1957 — conselhos de medicina | https://www.planalto.gov.br/ccivil_03/leis/l3268.htm |
| S8 | Lei 8.662/1993 — serviço social | https://www.planalto.gov.br/ccivil_03/leis/l8662.htm |
| S9 | Lei 13.787/2018 — prontuário eletrônico | https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13787.htm |
| S10 | Decreto 7.508/2011 — regulação do SUS | https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2011/decreto/d7508.htm |
| S11 | Portaria 3.088/2011 — RAPS | https://bvsms.saude.gov.br/bvs/saudelegis/gm/2011/prt3088_23_12_2011_rep.html |
| S12 | Portaria 336/2002 — CAPS | https://bvsms.saude.gov.br/bvs/saudelegis/gm/2002/prt0336_19_02_2002.html |
| S13 | RN 465/2021 ANS — Rol de procedimentos (revalidar com RN 541/2022) | https://bvsms.saude.gov.br/bvs/saudelegis/ans/2021/res0465_02_03_2021.html |
| S14 | Res. CFP 09/2024 — telepsicologia | https://site.crpsc.org.br/perguntas-frequentes/atendimento-online/ |
| S15 | Res. CFP 13/2022 — contrato de psicoterapia | https://site.cfp.org.br/resolucao-sobre-psicoterapia-e-publicada-no-diario-oficial-da-uniao/ |
| S16 | Res. CFP 001/2009 — registro documental | https://site.cfp.org.br/wp-content/uploads/2009/04/resolucao2009_01.pdf |
| S17 | Res. CFP 010/2005 — Código de Ética | https://spsicologos.com/codigo-de-etica-profissional-do-psicologo/ |
| S18 | Res. CFM 2.314/2022 — telemedicina | https://crmma.org.br/noticias/resolucao-cfm-no-2-314-2022-telemedicina-servicos-mediados-por-tecnologias-de-comunicacao/ |
| S19 | Res. CFM 2.336/2023 — publicidade médica | https://publicidademedica.cfm.org.br/resolucao/os-medicos-nas-redes-sociais |
| S20 | API CNES | https://apidadosabertos.saude.gov.br/cnes/estabelecimentos |
| S21 | IBGE — localidades | https://servicodados.ibge.gov.br/api/v1/localidades/municipios |
| S22 | ViaCEP | https://viacep.com.br/ws/01310100/json/ |
| S23 | ANS — cobertura | https://www.gov.br/ans/pt-br/assuntos/consumidor/o-que-seu-plano-deve-cobrir |
| S24 | OMS/OPAS — saúde mental | https://www.paho.org/pt/noticias/17-6-2022-oms-destaca-necessidade-urgente-transformar-saude-mental-e-atencao |
| S25 | Ipsos — Monitor da Saúde 2026 | https://www.ipsos.com/pt-br/8-em-cada-10-brasileiros-veem-custo-como-barreira-ao-acesso-bons-servicos-de-saude-no-pais |
| S26 | CNN Brasil — custo da terapia | https://www.cnnbrasil.com.br/saude/quase-20-dos-brasileiros-ja-desistiram-de-terapia-por-falta-de-dinheiro/ |
| S27 | Serasa — gastos com saúde mental | https://gazetadasemana.com.br/noticia/190756/gastos-com-saude-mental-integram-financas-de-pelo-menos-35-das-familias-brasileiras-revela-pesquisa-da-serasa |
| S28 | Psicotime — preços 2026 | https://www.psicotime.com/blog/quanto-cobrar-pela-sessao-de-terapia-em-2026 |
| S29 | Vagas para Médicos — honorários | https://vagasparamedicos.com.br/guias/quanto-ganha-um-psiquiatra/ |
| S30 | Zenklub/Vittude — modelo de comissão | https://linksingular.com/psychology/pt/blog/zenklub-vittude-ou-consultorio-proprio |
| S31 | Doctoralia — avaliações | https://www.doctoralia.com.br/ |
| S32 | CFP — Cadastro Nacional | https://cadastro.cfp.org.br/ |
| S33 | CFM — consulta de médicos | https://portal.cfm.org.br/ |
| S34 | Portaria SAS 481/2010 — CNES tipo 70 | https://bvsms.saude.gov.br/bvs/saudelegis/sas/2010/prt0481_20_09_2010_comp.html |
| S35 | CNES/DATASUS | https://cnes.datasus.gov.br/ |
| S36 | Lei 12.965/2014 — Marco Civil, art. 15 | https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm |
| S37 | Res. CFM 1.821/2007 — prontuário | https://sistemas.cfm.org.br/normas/arquivos/resolucoes/BR/2007/1821_2007.pdf |

**Base metodológica:** documento de requisitos modelo disponibilizado pelo professor, adaptado ao domínio do Acolhe.

---

## 11. Apêndice A – Uso de IA

| Item | Descrição |
|---|---|
| **Modelo** | DeepSeek V4.1 Flash (OpenCode) |
| **Papel** | Levantamento de domínio, modelagem de requisitos, DDL e revisão |
| **Fonte de domínio** | NotebookLM “Saúde Mental no Brasil — Base Viva” (33 fontes) + dossiê interno |
| **Prompt resumido** | “Atue como analista de requisitos e arquiteto de dados. Modele um sistema de saúde mental no Brasil com PostgreSQL, observando CFP, CFM, ANS, SUS e LGPD. Separe fato verificado de interpretação, cite a norma em cada regra e aponte o impacto no schema.” |
| **Validação** | Regras conferidas nas fontes S1–S37; SQL executado em PostgreSQL 16; triggers, RLS e views testados. |
