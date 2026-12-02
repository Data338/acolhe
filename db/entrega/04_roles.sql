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
