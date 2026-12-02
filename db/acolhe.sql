-- ============================================================================
-- ACOLHE — script único do banco (PostgreSQL 16+)
-- Uso: psql -U postgres -d acolhe -f acolhe.sql
-- Ordem: DDL, triggers, índices, roles/RLS, views
-- ============================================================================


-- ############################################################################
-- # 01_ddl.sql
-- ############################################################################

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

-- ############################################################################
-- # 02_trigger.sql
-- ############################################################################

-- ============================================================================
-- ACOLHE — 02_trigger.sql  (v2.1)
-- Integridade definida pelo usuário + funções de apoio
-- ============================================================================

DROP FUNCTION IF EXISTS fn_ler_resumo_autorizado(uuid, uuid);

CREATE OR REPLACE FUNCTION fn_idade(p_nascimento date) RETURNS integer
LANGUAGE sql IMMUTABLE AS $$
  SELECT date_part('year', age(current_date, p_nascimento))::integer;
$$;

-- ---------------------------------------------------------------------------
-- 1. Elegibilidade central (usada por trigger e view)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_profissional_elegivel(p_profissional_id uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_tipo tipo_profissional;
  v_ativo boolean;
  v_aprovado timestamptz;
BEGIN
  SELECT tipo, ativo, aprovado_em INTO v_tipo, v_ativo, v_aprovado
  FROM profissional WHERE id = p_profissional_id;

  IF NOT FOUND OR NOT v_ativo THEN
    RETURN false;
  END IF;

  IF v_tipo IN ('PSICANALISTA','COUNSELOR','OUTRO') THEN
    RETURN v_aprovado IS NOT NULL;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM registro_profissional r
    WHERE r.profissional_id = p_profissional_id
      AND r.status = 'ATIVO'
      AND fn_conselho_compativel(v_tipo, r.tipo_conselho)
      AND (
        v_tipo <> 'PSIQUIATRA'
        OR (r.rqe IS NOT NULL AND r.rqe_especialidade = 'PSIQUIATRIA')
      )
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Registro profissional: tipo ↔ conselho ↔ RQE
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_valida_registro_tipo() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_tipo tipo_profissional;
BEGIN
  SELECT tipo INTO v_tipo FROM profissional WHERE id = NEW.profissional_id;

  IF NOT fn_conselho_compativel(v_tipo, NEW.tipo_conselho) THEN
    RAISE EXCEPTION 'Conselho % incompatível com o tipo %', NEW.tipo_conselho, v_tipo;
  END IF;

  IF v_tipo = 'PSIQUIATRA' AND NEW.status = 'ATIVO' THEN
    IF NEW.rqe IS NULL OR NEW.rqe_especialidade <> 'PSIQUIATRIA' THEN
      RAISE EXCEPTION 'Psiquiatra exige RQE de Psiquiatria verificado';
    END IF;
  END IF;

  IF NEW.status = 'ATIVO' AND (NEW.verificado_em IS NULL OR NEW.evidencia_url IS NULL) THEN
    RAISE EXCEPTION 'Registro ATIVO exige data de verificação e evidência';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_valida_registro_tipo
BEFORE INSERT OR UPDATE ON registro_profissional
FOR EACH ROW EXECUTE FUNCTION fn_valida_registro_tipo();

-- Revalida quando o tipo do profissional muda
CREATE OR REPLACE FUNCTION fn_valida_profissional_tipo() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_ok boolean;
BEGIN
  IF NEW.tipo = OLD.tipo THEN
    RETURN NEW;
  END IF;

  IF NEW.tipo IN ('PSICANALISTA','COUNSELOR','OUTRO') THEN
    IF NEW.aprovado_em IS NULL THEN
      RAISE EXCEPTION 'Tipo não regulamentado exige aprovação cadastral';
    END IF;
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM registro_profissional r
    WHERE r.profissional_id = NEW.id
      AND r.status = 'ATIVO'
      AND fn_conselho_compativel(NEW.tipo, r.tipo_conselho)
      AND (NEW.tipo <> 'PSIQUIATRA' OR (r.rqe IS NOT NULL AND r.rqe_especialidade = 'PSIQUIATRIA'))
  ) INTO v_ok;

  IF NOT v_ok THEN
    RAISE EXCEPTION 'Novo tipo exige registro ativo compatível';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_valida_profissional_tipo
BEFORE UPDATE OF tipo ON profissional
FOR EACH ROW EXECUTE FUNCTION fn_valida_profissional_tipo();

-- ---------------------------------------------------------------------------
-- 3. Oferta: natureza do estabelecimento x financiamento
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_valida_oferta() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_natureza natureza_estabelecimento;
  v_atende boolean;
BEGIN
  IF NEW.estabelecimento_id IS NOT NULL THEN
    SELECT natureza, atende_sus INTO v_natureza, v_atende
    FROM estabelecimento WHERE id = NEW.estabelecimento_id;

    IF NEW.financiamento = 'CONVENIO' AND v_natureza = 'PUBLICA' THEN
      RAISE EXCEPTION 'Serviço público não aceita convênio';
    END IF;

    IF NEW.financiamento = 'SUS' AND (v_natureza <> 'PUBLICA' OR NOT v_atende) THEN
      RAISE EXCEPTION 'Oferta SUS exige estabelecimento público que atende SUS';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_valida_oferta
BEFORE INSERT OR UPDATE ON oferta
FOR EACH ROW EXECUTE FUNCTION fn_valida_oferta();

-- ---------------------------------------------------------------------------
-- 4. Agendamento: oferta, elegibilidade, consentimento, menor, overbooking
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_agendamento_oferta() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_prof uuid; v_estab uuid; v_mod modalidade; v_fin financiamento;
  v_preco integer; v_ativo boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.oferta_id <> OLD.oferta_id
       OR NEW.profissional_id <> OLD.profissional_id
       OR NEW.modalidade <> OLD.modalidade
       OR NEW.financiamento <> OLD.financiamento
       OR NEW.preco_centavos <> OLD.preco_centavos THEN
      RAISE EXCEPTION 'Oferta e preço do agendamento são imutáveis';
    END IF;
    RETURN NEW;
  END IF;

  SELECT profissional_id, estabelecimento_id, modalidade, financiamento, preco_centavos, ativo
  INTO v_prof, v_estab, v_mod, v_fin, v_preco, v_ativo
  FROM oferta WHERE id = NEW.oferta_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Oferta inexistente';
  END IF;
  IF NOT v_ativo THEN
    RAISE EXCEPTION 'Oferta inativa';
  END IF;

  NEW.profissional_id := v_prof;
  NEW.estabelecimento_id := v_estab;
  NEW.modalidade := v_mod;
  NEW.financiamento := v_fin;
  NEW.preco_centavos := v_preco;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_01_agendamento_oferta
BEFORE INSERT OR UPDATE ON agendamento
FOR EACH ROW EXECUTE FUNCTION fn_agendamento_oferta();

CREATE OR REPLACE FUNCTION fn_agendamento_elegivel() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  -- Cancelar, faltar ou realizar não exige revalidar habilitação
  IF NEW.status NOT IN ('SOLICITADO','CONFIRMADO') THEN
    RETURN NEW;
  END IF;

  IF NOT fn_profissional_elegivel(NEW.profissional_id) THEN
    RAISE EXCEPTION 'Profissional sem perfil ativo e habilitação compatível';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_02_agendamento_elegivel
BEFORE INSERT OR UPDATE ON agendamento
FOR EACH ROW EXECUTE FUNCTION fn_agendamento_elegivel();

CREATE OR REPLACE FUNCTION fn_valida_consentimento_tele() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_usuario uuid;
  v_titular uuid; v_representado uuid; v_finalidade finalidade_consentimento; v_revogado timestamptz;
BEGIN
  -- Encerrar atendimento (cancelar, faltar ou realizar) não exige consentimento vigente
  IF NEW.status IN ('CANCELADO','FALTOU','REALIZADO') THEN
    RETURN NEW;
  END IF;

  IF NEW.modalidade <> 'ONLINE' THEN
    RETURN NEW;
  END IF;

  SELECT usuario_id INTO v_usuario FROM paciente WHERE id = NEW.paciente_id;

  SELECT titular_usuario_id, representado_usuario_id, finalidade, revogado_em
  INTO v_titular, v_representado, v_finalidade, v_revogado
  FROM consentimento_lgpd WHERE id = NEW.consentimento_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Consentimento inexistente';
  END IF;

  IF v_revogado IS NOT NULL THEN
    RAISE EXCEPTION 'Consentimento revogado';
  END IF;

  IF v_finalidade <> 'TELEATENDIMENTO' THEN
    RAISE EXCEPTION 'Consentimento não é de teleatendimento';
  END IF;

  IF v_titular <> v_usuario AND COALESCE(v_representado, '00000000-0000-0000-0000-000000000000'::uuid) <> v_usuario THEN
    RAISE EXCEPTION 'Consentimento pertence a outro titular';
  END IF;

  IF NEW.contrato_aceito_em IS NULL OR NEW.contrato_versao IS NULL THEN
    RAISE EXCEPTION 'Teleconsulta exige contrato aceito e versão';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_03_valida_consentimento_tele
BEFORE INSERT OR UPDATE ON agendamento
FOR EACH ROW EXECUTE FUNCTION fn_valida_consentimento_tele();

CREATE OR REPLACE FUNCTION fn_menor_tem_responsavel(p_paciente_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1
    FROM paciente p
    JOIN responsavel_legal rl ON rl.paciente_id = p.id AND rl.ativo
    JOIN consentimento_lgpd c ON c.id = rl.consentimento_id
    WHERE p.id = p_paciente_id
      AND c.revogado_em IS NULL
      AND (c.titular_usuario_id = p.usuario_id OR c.representado_usuario_id = p.usuario_id)
      AND c.aceitante_usuario_id = rl.responsavel_usuario_id
      AND c.finalidade IN ('CADASTRO','ACOMPANHAMENTO','TELEATENDIMENTO')
  );
$$;

CREATE OR REPLACE FUNCTION fn_valida_menor_agendamento() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_nasc date;
BEGIN
  -- Encerrar atendimento não pode ser bloqueado pela revogação do responsável
  IF NEW.status IN ('CANCELADO','FALTOU','REALIZADO') THEN
    RETURN NEW;
  END IF;

  SELECT data_nascimento INTO v_nasc FROM paciente WHERE id = NEW.paciente_id;
  IF fn_idade(v_nasc) < 18 AND NOT fn_menor_tem_responsavel(NEW.paciente_id) THEN
    RAISE EXCEPTION 'Paciente menor exige responsável legal ativo com consentimento vinculado';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_04_valida_menor_agendamento
BEFORE INSERT OR UPDATE ON agendamento
FOR EACH ROW EXECUTE FUNCTION fn_valida_menor_agendamento();

CREATE OR REPLACE FUNCTION fn_sem_overbooking() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status IN ('SOLICITADO','CONFIRMADO') THEN
    IF EXISTS (
      SELECT 1 FROM agendamento a
      WHERE a.profissional_id = NEW.profissional_id
        AND a.id <> COALESCE(NEW.id, gen_random_uuid())
        AND a.status IN ('SOLICITADO','CONFIRMADO')
        AND tstzrange(a.inicio, a.fim, '[)') && tstzrange(NEW.inicio, NEW.fim, '[)')
    ) THEN
      RAISE EXCEPTION 'Horário já ocupado para o profissional %', NEW.profissional_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_05_sem_overbooking
BEFORE INSERT OR UPDATE ON agendamento
FOR EACH ROW EXECUTE FUNCTION fn_sem_overbooking();

-- ---------------------------------------------------------------------------
-- 5. Vínculo e marcos derivados de sessões realizadas
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_valida_vinculo_update() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.status <> OLD.status THEN
    IF NEW.status IN ('ENCERRADO','INTERROMPIDO') THEN
      IF fn_current_profissional() IS DISTINCT FROM OLD.profissional_id THEN
        RAISE EXCEPTION 'Somente o profissional responsável encerra o vínculo';
      END IF;
      NEW.fim := COALESCE(NEW.fim, current_date);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_09_valida_vinculo
BEFORE UPDATE ON vinculo_terapeutico
FOR EACH ROW EXECUTE FUNCTION fn_valida_vinculo_update();

CREATE OR REPLACE FUNCTION fn_vinculo_sessao() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_vinculo uuid;
BEGIN
  IF NEW.status <> 'REALIZADO' OR OLD.status = 'REALIZADO' THEN
    RETURN NEW;
  END IF;

  SELECT id INTO v_vinculo
  FROM vinculo_terapeutico
  WHERE paciente_id = NEW.paciente_id
    AND profissional_id = NEW.profissional_id
    AND status = 'ATIVO'
  LIMIT 1;

  IF v_vinculo IS NULL THEN
    INSERT INTO vinculo_terapeutico (paciente_id, profissional_id)
    VALUES (NEW.paciente_id, NEW.profissional_id)
    ON CONFLICT (paciente_id, profissional_id) WHERE status = 'ATIVO' DO NOTHING
    RETURNING id INTO v_vinculo;

    IF v_vinculo IS NULL THEN
      SELECT id INTO v_vinculo FROM vinculo_terapeutico
      WHERE paciente_id = NEW.paciente_id
        AND profissional_id = NEW.profissional_id
        AND status = 'ATIVO'
      LIMIT 1;
    END IF;
  END IF;

  NEW.vinculo_id := v_vinculo;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_10_vinculo_sessao
BEFORE UPDATE OF status ON agendamento
FOR EACH ROW EXECUTE FUNCTION fn_vinculo_sessao();

CREATE OR REPLACE FUNCTION fn_marca_sessao() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_sessoes integer;
BEGIN
  IF NEW.status <> 'REALIZADO' OR OLD.status = 'REALIZADO' OR NEW.vinculo_id IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO marco_terapeutico (vinculo_id, tipo, origem, data)
  VALUES (NEW.vinculo_id, 'INICIO', 'SISTEMA', NEW.fim)
  ON CONFLICT (vinculo_id, tipo) DO NOTHING;

  SELECT count(*) INTO v_sessoes
  FROM agendamento a
  WHERE a.vinculo_id = NEW.vinculo_id
    AND a.status = 'REALIZADO';

  IF v_sessoes >= 3 THEN
    INSERT INTO marco_terapeutico (vinculo_id, tipo, agendamento_id, origem, data)
    VALUES (NEW.vinculo_id, 'TERCEIRA_SESSAO', NEW.id, 'AGENDAMENTO', NEW.fim)
    ON CONFLICT (vinculo_id, tipo) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_20_marca_sessao
AFTER UPDATE OF status ON agendamento
FOR EACH ROW EXECUTE FUNCTION fn_marca_sessao();

CREATE OR REPLACE FUNCTION fn_valida_marco() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_pac uuid; v_prof uuid; v_status status_vinculo_terapeutico;
BEGIN
  SELECT paciente_id, profissional_id, status INTO v_pac, v_prof, v_status
  FROM vinculo_terapeutico WHERE id = NEW.vinculo_id;

  IF v_status <> 'ATIVO' AND NEW.tipo <> 'ENCERRAMENTO' THEN
    RAISE EXCEPTION 'Vínculo não está ativo';
  END IF;

  IF NEW.tipo IN ('INICIO','TERCEIRA_SESSAO') AND NEW.origem = 'MANUAL' THEN
    RAISE EXCEPTION 'Marcos de sessão são derivados de agendamentos realizados';
  END IF;

  IF NEW.tipo IN ('ALTA','ENCERRAMENTO') THEN
    IF fn_current_profissional() IS DISTINCT FROM v_prof THEN
      RAISE EXCEPTION 'Somente o profissional responsável registra alta/encerramento';
    END IF;
  END IF;

  IF NEW.tipo = 'TERCEIRA_SESSAO' THEN
    IF NEW.agendamento_id IS NULL THEN
      RAISE EXCEPTION 'Marco de terceira sessão exige agendamento';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM agendamento a
      WHERE a.id = NEW.agendamento_id
        AND a.status = 'REALIZADO'
        AND a.paciente_id = v_pac
        AND a.profissional_id = v_prof
    ) THEN
      RAISE EXCEPTION 'Agendamento não realizado ou de outro vínculo';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_11_valida_marco
BEFORE INSERT OR UPDATE ON marco_terapeutico
FOR EACH ROW EXECUTE FUNCTION fn_valida_marco();

CREATE OR REPLACE FUNCTION fn_valida_avaliacao() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_tipo tipo_marco; v_pac uuid; v_prof uuid; v_vinc uuid; v_status status_vinculo_terapeutico;
  v_sessoes integer;
BEGIN
  SELECT m.tipo, v.paciente_id, v.profissional_id, v.id, v.status
  INTO v_tipo, v_pac, v_prof, v_vinc, v_status
  FROM marco_terapeutico m
  JOIN vinculo_terapeutico v ON v.id = m.vinculo_id
  WHERE m.id = NEW.marco_id;

  IF v_pac IS DISTINCT FROM fn_current_paciente() THEN
    RAISE EXCEPTION 'Avaliação só pelo paciente do vínculo';
  END IF;

  IF v_tipo NOT IN ('TERCEIRA_SESSAO','ALTA') THEN
    RAISE EXCEPTION 'Marco não elegível para avaliação';
  END IF;

  IF v_tipo = 'TERCEIRA_SESSAO' THEN
    SELECT count(*) INTO v_sessoes FROM agendamento
    WHERE vinculo_id = v_vinc AND status = 'REALIZADO';
    IF v_sessoes < 3 THEN
      RAISE EXCEPTION 'Avaliação exige três sessões realizadas';
    END IF;
  ELSE
    IF v_status <> 'ENCERRADO' THEN
      RAISE EXCEPTION 'Avaliação de alta exige vínculo encerrado';
    END IF;
  END IF;

  NEW.paciente_id := v_pac;
  NEW.status := 'PENDENTE';
  NEW.motivo_rejeicao := NULL;
  NEW.anonimo := true;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_12_valida_avaliacao
BEFORE INSERT ON avaliacao
FOR EACH ROW EXECUTE FUNCTION fn_valida_avaliacao();

-- ---------------------------------------------------------------------------
-- 6. Menor: cadastro e acompanhamento
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_valida_menor_paciente() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF fn_idade(NEW.data_nascimento) < 18 AND NOT fn_menor_tem_responsavel(NEW.id) THEN
    RAISE EXCEPTION 'Cadastro de menor exige responsável legal com consentimento vinculado';
  END IF;
  RETURN NEW;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_valida_menor_paciente
AFTER INSERT OR UPDATE ON paciente
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION fn_valida_menor_paciente();

CREATE OR REPLACE FUNCTION fn_valida_menor_responsavel() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_paciente uuid;
BEGIN
  v_paciente := COALESCE(NEW.paciente_id, OLD.paciente_id);
  IF fn_idade((SELECT data_nascimento FROM paciente WHERE id = v_paciente)) < 18
     AND NOT fn_menor_tem_responsavel(v_paciente) THEN
    RAISE EXCEPTION 'Menor ficaria sem responsável legal ativo';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE CONSTRAINT TRIGGER trg_valida_menor_responsavel
AFTER INSERT OR UPDATE OR DELETE ON responsavel_legal
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION fn_valida_menor_responsavel();

CREATE OR REPLACE FUNCTION fn_valida_responsavel_consentimento() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_usuario uuid;
  v_titular uuid; v_representado uuid; v_aceitante uuid;
  v_finalidade finalidade_consentimento; v_revogado timestamptz;
BEGIN
  SELECT usuario_id INTO v_usuario FROM paciente WHERE id = NEW.paciente_id;

  SELECT titular_usuario_id, representado_usuario_id, aceitante_usuario_id, finalidade, revogado_em
  INTO v_titular, v_representado, v_aceitante, v_finalidade, v_revogado
  FROM consentimento_lgpd WHERE id = NEW.consentimento_id;

  IF NOT FOUND OR v_revogado IS NOT NULL THEN
    RAISE EXCEPTION 'Consentimento inexistente ou revogado';
  END IF;

  IF v_aceitante <> NEW.responsavel_usuario_id THEN
    RAISE EXCEPTION 'Aceitante do consentimento não é o responsável informado';
  END IF;

  IF v_titular <> v_usuario
     AND COALESCE(v_representado, '00000000-0000-0000-0000-000000000000'::uuid) <> v_usuario THEN
    RAISE EXCEPTION 'Consentimento não pertence ao menor';
  END IF;

  IF v_finalidade NOT IN ('CADASTRO','ACOMPANHAMENTO','TELEATENDIMENTO') THEN
    RAISE EXCEPTION 'Finalidade do consentimento incompatível';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_08_valida_responsavel_consentimento
BEFORE INSERT OR UPDATE ON responsavel_legal
FOR EACH ROW EXECUTE FUNCTION fn_valida_responsavel_consentimento();

CREATE OR REPLACE FUNCTION fn_valida_menor_interacao() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_nasc date;
BEGIN
  SELECT data_nascimento INTO v_nasc FROM paciente WHERE id = NEW.paciente_id;
  IF fn_idade(v_nasc) < 18 AND NOT fn_menor_tem_responsavel(NEW.paciente_id) THEN
    RAISE EXCEPTION 'Acompanhamento de menor suspenso: responsável/consentimento inválido';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_13_valida_menor_interacao
BEFORE INSERT ON interacao_ia
FOR EACH ROW EXECUTE FUNCTION fn_valida_menor_interacao();

-- ---------------------------------------------------------------------------
-- 7. Resumo: titularidade, versionamento e imutabilidade
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_resumo_titularidade() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_pac uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT paciente_id INTO v_pac FROM interacao_ia WHERE id = NEW.interacao_id;
    IF v_pac IS NULL THEN
      RAISE EXCEPTION 'Interação inexistente';
    END IF;
    NEW.paciente_id := v_pac;
    RETURN NEW;
  END IF;

  IF NEW.interacao_id <> OLD.interacao_id
     OR NEW.paciente_id <> OLD.paciente_id
     OR NEW.versao <> OLD.versao
     OR NEW.conteudo_cifrado IS DISTINCT FROM OLD.conteudo_cifrado THEN
    RAISE EXCEPTION 'Edição de resumo exige nova versão';
  END IF;

  IF OLD.status = 'APROVADO' AND NEW.status <> 'APROVADO' THEN
    RAISE EXCEPTION 'Resumo aprovado não pode ser reaberto; crie nova versão';
  END IF;

  IF NEW.status = 'APROVADO' AND NEW.aprovado_em IS NULL THEN
    NEW.aprovado_em := now();
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_06_resumo_titularidade
BEFORE INSERT OR UPDATE ON resumo_gerado
FOR EACH ROW EXECUTE FUNCTION fn_resumo_titularidade();

-- ---------------------------------------------------------------------------
-- 8. Auditoria
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_protege_audit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log é imutável (INSERT apenas)';
END;
$$;

CREATE TRIGGER trg_protege_audit
BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION fn_protege_audit();

CREATE OR REPLACE FUNCTION fn_registrar_auditoria(
  p_ator_id uuid,
  p_acao text,
  p_entidade text,
  p_entidade_id text,
  p_payload jsonb DEFAULT '{}'::jsonb
) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  INSERT INTO audit_log (ator_id, acao, entidade, entidade_id, payload)
  VALUES (p_ator_id, p_acao, p_entidade, p_entidade_id, COALESCE(p_payload, '{}'::jsonb));
$$;

CREATE OR REPLACE FUNCTION fn_audita_resumo() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_id uuid;
  v_status text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_id := OLD.id;
    v_status := to_jsonb(OLD)->>'status';
  ELSE
    v_id := NEW.id;
    v_status := to_jsonb(NEW)->>'status';
  END IF;

  INSERT INTO audit_log (ator_id, acao, entidade, entidade_id, payload)
  VALUES (NULL, TG_OP, TG_TABLE_NAME, v_id::text,
          jsonb_build_object('status', v_status));

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_audita_resumo
AFTER INSERT OR UPDATE OR DELETE ON resumo_gerado
FOR EACH ROW EXECUTE FUNCTION fn_audita_resumo();

CREATE TRIGGER trg_audita_consentimento
AFTER INSERT OR UPDATE OR DELETE ON consentimento_acesso
FOR EACH ROW EXECUTE FUNCTION fn_audita_resumo();

-- ---------------------------------------------------------------------------
-- 9. Leitura auditada: destinatário vem da sessão, não do cliente
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_ler_resumo_autorizado(p_resumo_id uuid)
RETURNS TABLE (conteudo_cifrado bytea, key_version integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_prof uuid;
  v_ok boolean;
BEGIN
  v_prof := fn_current_profissional();

  IF v_prof IS NULL THEN
    RAISE EXCEPTION 'Chamada exige profissional autenticado';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM consentimento_acesso c
    JOIN resumo_gerado r
      ON r.id = c.resumo_id
     AND r.versao = c.resumo_versao
     AND r.paciente_id = c.paciente_id
    WHERE c.resumo_id = p_resumo_id
      AND c.profissional_id = v_prof
      AND c.revogado_em IS NULL
      AND c.expira_em > now()
      AND r.status = 'APROVADO'
  ) INTO v_ok;

  IF NOT v_ok THEN
    RAISE EXCEPTION 'Sem consentimento vigente para este resumo';
  END IF;

  INSERT INTO audit_log (ator_id, acao, entidade, entidade_id, payload)
  VALUES (v_prof, 'LER_RESUMO', 'resumo_gerado', p_resumo_id::text,
          jsonb_build_object('versao_consentida', true));

  RETURN QUERY
    SELECT r.conteudo_cifrado, r.key_version FROM resumo_gerado r WHERE r.id = p_resumo_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- 10. Consentimento: não se apaga, revoga-se
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_bloqueia_delete_consentimento() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.revogado_em IS NULL THEN
    RAISE EXCEPTION 'Consentimento não pode ser apagado; revogue com revogado_em';
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_bloqueia_delete_consentimento
BEFORE DELETE ON consentimento_lgpd
FOR EACH ROW EXECUTE FUNCTION fn_bloqueia_delete_consentimento();

-- ---------------------------------------------------------------------------
-- 11. Operações administrativas (executadas com a role acolhe_admin)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_admin_altera_papel(p_usuario_id uuid, p_papel papel_usuario)
RETURNS void
LANGUAGE sql SET search_path = public, pg_temp AS $$
  UPDATE usuario SET papel = p_papel WHERE id = p_usuario_id;
$$;

CREATE OR REPLACE FUNCTION fn_admin_verifica_registro(
  p_registro_id uuid,
  p_status status_registro,
  p_evidencia_url text
) RETURNS void
LANGUAGE sql SET search_path = public, pg_temp AS $$
  UPDATE registro_profissional
  SET status = p_status,
      verificado_em = now(),
      evidencia_url = p_evidencia_url
  WHERE id = p_registro_id;
$$;

-- ---------------------------------------------------------------------------
-- 12. Papel de usuário: só administrador cria/promove ADMIN
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_valida_usuario_papel() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.papel = 'ADMIN' AND current_user NOT IN ('acolhe_admin','postgres') THEN
    RAISE EXCEPTION 'Somente administrador cria ou promove usuário ADMIN';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_14_valida_usuario_papel
BEFORE INSERT OR UPDATE OF papel ON usuario
FOR EACH ROW EXECUTE FUNCTION fn_valida_usuario_papel();

-- ---------------------------------------------------------------------------
-- 13. Credencial alterada invalida a verificação anterior
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_invalida_verificacao() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'ATIVO'
     AND current_user NOT IN ('acolhe_admin','postgres')
     AND (
       NEW.numero IS DISTINCT FROM OLD.numero
       OR NEW.uf IS DISTINCT FROM OLD.uf
       OR NEW.tipo_conselho IS DISTINCT FROM OLD.tipo_conselho
       OR NEW.rqe IS DISTINCT FROM OLD.rqe
       OR NEW.rqe_especialidade IS DISTINCT FROM OLD.rqe_especialidade
     ) THEN
    NEW.status := 'NAO_VERIFICADO';
    NEW.verificado_em := NULL;
    NEW.evidencia_url := NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_07_invalida_verificacao
BEFORE UPDATE ON registro_profissional
FOR EACH ROW EXECUTE FUNCTION fn_invalida_verificacao();

-- ---------------------------------------------------------------------------
-- 14. Aprovação cadastral é ato administrativo
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_protege_profissional() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF current_user IN ('acolhe_admin','postgres') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.aprovado_em IS NOT NULL THEN
      RAISE EXCEPTION 'Aprovação cadastral é ato administrativo';
    END IF;
  ELSIF NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em THEN
    RAISE EXCEPTION 'Aprovação cadastral é ato administrativo';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_08_protege_profissional
BEFORE INSERT OR UPDATE ON profissional
FOR EACH ROW EXECUTE FUNCTION fn_protege_profissional();

-- ---------------------------------------------------------------------------
-- 15. Transições de status do agendamento por ator
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_valida_transicao_agendamento() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_pac uuid;
  v_prof uuid;
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF current_user IN ('acolhe_admin','postgres') THEN
    RETURN NEW;
  END IF;

  v_pac := fn_current_paciente();
  v_prof := fn_current_profissional();

  IF OLD.status = 'SOLICITADO' AND NEW.status = 'CONFIRMADO' THEN
    IF v_prof IS DISTINCT FROM OLD.profissional_id THEN
      RAISE EXCEPTION 'Somente o profissional confirma a reserva';
    END IF;

  ELSIF NEW.status = 'REALIZADO' THEN
    IF v_prof IS DISTINCT FROM OLD.profissional_id THEN
      RAISE EXCEPTION 'Somente o profissional declara a sessão realizada';
    END IF;
    IF OLD.status <> 'CONFIRMADO' THEN
      RAISE EXCEPTION 'Sessão só pode ser realizada a partir de CONFIRMADO';
    END IF;
    IF OLD.inicio > now() THEN
      RAISE EXCEPTION 'Sessão futura não pode ser declarada realizada';
    END IF;

  ELSIF NEW.status = 'FALTOU' THEN
    IF v_prof IS DISTINCT FROM OLD.profissional_id THEN
      RAISE EXCEPTION 'Somente o profissional registra falta';
    END IF;
    IF OLD.status <> 'CONFIRMADO' THEN
      RAISE EXCEPTION 'Falta só a partir de CONFIRMADO';
    END IF;

  ELSIF NEW.status = 'CANCELADO' THEN
    IF v_pac IS DISTINCT FROM OLD.paciente_id AND v_prof IS DISTINCT FROM OLD.profissional_id THEN
      RAISE EXCEPTION 'Somente as partes cancelam a reserva';
    END IF;

  ELSE
    RAISE EXCEPTION 'Transição de status não permitida: % -> %', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_06_valida_transicao_status
BEFORE UPDATE OF status ON agendamento
FOR EACH ROW EXECUTE FUNCTION fn_valida_transicao_agendamento();

-- ############################################################################
-- # 03_indice.sql
-- ############################################################################

-- ============================================================================
-- ACOLHE — 03_indice.sql  (v2.1)
-- Índices de busca e de apoio às regras
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Elegibilidade e tipo (base da busca)
CREATE INDEX idx_profissional_ativo_tipo
  ON profissional (ativo, tipo)
  WHERE ativo = true;

-- Busca textual por nome público
CREATE INDEX idx_profissional_nome_trgm
  ON profissional USING gin (nome_publico gin_trgm_ops);

-- Localização: clínica → endereço → município
CREATE INDEX idx_endereco_municipio ON endereco (municipio_id);
CREATE INDEX idx_municipio_uf ON municipio (uf, nome);
CREATE INDEX idx_prof_estab_estabelecimento
  ON profissional_estabelecimento (estabelecimento_id, ativo);

-- Oferta: modalidade, financiamento e faixa de preço
CREATE INDEX idx_oferta_busca
  ON oferta (modalidade, financiamento, preco_centavos)
  WHERE ativo = true;
CREATE INDEX idx_oferta_profissional
  ON oferta (profissional_id, ativo);

-- Agenda e verificação de sobreposição
CREATE INDEX idx_agendamento_prof_inicio ON agendamento (profissional_id, inicio);
CREATE INDEX idx_agendamento_paciente ON agendamento (paciente_id, inicio);
CREATE INDEX idx_agendamento_vinculo ON agendamento (vinculo_id, status);

-- Avaliações e vínculos
CREATE INDEX idx_avaliacao_marco ON avaliacao (marco_id, status);
CREATE INDEX idx_marco_vinculo ON marco_terapeutico (vinculo_id, tipo);
CREATE INDEX idx_vinculo_profissional ON vinculo_terapeutico (profissional_id, status);

-- Convênio: contrato vigente por plano
CREATE INDEX idx_rede_plano_vigencia
  ON rede_credenciada (plano_id, vigencia_inicio, vigencia_fim);

-- Consentimento de acesso por destinatário
CREATE INDEX idx_consentimento_profissional
  ON consentimento_acesso (profissional_id, expira_em)
  WHERE revogado_em IS NULL;

-- Relato do paciente
CREATE INDEX idx_interacao_paciente ON interacao_ia (paciente_id, criado_em DESC);

-- Sessão: busca e expiração
CREATE INDEX idx_sessao_usuario ON sessao (usuario_id, expira_em DESC);
CREATE INDEX idx_sessao_ativa ON sessao (refresh_hash)
  WHERE revogado_em IS NULL;

-- O índice da restrição EXCLUDE (ex_agendamento_sem_overbooking) é criado
-- automaticamente pelo PostgreSQL e cobre (profissional_id, período).

-- ############################################################################
-- # 04_roles.sql
-- ############################################################################

-- ============================================================================
-- ACOLHE — 04_roles.sql  (v2.1)
-- Contas, permissões por coluna e Row-Level Security
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'acolhe_owner') THEN
    CREATE ROLE acolhe_owner NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'acolhe_app') THEN
    CREATE ROLE acolhe_app LOGIN PASSWORD 'troque_em_producao' NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'acolhe_readonly') THEN
    CREATE ROLE acolhe_readonly NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'acolhe_admin') THEN
    CREATE ROLE acolhe_admin NOLOGIN;
  END IF;
END
$$;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO acolhe_app, acolhe_readonly, acolhe_admin;

-- Toda função nasce com EXECUTE para PUBLIC; removemos e concedemos por papel.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- Funções de contexto (SECURITY DEFINER para evitar recursão de RLS)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_current_usuario() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT NULLIF(current_setting('app.usuario_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION fn_current_paciente() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT id FROM paciente WHERE usuario_id = fn_current_usuario();
$$;

CREATE OR REPLACE FUNCTION fn_current_profissional() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT id FROM profissional WHERE usuario_id = fn_current_usuario();
$$;

CREATE OR REPLACE FUNCTION fn_criar_usuario(
  p_email text, p_senha_hash text, p_papel papel_usuario
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_papel NOT IN ('PACIENTE','PROFISSIONAL') THEN
    RAISE EXCEPTION 'Papel não permitido no cadastro';
  END IF;
  INSERT INTO usuario (email, senha_hash, papel)
  VALUES (lower(p_email), p_senha_hash, p_papel)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION fn_autenticar(p_email text)
RETURNS TABLE (id uuid, senha_hash text, papel papel_usuario, ativo boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.id, u.senha_hash, u.papel, u.ativo
  FROM usuario u
  WHERE u.email = lower(p_email);
$$;

CREATE OR REPLACE FUNCTION fn_protege_usuario() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF current_user IN ('acolhe_admin','postgres') THEN
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM fn_current_usuario() THEN
    RAISE EXCEPTION 'Usuário só altera a própria conta';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION fn_valida_consentimento_criacao() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF current_user IN ('acolhe_admin','postgres') THEN
    RETURN NEW;
  END IF;
  IF NEW.aceitante_usuario_id IS DISTINCT FROM fn_current_usuario() THEN
    RAISE EXCEPTION 'O aceite deve ser manifestado pelo próprio aceitante';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_16_protege_usuario
BEFORE UPDATE ON usuario
FOR EACH ROW EXECUTE FUNCTION fn_protege_usuario();

CREATE TRIGGER trg_17_valida_consentimento_criacao
BEFORE INSERT ON consentimento_lgpd
FOR EACH ROW EXECUTE FUNCTION fn_valida_consentimento_criacao();


-- ---------------------------------------------------------------------------
-- acolhe_app: DML mínimo, sem colunas administrativas
-- ---------------------------------------------------------------------------
GRANT SELECT ON usuario TO acolhe_app;
GRANT UPDATE (email, senha_hash) ON usuario TO acolhe_app;

GRANT SELECT, INSERT, UPDATE ON paciente, responsavel_legal TO acolhe_app;
GRANT SELECT ON profissional TO acolhe_app;
GRANT INSERT (usuario_id, tipo, nome_publico, bio, ativo) ON profissional TO acolhe_app;
GRANT UPDATE (nome_publico, bio, ativo) ON profissional TO acolhe_app;

GRANT SELECT ON registro_profissional TO acolhe_app;
GRANT INSERT (profissional_id, tipo_conselho, numero, uf, rqe, rqe_especialidade)
  ON registro_profissional TO acolhe_app;
GRANT UPDATE (numero, uf, rqe, rqe_especialidade)
  ON registro_profissional TO acolhe_app;

GRANT SELECT, INSERT ON estabelecimento TO acolhe_app;
GRANT UPDATE (nome_fantasia, razao_social, funcionamento_24h) ON estabelecimento TO acolhe_app;

GRANT SELECT, INSERT, UPDATE ON endereco, municipio, especialidade TO acolhe_app;
GRANT SELECT, INSERT, DELETE ON profissional_especialidade TO acolhe_app;

GRANT SELECT, INSERT ON oferta TO acolhe_app;
GRANT UPDATE (preco_centavos, ativo) ON oferta TO acolhe_app;

GRANT SELECT ON profissional_estabelecimento, usuario_estabelecimento TO acolhe_app;

GRANT SELECT, INSERT, UPDATE ON horario_disponibilidade, horario_excecao TO acolhe_app;

GRANT SELECT, INSERT, UPDATE ON operadora, plano, rede_credenciada TO acolhe_app;

GRANT SELECT, INSERT, UPDATE ON vinculo_terapeutico TO acolhe_app;
GRANT SELECT, INSERT ON marco_terapeutico TO acolhe_app;

GRANT SELECT ON agendamento TO acolhe_app;
GRANT INSERT (paciente_id, oferta_id, inicio, fim, consentimento_id, contrato_aceito_em, contrato_versao)
  ON agendamento TO acolhe_app;
GRANT UPDATE (status, inicio, fim, consentimento_id, contrato_aceito_em, contrato_versao, vinculo_id)
  ON agendamento TO acolhe_app;

GRANT SELECT ON avaliacao TO acolhe_app;
GRANT INSERT (marco_id, nota, comentario_privado) ON avaliacao TO acolhe_app;

GRANT SELECT, INSERT ON interacao_ia TO acolhe_app;
GRANT SELECT ON resumo_gerado TO acolhe_app;
GRANT INSERT (interacao_id, versao, origem, modelo, prompt_versao, conteudo_cifrado, key_version)
  ON resumo_gerado TO acolhe_app;
GRANT UPDATE (status, aprovado_em) ON resumo_gerado TO acolhe_app;

GRANT SELECT ON consentimento_acesso TO acolhe_app;
GRANT INSERT (paciente_id, profissional_id, resumo_id, resumo_versao, escopo, expira_em)
  ON consentimento_acesso TO acolhe_app;
GRANT UPDATE (expira_em, revogado_em) ON consentimento_acesso TO acolhe_app;

GRANT SELECT, INSERT ON consentimento_lgpd TO acolhe_app;
GRANT UPDATE (revogado_em) ON consentimento_lgpd TO acolhe_app;

GRANT SELECT, INSERT ON documento_profissional TO acolhe_app;
GRANT SELECT, INSERT, UPDATE ON sessao TO acolhe_app;
GRANT SELECT, INSERT ON evento_crise TO acolhe_app;

-- Funções usadas pela aplicação
GRANT EXECUTE ON FUNCTION fn_current_usuario() TO acolhe_app;
GRANT EXECUTE ON FUNCTION fn_current_paciente() TO acolhe_app;
GRANT EXECUTE ON FUNCTION fn_current_profissional() TO acolhe_app;
GRANT EXECUTE ON FUNCTION fn_registrar_auditoria(uuid, text, text, text, jsonb) TO acolhe_app;
GRANT EXECUTE ON FUNCTION fn_ler_resumo_autorizado(uuid) TO acolhe_app;
GRANT EXECUTE ON FUNCTION fn_criar_usuario(text, text, papel_usuario) TO acolhe_app;
GRANT EXECUTE ON FUNCTION fn_autenticar(text) TO acolhe_app;
GRANT EXECUTE ON FUNCTION fn_profissional_elegivel(uuid) TO acolhe_app, acolhe_readonly, acolhe_admin;
GRANT EXECUTE ON FUNCTION fn_conselho_compativel(tipo_profissional, tipo_conselho) TO acolhe_app, acolhe_readonly, acolhe_admin;

-- ---------------------------------------------------------------------------
-- acolhe_admin: moderação e catálogo; NÃO lê resumo/relato
-- ---------------------------------------------------------------------------
GRANT SELECT, UPDATE (papel, ativo) ON usuario TO acolhe_admin;
GRANT SELECT, UPDATE (aprovado_em, ativo) ON profissional TO acolhe_admin;
GRANT SELECT, INSERT, UPDATE ON registro_profissional TO acolhe_admin;
GRANT SELECT, INSERT, UPDATE ON estabelecimento, operadora, plano, rede_credenciada TO acolhe_admin;
GRANT SELECT, INSERT, UPDATE, DELETE ON profissional_estabelecimento, usuario_estabelecimento TO acolhe_admin;
GRANT SELECT, UPDATE ON avaliacao TO acolhe_admin;
GRANT SELECT ON documento_profissional TO acolhe_admin;
GRANT SELECT ON audit_log TO acolhe_admin;
GRANT SELECT ON especialidade TO acolhe_admin;

GRANT EXECUTE ON FUNCTION fn_admin_altera_papel(uuid, papel_usuario) TO acolhe_admin;
GRANT EXECUTE ON FUNCTION fn_admin_verifica_registro(uuid, status_registro, text) TO acolhe_admin;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
ALTER TABLE usuario ENABLE ROW LEVEL SECURITY;
ALTER TABLE paciente ENABLE ROW LEVEL SECURITY;
ALTER TABLE responsavel_legal ENABLE ROW LEVEL SECURITY;
ALTER TABLE profissional ENABLE ROW LEVEL SECURITY;
ALTER TABLE registro_profissional ENABLE ROW LEVEL SECURITY;
ALTER TABLE profissional_especialidade ENABLE ROW LEVEL SECURITY;
ALTER TABLE oferta ENABLE ROW LEVEL SECURITY;
ALTER TABLE horario_disponibilidade ENABLE ROW LEVEL SECURITY;
ALTER TABLE horario_excecao ENABLE ROW LEVEL SECURITY;
ALTER TABLE agendamento ENABLE ROW LEVEL SECURITY;
ALTER TABLE vinculo_terapeutico ENABLE ROW LEVEL SECURITY;
ALTER TABLE marco_terapeutico ENABLE ROW LEVEL SECURITY;
ALTER TABLE avaliacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE interacao_ia ENABLE ROW LEVEL SECURITY;
ALTER TABLE resumo_gerado ENABLE ROW LEVEL SECURITY;
ALTER TABLE consentimento_acesso ENABLE ROW LEVEL SECURITY;
ALTER TABLE consentimento_lgpd ENABLE ROW LEVEL SECURITY;
ALTER TABLE evento_crise ENABLE ROW LEVEL SECURITY;
ALTER TABLE documento_profissional ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessao ENABLE ROW LEVEL SECURITY;

CREATE POLICY p_usuario_self ON usuario
  USING (id = fn_current_usuario());
CREATE POLICY p_usuario_admin ON usuario
  FOR ALL TO acolhe_admin USING (true) WITH CHECK (true);

CREATE POLICY p_paciente_self ON paciente
  USING (usuario_id = fn_current_usuario());

CREATE POLICY p_responsavel_self ON responsavel_legal
  USING (responsavel_usuario_id = fn_current_usuario() OR paciente_id = fn_current_paciente());

CREATE POLICY p_profissional_self ON profissional
  USING (usuario_id = fn_current_usuario());

CREATE POLICY p_registro_self ON registro_profissional
  USING (profissional_id = fn_current_profissional());
CREATE POLICY p_registro_admin ON registro_profissional
  FOR ALL TO acolhe_admin USING (true) WITH CHECK (true);

CREATE POLICY p_esp_read ON profissional_especialidade FOR SELECT USING (true);
CREATE POLICY p_esp_write ON profissional_especialidade
  FOR ALL USING (profissional_id = fn_current_profissional())
  WITH CHECK (profissional_id = fn_current_profissional());

CREATE POLICY p_oferta_read ON oferta FOR SELECT USING (true);
CREATE POLICY p_oferta_write ON oferta
  FOR ALL USING (profissional_id = fn_current_profissional())
  WITH CHECK (profissional_id = fn_current_profissional());

CREATE POLICY p_horario_read ON horario_disponibilidade FOR SELECT USING (true);
CREATE POLICY p_horario_write ON horario_disponibilidade
  FOR ALL USING (profissional_id = fn_current_profissional())
  WITH CHECK (profissional_id = fn_current_profissional());

CREATE POLICY p_excecao_read ON horario_excecao FOR SELECT USING (true);
CREATE POLICY p_excecao_write ON horario_excecao
  FOR ALL USING (profissional_id = fn_current_profissional())
  WITH CHECK (profissional_id = fn_current_profissional());

CREATE POLICY p_agendamento_partes ON agendamento
  USING (paciente_id = fn_current_paciente() OR profissional_id = fn_current_profissional())
  WITH CHECK (paciente_id = fn_current_paciente() OR profissional_id = fn_current_profissional());

CREATE POLICY p_vinculo_partes ON vinculo_terapeutico
  USING (paciente_id = fn_current_paciente() OR profissional_id = fn_current_profissional())
  WITH CHECK (paciente_id = fn_current_paciente() OR profissional_id = fn_current_profissional());

CREATE POLICY p_marco_partes ON marco_terapeutico
  USING (EXISTS (
    SELECT 1 FROM vinculo_terapeutico v
    WHERE v.id = vinculo_id
      AND (v.paciente_id = fn_current_paciente() OR v.profissional_id = fn_current_profissional())
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM vinculo_terapeutico v
    WHERE v.id = vinculo_id
      AND (v.paciente_id = fn_current_paciente() OR v.profissional_id = fn_current_profissional())
  ));

CREATE POLICY p_avaliacao_partes ON avaliacao
  USING (EXISTS (
    SELECT 1 FROM marco_terapeutico m
    JOIN vinculo_terapeutico v ON v.id = m.vinculo_id
    WHERE m.id = marco_id
      AND (v.paciente_id = fn_current_paciente() OR v.profissional_id = fn_current_profissional())
  ))
  WITH CHECK (paciente_id = fn_current_paciente());
CREATE POLICY p_avaliacao_admin ON avaliacao
  FOR ALL TO acolhe_admin USING (true) WITH CHECK (true);

CREATE POLICY p_interacao_self ON interacao_ia
  USING (paciente_id = fn_current_paciente())
  WITH CHECK (paciente_id = fn_current_paciente());

CREATE POLICY p_resumo_owner ON resumo_gerado
  USING (paciente_id = fn_current_paciente())
  WITH CHECK (paciente_id = fn_current_paciente());

CREATE POLICY p_consentimento_acesso_partes ON consentimento_acesso
  USING (paciente_id = fn_current_paciente() OR profissional_id = fn_current_profissional())
  WITH CHECK (paciente_id = fn_current_paciente());

CREATE POLICY p_consentimento_lgpd_titular ON consentimento_lgpd
  USING (titular_usuario_id = fn_current_usuario()
         OR representado_usuario_id = fn_current_usuario()
         OR aceitante_usuario_id = fn_current_usuario())
  WITH CHECK (aceitante_usuario_id = fn_current_usuario());

CREATE POLICY p_evento_crise_self ON evento_crise
  USING (paciente_id = fn_current_paciente() OR paciente_id IS NULL)
  WITH CHECK (paciente_id IS NULL OR paciente_id = fn_current_paciente());

CREATE POLICY p_documento_self ON documento_profissional
  USING (profissional_id = fn_current_profissional());
CREATE POLICY p_documento_admin ON documento_profissional
  FOR ALL TO acolhe_admin USING (true) WITH CHECK (true);

CREATE POLICY p_sessao_self ON sessao
  USING (usuario_id = fn_current_usuario())
  WITH CHECK (usuario_id = fn_current_usuario());

-- Admin: acesso de moderação às tabelas administrativas
CREATE POLICY p_admin_profissional ON profissional
  FOR ALL TO acolhe_admin USING (true) WITH CHECK (true);
CREATE POLICY p_admin_estabelecimento ON estabelecimento
  FOR ALL TO acolhe_admin USING (true) WITH CHECK (true);

-- O owner mantém acesso para migrações e funções SECURITY DEFINER.
GRANT ALL ON ALL TABLES IN SCHEMA public TO acolhe_owner;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO acolhe_owner;

-- ############################################################################
-- # 05_view.sql
-- ############################################################################

-- ============================================================================
-- ACOLHE — 05_view.sql  (v2.1)
-- Views públicas e de apoio
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Perfil público: só elegíveis; sem CPF, e-mail, telefone ou endereço residencial
-- Média NULL enquanto houver menos de 3 avaliações aprovadas.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_profissional_publico AS
WITH base AS (
  SELECT p.id, p.nome_publico, p.tipo
  FROM profissional p
  WHERE fn_profissional_elegivel(p.id)
),
reg AS (
  SELECT b.id, r.tipo_conselho, r.numero, r.uf, r.rqe
  FROM base b
  LEFT JOIN LATERAL (
    SELECT r.*
    FROM registro_profissional r
    WHERE r.profissional_id = b.id
      AND r.status = 'ATIVO'
      AND fn_conselho_compativel(b.tipo, r.tipo_conselho)
    ORDER BY r.verificado_em DESC NULLS LAST
    LIMIT 1
  ) r ON true
),
avaliacoes AS (
  SELECT
    v.profissional_id,
    count(*) FILTER (WHERE a.status = 'APROVADO') AS qtd,
    CASE
      WHEN count(*) FILTER (WHERE a.status = 'APROVADO') >= 3
      THEN avg(a.nota) FILTER (WHERE a.status = 'APROVADO')
      ELSE NULL
    END AS media
  FROM avaliacao a
  JOIN marco_terapeutico m ON m.id = a.marco_id
  JOIN vinculo_terapeutico v ON v.id = m.vinculo_id
  GROUP BY v.profissional_id
),
local AS (
  SELECT DISTINCT ON (pe.profissional_id)
    pe.profissional_id, m.nome AS cidade, m.uf
  FROM profissional_estabelecimento pe
  JOIN estabelecimento e ON e.id = pe.estabelecimento_id
  JOIN endereco en ON en.id = e.endereco_id
  JOIN municipio m ON m.codigo_ibge = en.municipio_id
  WHERE pe.ativo
  ORDER BY pe.profissional_id, e.id
),
ofertas AS (
  SELECT
    o.profissional_id,
    array_agg(DISTINCT o.modalidade ORDER BY o.modalidade) AS modalidades,
    min(o.preco_centavos) AS preco_min_centavos
  FROM oferta o
  WHERE o.ativo
  GROUP BY o.profissional_id
),
especialidades AS (
  SELECT
    pe.profissional_id,
    array_agg(s.nome ORDER BY s.nome) AS nomes
  FROM profissional_especialidade pe
  JOIN especialidade s ON s.id = pe.especialidade_id
  GROUP BY pe.profissional_id
)
SELECT
  b.id,
  b.nome_publico,
  b.tipo,
  r.tipo_conselho,
  r.numero,
  r.uf,
  r.rqe,
  COALESCE(esp.nomes, ARRAY[]::text[]) AS especialidades,
  COALESCE(of.modalidades, ARRAY[]::modalidade[]) AS modalidades,
  l.cidade,
  l.uf AS cidade_uf,
  of.preco_min_centavos,
  av.media,
  COALESCE(av.qtd, 0) AS qtd_avaliacoes
FROM base b
LEFT JOIN reg r ON r.id = b.id
LEFT JOIN especialidades esp ON esp.profissional_id = b.id
LEFT JOIN ofertas of ON of.profissional_id = b.id
LEFT JOIN local l ON l.profissional_id = b.id
LEFT JOIN avaliacoes av ON av.profissional_id = b.id;

-- ---------------------------------------------------------------------------
-- Oferta pública (fonte do agendamento)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_oferta_publica AS
SELECT
  o.id,
  o.profissional_id,
  o.modalidade,
  o.financiamento,
  o.preco_centavos,
  o.estabelecimento_id,
  m.nome AS cidade,
  m.uf
FROM oferta o
JOIN profissional p ON p.id = o.profissional_id
LEFT JOIN estabelecimento e ON e.id = o.estabelecimento_id
LEFT JOIN endereco en ON en.id = e.endereco_id
LEFT JOIN municipio m ON m.codigo_ibge = en.municipio_id
WHERE o.ativo
  AND fn_profissional_elegivel(o.profissional_id);

-- ---------------------------------------------------------------------------
-- Slots livres nos próximos 30 dias (todos os inícios da grade)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_agenda_disponivel AS
WITH dias AS (
  SELECT
    hd.*,
    (current_date + gs) AS dia
  FROM horario_disponibilidade hd
  CROSS JOIN generate_series(0, 29) AS gs
  WHERE (current_date + gs) >= hd.vigencia_inicio
    AND (hd.vigencia_fim IS NULL OR (current_date + gs) < hd.vigencia_fim)
    AND EXTRACT(DOW FROM (current_date + gs))::integer = hd.dia_semana
),
slots AS (
  SELECT
    d.profissional_id,
    d.estabelecimento_id,
    (s.inicio AT TIME ZONE d.timezone) AS slot_inicio,
    ((s.inicio + (d.duracao_min || ' minutes')::interval) AT TIME ZONE d.timezone) AS slot_fim
  FROM dias d
  CROSS JOIN LATERAL (
    SELECT gs AS inicio
    FROM generate_series(
      d.dia + d.hora_inicio,
      d.dia + d.hora_fim - (d.duracao_min || ' minutes')::interval,
      (d.duracao_min || ' minutes')::interval
    ) AS gs
  ) s
)
SELECT DISTINCT
  s.profissional_id,
  s.estabelecimento_id,
  s.slot_inicio,
  s.slot_fim
FROM slots s
WHERE s.slot_inicio > now()
  AND NOT EXISTS (
    SELECT 1 FROM agendamento a
    WHERE a.profissional_id = s.profissional_id
      AND a.status IN ('SOLICITADO','CONFIRMADO')
      AND tstzrange(a.inicio, a.fim, '[)') && tstzrange(s.slot_inicio, s.slot_fim, '[)')
  )
  AND NOT EXISTS (
    SELECT 1 FROM horario_excecao x
    WHERE x.profissional_id = s.profissional_id
      AND tstzrange(x.inicio, x.fim, '[)') && tstzrange(s.slot_inicio, s.slot_fim, '[)')
  );

-- ---------------------------------------------------------------------------
-- Avaliação agregada (só aprovadas; média só com 3+)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_avaliacao_agregada AS
SELECT
  v.profissional_id,
  count(*) FILTER (WHERE a.status = 'APROVADO') AS qtd_aprovadas,
  CASE
    WHEN count(*) FILTER (WHERE a.status = 'APROVADO') >= 3
    THEN avg(a.nota) FILTER (WHERE a.status = 'APROVADO')
    ELSE NULL
  END AS media
FROM avaliacao a
JOIN marco_terapeutico m ON m.id = a.marco_id
JOIN vinculo_terapeutico v ON v.id = m.vinculo_id
GROUP BY v.profissional_id;

-- ---------------------------------------------------------------------------
-- Diretório SUS: CAPS com proveniência
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_caps_municipio AS
SELECT
  e.cnes,
  e.razao_social,
  e.tipo,
  e.funcionamento_24h,
  m.codigo_ibge,
  m.nome AS municipio,
  m.uf,
  e.fonte,
  e.data_atualizacao
FROM estabelecimento e
JOIN endereco en ON en.id = e.endereco_id
JOIN municipio m ON m.codigo_ibge = en.municipio_id
WHERE e.tipo IN ('CAPS_I','CAPS_II','CAPS_III','CAPS_AD','CAPS_AD_III','CAPS_I_INFANTIL')
  AND e.atende_sus;

COMMENT ON VIEW vw_profissional_publico IS
  'Perfis elegíveis. Não expõe CPF, e-mail, telefone, endereço residencial nem avaliações individualizadas.';

-- ---------------------------------------------------------------------------
-- Permissão de leitura das views
-- ---------------------------------------------------------------------------
GRANT SELECT ON
  vw_profissional_publico, vw_oferta_publica, vw_agenda_disponivel,
  vw_avaliacao_agregada, vw_caps_municipio
TO acolhe_readonly, acolhe_app;
