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
