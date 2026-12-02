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
