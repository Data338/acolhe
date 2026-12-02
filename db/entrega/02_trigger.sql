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
