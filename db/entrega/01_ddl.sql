-- ============================================================================
-- ACOLHE — 01_ddl.sql  (v2.1)
-- Estrutura do banco (PostgreSQL 16+)
-- Integridades: entidade (PK), domínio (tipo/CHECK), referencial (FK),
-- definida pelo usuário (ver 02_trigger.sql)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- DOMÍNIO
-- ---------------------------------------------------------------------------
CREATE TYPE papel_usuario AS ENUM ('PACIENTE','PROFISSIONAL','CLINICA','ADMIN');
CREATE TYPE tipo_profissional AS ENUM (
  'PSICOLOGO','PSIQUIATRA','MEDICO_OUTRO','TERAPEUTA_OCUPACIONAL',
  'ASSISTENTE_SOCIAL','ENFERMEIRO','PSICANALISTA','COUNSELOR','OUTRO'
);
CREATE TYPE tipo_conselho AS ENUM ('CRP','CRM','CREFITO','CRESS','COREN','NENHUM');
CREATE TYPE status_registro AS ENUM ('ATIVO','SUSPENSO','CANCELADO','NAO_VERIFICADO');
CREATE TYPE modalidade AS ENUM ('PRESENCIAL','ONLINE','HIBRIDO');
CREATE TYPE natureza_estabelecimento AS ENUM ('PUBLICA','PRIVADA','FILANTROPICA');
CREATE TYPE tipo_estabelecimento AS ENUM (
  'CONSULTORIO','CLINICA_PRIVADA','CLINICA_POPULAR','CAPS_I','CAPS_II','CAPS_III',
  'CAPS_AD','CAPS_AD_III','CAPS_I_INFANTIL','UBS','UPA','HOSPITAL_GERAL',
  'HOSPITAL_PSIQUIATRICO','SRT','ONG'
);
CREATE TYPE financiamento AS ENUM ('PARTICULAR','CONVENIO','SUS','FILANTROPICO','SOCIAL');
CREATE TYPE status_agendamento AS ENUM ('SOLICITADO','AGUARDANDO_REGULACAO','CONFIRMADO','REALIZADO','FALTOU','CANCELADO');
CREATE TYPE status_avaliacao AS ENUM ('PENDENTE','APROVADO','REJEITADO');
CREATE TYPE status_resumo AS ENUM ('RASCUNHO','APROVADO','REJEITADO');
CREATE TYPE base_legal AS ENUM ('CONSENTIMENTO','TUTELA_DA_SAUDE','OBRIGACAO_LEGAL','PROTECAO_DA_VIDA');
CREATE TYPE tipo_marco AS ENUM ('INICIO','TERCEIRA_SESSAO','ALTA','ENCERRAMENTO');
CREATE TYPE tipo_vinculo AS ENUM ('SOCIO','EMPREGADO','PARCEIRO','RESPONSAVEL_TECNICO');
CREATE TYPE finalidade_consentimento AS ENUM ('CADASTRO','TELEATENDIMENTO','ACOMPANHAMENTO','COMPARTILHAMENTO');
CREATE TYPE status_vinculo_terapeutico AS ENUM ('ATIVO','ENCERRADO','INTERROMPIDO');

-- Compatibilidade entre profissão e conselho (usada por trigger e view)
CREATE OR REPLACE FUNCTION fn_conselho_compativel(p_tipo tipo_profissional, p_conselho tipo_conselho)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE p_tipo
    WHEN 'PSICOLOGO' THEN p_conselho = 'CRP'
    WHEN 'PSIQUIATRA' THEN p_conselho = 'CRM'
    WHEN 'MEDICO_OUTRO' THEN p_conselho = 'CRM'
    WHEN 'TERAPEUTA_OCUPACIONAL' THEN p_conselho = 'CREFITO'
    WHEN 'ASSISTENTE_SOCIAL' THEN p_conselho = 'CRESS'
    WHEN 'ENFERMEIRO' THEN p_conselho = 'COREN'
    ELSE p_conselho = 'NENHUM'
  END;
$$;

-- ---------------------------------------------------------------------------
-- IDENTIDADE
-- ---------------------------------------------------------------------------
CREATE TABLE usuario (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  senha_hash    text NOT NULL,
  papel         papel_usuario NOT NULL,
  ativo         boolean NOT NULL DEFAULT true,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_usuario_email CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

CREATE TABLE sessao (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id      uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  refresh_hash    text NOT NULL UNIQUE,
  expira_em       timestamptz NOT NULL,
  substituido_por uuid REFERENCES sessao(id) ON DELETE SET NULL,
  revogado_em     timestamptz,
  ip              inet,
  user_agent      text,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_sessao_expiracao CHECK (expira_em > criado_em)
);

CREATE TABLE consentimento_lgpd (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titular_usuario_id      uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
  representado_usuario_id uuid REFERENCES usuario(id) ON DELETE RESTRICT,
  aceitante_usuario_id    uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
  finalidade              finalidade_consentimento NOT NULL,
  base_legal              base_legal NOT NULL,
  versao_termo            text NOT NULL,
  aceito_em               timestamptz NOT NULL DEFAULT now(),
  ip                      inet,
  revogado_em             timestamptz,
  CONSTRAINT ck_consentimento_representacao CHECK (
    representado_usuario_id IS NULL OR representado_usuario_id <> aceitante_usuario_id
  )
);

CREATE TABLE paciente (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id       uuid NOT NULL UNIQUE REFERENCES usuario(id) ON DELETE RESTRICT,
  cpf              char(11) NOT NULL UNIQUE,
  nome             text NOT NULL,
  data_nascimento  date NOT NULL,
  criado_em        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_paciente_cpf CHECK (cpf ~ '^[0-9]{11}$'),
  CONSTRAINT ck_paciente_nascimento CHECK (data_nascimento <= current_date)
);

CREATE TABLE responsavel_legal (
  paciente_id             uuid NOT NULL REFERENCES paciente(id) ON DELETE CASCADE,
  responsavel_usuario_id  uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
  parentesco              text NOT NULL,
  consentimento_id        uuid NOT NULL REFERENCES consentimento_lgpd(id) ON DELETE RESTRICT,
  ativo                   boolean NOT NULL DEFAULT true,
  criado_em               timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (paciente_id, responsavel_usuario_id)
);

CREATE TABLE profissional (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id    uuid NOT NULL UNIQUE REFERENCES usuario(id) ON DELETE RESTRICT,
  tipo          tipo_profissional NOT NULL,
  nome_publico  text NOT NULL,
  bio           text,
  ativo         boolean NOT NULL DEFAULT true,
  aprovado_em   timestamptz,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_profissional_bio CHECK (bio IS NULL OR char_length(bio) <= 2000)
);

CREATE TABLE registro_profissional (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profissional_id    uuid NOT NULL REFERENCES profissional(id) ON DELETE RESTRICT,
  tipo_conselho      tipo_conselho NOT NULL,
  numero             text,
  uf                 char(2),
  rqe                text,
  rqe_especialidade  text,
  status             status_registro NOT NULL DEFAULT 'NAO_VERIFICADO',
  verificado_em      timestamptz,
  evidencia_url      text,
  CONSTRAINT ck_registro_crp CHECK (
    tipo_conselho <> 'CRP' OR (
      numero IS NOT NULL AND uf IS NOT NULL
      AND numero ~ '^[0-9]{2}/[0-9]{5,6}$' AND uf ~ '^[A-Z]{2}$'
    )
  ),
  CONSTRAINT ck_registro_crm CHECK (
    tipo_conselho <> 'CRM' OR (
      numero IS NOT NULL AND uf IS NOT NULL
      AND numero ~ '^[0-9]{4,6}$' AND uf ~ '^[A-Z]{2}$'
    )
  ),
  CONSTRAINT ck_registro_nenhum CHECK (
    tipo_conselho <> 'NENHUM' OR (numero IS NULL AND uf IS NULL AND rqe IS NULL)
  ),
  CONSTRAINT ck_registro_verificado CHECK (
    status <> 'ATIVO' OR (
      verificado_em IS NOT NULL AND evidencia_url IS NOT NULL
      AND numero IS NOT NULL AND uf IS NOT NULL
    )
  )
);
-- Um registro de conselho pertence a um único profissional na base:
CREATE UNIQUE INDEX uq_registro_conselho
  ON registro_profissional (tipo_conselho, uf, numero)
  WHERE tipo_conselho <> 'NENHUM';

-- ---------------------------------------------------------------------------
-- LOCALIZAÇÃO E ESTABELECIMENTO
-- ---------------------------------------------------------------------------
CREATE TABLE municipio (
  codigo_ibge  char(7) PRIMARY KEY,
  nome         text NOT NULL,
  uf           char(2) NOT NULL,
  CONSTRAINT ck_municipio_ibge CHECK (codigo_ibge ~ '^[0-9]{7}$'),
  CONSTRAINT ck_municipio_uf CHECK (uf ~ '^[A-Z]{2}$')
);

CREATE TABLE endereco (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cep          char(8) NOT NULL,
  logradouro   text NOT NULL,
  numero       text NOT NULL,
  bairro       text NOT NULL,
  complemento  text,
  municipio_id char(7) NOT NULL REFERENCES municipio(codigo_ibge) ON DELETE RESTRICT,
  latitude     numeric(10,7),
  longitude    numeric(10,7),
  CONSTRAINT ck_endereco_cep CHECK (cep ~ '^[0-9]{8}$'),
  CONSTRAINT ck_endereco_lat CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CONSTRAINT ck_endereco_lng CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)
);

CREATE TABLE estabelecimento (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo               tipo_estabelecimento NOT NULL,
  natureza           natureza_estabelecimento NOT NULL,
  subtipo            text,
  cnpj               char(14) UNIQUE,
  cnes               char(7) UNIQUE,
  razao_social       text NOT NULL,
  nome_fantasia      text,
  endereco_id        uuid NOT NULL REFERENCES endereco(id) ON DELETE RESTRICT,
  atende_sus         boolean NOT NULL DEFAULT false,
  funcionamento_24h  boolean NOT NULL DEFAULT false,
  fonte              text NOT NULL DEFAULT 'CADASTRO',
  data_atualizacao   date,
  criado_em          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_estabelecimento_cnpj CHECK (cnpj IS NULL OR cnpj ~ '^[0-9]{14}$'),
  CONSTRAINT ck_estabelecimento_cnes CHECK (cnes IS NULL OR cnes ~ '^[0-9]{7}$'),
  CONSTRAINT ck_estabelecimento_sus CHECK (NOT atende_sus OR cnes IS NOT NULL),
  CONSTRAINT ck_estabelecimento_publico CHECK (natureza <> 'PUBLICA' OR atende_sus)
);

CREATE TABLE especialidade (
  id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome  text NOT NULL UNIQUE,
  area  text NOT NULL
);

CREATE TABLE profissional_especialidade (
  profissional_id  uuid NOT NULL REFERENCES profissional(id) ON DELETE CASCADE,
  especialidade_id uuid NOT NULL REFERENCES especialidade(id) ON DELETE RESTRICT,
  PRIMARY KEY (profissional_id, especialidade_id)
);

-- Oferta: profissional + local + modalidade + financiamento + preço.
-- O agendamento referencia a oferta; o preço é copiado e congelado.
CREATE TABLE oferta (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profissional_id    uuid NOT NULL REFERENCES profissional(id) ON DELETE CASCADE,
  estabelecimento_id uuid REFERENCES estabelecimento(id) ON DELETE CASCADE,
  modalidade         modalidade NOT NULL,
  financiamento      financiamento NOT NULL,
  preco_centavos     integer NOT NULL,
  ativo              boolean NOT NULL DEFAULT true,
  criado_em          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_oferta_preco CHECK (preco_centavos >= 0),
  CONSTRAINT ck_oferta_convenio CHECK (financiamento <> 'CONVENIO' OR estabelecimento_id IS NOT NULL),
  CONSTRAINT ck_oferta_sus CHECK (financiamento <> 'SUS' OR estabelecimento_id IS NOT NULL)
);
CREATE UNIQUE INDEX uq_oferta
  ON oferta (profissional_id, modalidade, financiamento, COALESCE(estabelecimento_id, '00000000-0000-0000-0000-000000000000'::uuid));
-- Chave composta estável: o preço NÃO entra na identidade referenciada,
-- para que a oferta possa ser reprecificada sem quebrar reservas antigas.
ALTER TABLE oferta ADD CONSTRAINT uq_oferta_composta
  UNIQUE (id, profissional_id, modalidade, financiamento);

CREATE TABLE profissional_estabelecimento (
  profissional_id   uuid NOT NULL REFERENCES profissional(id) ON DELETE CASCADE,
  estabelecimento_id uuid NOT NULL REFERENCES estabelecimento(id) ON DELETE CASCADE,
  vinculo           tipo_vinculo NOT NULL DEFAULT 'PARCEIRO',
  ativo             boolean NOT NULL DEFAULT true,
  PRIMARY KEY (profissional_id, estabelecimento_id)
);

CREATE TABLE usuario_estabelecimento (
  usuario_id         uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  estabelecimento_id uuid NOT NULL REFERENCES estabelecimento(id) ON DELETE CASCADE,
  papel_gestao       text NOT NULL DEFAULT 'GESTOR',
  PRIMARY KEY (usuario_id, estabelecimento_id)
);

-- ---------------------------------------------------------------------------
-- AGENDA
-- ---------------------------------------------------------------------------
CREATE TABLE horario_disponibilidade (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profissional_id    uuid NOT NULL REFERENCES profissional(id) ON DELETE CASCADE,
  estabelecimento_id uuid REFERENCES estabelecimento(id) ON DELETE CASCADE,
  dia_semana         smallint NOT NULL,
  hora_inicio        time NOT NULL,
  hora_fim           time NOT NULL,
  duracao_min        integer NOT NULL,
  timezone           text NOT NULL DEFAULT 'America/Sao_Paulo',
  vigencia_inicio    date NOT NULL DEFAULT current_date,
  vigencia_fim       date,
  CONSTRAINT ck_horario_dia CHECK (dia_semana BETWEEN 0 AND 6),
  CONSTRAINT ck_horario_ordem CHECK (hora_fim > hora_inicio),
  CONSTRAINT ck_horario_duracao CHECK (duracao_min > 0),
  CONSTRAINT ck_horario_vigencia CHECK (vigencia_fim IS NULL OR vigencia_fim > vigencia_inicio)
);

CREATE TABLE horario_excecao (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profissional_id  uuid NOT NULL REFERENCES profissional(id) ON DELETE CASCADE,
  inicio           timestamptz NOT NULL,
  fim              timestamptz NOT NULL,
  motivo           text,
  CONSTRAINT ck_excecao_ordem CHECK (fim > inicio)
);

-- ---------------------------------------------------------------------------
-- CONVÊNIOS
-- ---------------------------------------------------------------------------
CREATE TABLE operadora (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ans_registro  text NOT NULL UNIQUE,
  nome          text NOT NULL
);

CREATE TABLE plano (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operadora_id uuid NOT NULL REFERENCES operadora(id) ON DELETE RESTRICT,
  codigo       text NOT NULL,
  segmentacao  text NOT NULL,
  abrangencia  text NOT NULL,
  UNIQUE (operadora_id, codigo)
);

CREATE TABLE rede_credenciada (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plano_id                  uuid NOT NULL REFERENCES plano(id) ON DELETE RESTRICT,
  estabelecimento_id        uuid NOT NULL REFERENCES estabelecimento(id) ON DELETE RESTRICT,
  profissional_id           uuid REFERENCES profissional(id) ON DELETE RESTRICT,
  vigencia_inicio           date NOT NULL,
  vigencia_fim              date,
  coparticipacao_percentual numeric(5,2) NOT NULL DEFAULT 0,
  contrato_url              text,
  cancelado_em              timestamptz,
  CONSTRAINT ck_rede_coparticipacao CHECK (coparticipacao_percentual BETWEEN 0 AND 100),
  CONSTRAINT ck_rede_vigencia CHECK (vigencia_fim IS NULL OR vigencia_fim > vigencia_inicio)
);

-- ---------------------------------------------------------------------------
-- TRANSAÇÃO
-- ---------------------------------------------------------------------------
CREATE TABLE vinculo_terapeutico (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id     uuid NOT NULL REFERENCES paciente(id) ON DELETE RESTRICT,
  profissional_id uuid NOT NULL REFERENCES profissional(id) ON DELETE RESTRICT,
  inicio          date NOT NULL DEFAULT current_date,
  fim             date,
  status          status_vinculo_terapeutico NOT NULL DEFAULT 'ATIVO',
  CONSTRAINT ck_vinculo_datas CHECK (fim IS NULL OR fim >= inicio)
);
CREATE UNIQUE INDEX uq_vinculo_ativo
  ON vinculo_terapeutico (paciente_id, profissional_id)
  WHERE status = 'ATIVO';

CREATE TABLE agendamento (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id         uuid NOT NULL REFERENCES paciente(id) ON DELETE RESTRICT,
  profissional_id     uuid NOT NULL,
  oferta_id           uuid NOT NULL,
  vinculo_id          uuid REFERENCES vinculo_terapeutico(id) ON DELETE RESTRICT,
  estabelecimento_id  uuid REFERENCES estabelecimento(id) ON DELETE RESTRICT,
  modalidade          modalidade NOT NULL,
  financiamento       financiamento NOT NULL,
  inicio              timestamptz NOT NULL,
  fim                 timestamptz NOT NULL,
  status              status_agendamento NOT NULL DEFAULT 'SOLICITADO',
  preco_centavos      integer NOT NULL,
  consentimento_id    uuid REFERENCES consentimento_lgpd(id) ON DELETE RESTRICT,
  contrato_aceito_em  timestamptz,
  contrato_versao     text,
  criado_em           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_agendamento_oferta FOREIGN KEY
    (oferta_id, profissional_id, modalidade, financiamento)
    REFERENCES oferta (id, profissional_id, modalidade, financiamento)
    ON DELETE RESTRICT,
  CONSTRAINT ck_agendamento_ordem CHECK (fim > inicio),
  CONSTRAINT ck_agendamento_preco CHECK (preco_centavos >= 0),
  CONSTRAINT ck_agendamento_sem_sus CHECK (financiamento <> 'SUS'),
  CONSTRAINT ck_agendamento_online CHECK (
    modalidade <> 'ONLINE' OR (
      consentimento_id IS NOT NULL
      AND contrato_aceito_em IS NOT NULL
      AND contrato_versao IS NOT NULL
    )
  )
);
-- Garantia concorrente de não sobreposição (a trigger é demonstração acadêmica)
ALTER TABLE agendamento ADD CONSTRAINT ex_agendamento_sem_overbooking
  EXCLUDE USING gist (
    profissional_id WITH =,
    tstzrange(inicio, fim, '[)') WITH &&
  ) WHERE (status IN ('SOLICITADO','CONFIRMADO'));

CREATE TABLE marco_terapeutico (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vinculo_id      uuid NOT NULL REFERENCES vinculo_terapeutico(id) ON DELETE CASCADE,
  tipo            tipo_marco NOT NULL,
  agendamento_id  uuid REFERENCES agendamento(id) ON DELETE SET NULL,
  origem          text NOT NULL DEFAULT 'SISTEMA',
  data            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_marco_origem CHECK (origem IN ('AGENDAMENTO','MANUAL','SISTEMA')),
  CONSTRAINT ck_marco_sessao CHECK (tipo <> 'TERCEIRA_SESSAO' OR origem = 'AGENDAMENTO'),
  UNIQUE (vinculo_id, tipo)
);

CREATE TABLE avaliacao (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  marco_id           uuid NOT NULL UNIQUE REFERENCES marco_terapeutico(id) ON DELETE RESTRICT,
  paciente_id        uuid NOT NULL REFERENCES paciente(id) ON DELETE RESTRICT,
  nota               smallint NOT NULL,
  anonimo            boolean NOT NULL DEFAULT true,
  comentario_privado text,
  status             status_avaliacao NOT NULL DEFAULT 'PENDENTE',
  motivo_rejeicao    text,
  criado_em          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_avaliacao_nota CHECK (nota BETWEEN 1 AND 5),
  CONSTRAINT ck_avaliacao_anonimo CHECK (anonimo),
  CONSTRAINT ck_avaliacao_rejeicao CHECK (status <> 'REJEITADO' OR motivo_rejeicao IS NOT NULL)
);

-- ---------------------------------------------------------------------------
-- ACOMPANHAMENTO (IA) — conteúdo sempre cifrado
-- ---------------------------------------------------------------------------
CREATE TABLE interacao_ia (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id   uuid NOT NULL REFERENCES paciente(id) ON DELETE RESTRICT,
  texto_cifrado bytea NOT NULL,
  key_version   integer NOT NULL,
  criado_em     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE resumo_gerado (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  interacao_id      uuid NOT NULL REFERENCES interacao_ia(id) ON DELETE RESTRICT,
  paciente_id       uuid NOT NULL REFERENCES paciente(id) ON DELETE RESTRICT,
  versao            integer NOT NULL DEFAULT 1,
  origem            text NOT NULL,
  modelo            text,
  prompt_versao     text,
  conteudo_cifrado  bytea NOT NULL,
  key_version       integer NOT NULL,
  status            status_resumo NOT NULL DEFAULT 'RASCUNHO',
  aprovado_em       timestamptz,
  criado_em         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_resumo_origem CHECK (origem IN ('IA','HUMANO')),
  CONSTRAINT ck_resumo_aprovado CHECK (status <> 'APROVADO' OR aprovado_em IS NOT NULL),
  UNIQUE (interacao_id, versao),
  UNIQUE (id, versao, paciente_id)
);

CREATE TABLE consentimento_acesso (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id     uuid NOT NULL REFERENCES paciente(id) ON DELETE RESTRICT,
  profissional_id uuid NOT NULL REFERENCES profissional(id) ON DELETE RESTRICT,
  resumo_id       uuid NOT NULL,
  resumo_versao   integer NOT NULL,
  escopo          jsonb NOT NULL DEFAULT '{}'::jsonb,
  expira_em       timestamptz NOT NULL,
  revogado_em     timestamptz,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  -- A FK composta prova que o paciente é o titular do resumo
  CONSTRAINT fk_consentimento_resumo FOREIGN KEY (resumo_id, resumo_versao, paciente_id)
    REFERENCES resumo_gerado(id, versao, paciente_id) ON DELETE RESTRICT,
  CONSTRAINT ck_consentimento_expiracao CHECK (expira_em > criado_em)
);

CREATE TABLE documento_profissional (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profissional_id uuid NOT NULL REFERENCES profissional(id) ON DELETE RESTRICT,
  tipo            text NOT NULL,
  url             text NOT NULL,
  hash            text NOT NULL,
  verificado_em   timestamptz
);

-- ---------------------------------------------------------------------------
-- GOVERNANÇA
-- ---------------------------------------------------------------------------
CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  ator_id     uuid,
  acao        text NOT NULL,
  entidade    text NOT NULL,
  entidade_id text,
  payload     jsonb NOT NULL DEFAULT '{}'::jsonb,
  criado_em   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE evento_crise (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id     uuid REFERENCES paciente(id) ON DELETE SET NULL,
  encaminhamento  text NOT NULL,
  criado_em       timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE interacao_ia IS 'Relato bruto cifrado; nunca legível em repouso.';
COMMENT ON TABLE resumo_gerado IS 'Resumo versionado e cifrado; RASCUNHO por padrão; conteúdo imutável.';
COMMENT ON TABLE audit_log IS 'Trilha imutável: INSERT apenas por função; sem UPDATE/DELETE.';
COMMENT ON TABLE agendamento IS 'Preço e oferta congelados; sem financiamento SUS; EXCLUDE gist impede sobreposição.';
COMMENT ON TABLE oferta IS 'Preço, modalidade, local e financiamento; fonte única do preço do agendamento.';
