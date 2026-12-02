# Trabalho para compor 3AF — Banco de Dados

| | |
|---|---|
| **Sistema** | Acolhe — plataforma de conexão e acompanhamento em saúde mental |
| **Aluno** | Andrei Celcius Tenorio de Gusmão Junior |
| **RA** | 202501240 |
| **Sala** | 4B |
| **Entrega** | 27/11/2026 |

---

## Checklist de entrega

| Item avaliado (1 ponto cada) | Onde está |
|---|---|
| Introdução do projeto | §1 |
| DDL com as 4 integridades | §2.1 a §2.4 |
| Trigger | §3 |
| Campo indexado | §4 |
| Contas e permissões | §5 |
| View | §6 |
| Modelo de IA e prompt | §7 |

## 1. Introdução

O Acolhe é uma plataforma web que conecta pacientes a profissionais e serviços de saúde mental no Brasil. O sistema tem três camadas: diretório (busca de profissionais, clínicas e serviços do SUS), transação (agendamento, convênio e avaliação verificada) e acompanhamento (registro do cotidiano do paciente, resumo assistido por IA e compartilhamento consentido com o profissional).

O banco foi projetado para o domínio real: valida registro profissional (CRP, CRM+RQE, CREFITO, CRESS, COREN), distingue clínica privada, filantrópica e pública, modela convênio como rede credenciada, impede sobreposição de agenda, protege dados sensíveis de saúde e mantém trilha de auditoria. O prontuário não fica no marketplace; a IA não diagnostica e todo resumo depende de aprovação do paciente.

**Stack:** PostgreSQL 16+, NestJS, TypeScript e Next.js.

**Arquivos completos:** `db/entrega/01_ddl.sql` a `05_view.sql`. Abaixo, apenas os trechos referentes a cada item avaliado.

---

## 2. Criação das tabelas (DDL) — as 4 integridades

### 2.1 Integridade de entidade (PK)

Cada tabela tem chave primária declarada. Entidades usam `uuid`; município usa o código IBGE; relacionamentos N:N usam chave composta.

```sql
CREATE TABLE paciente (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id       uuid NOT NULL UNIQUE REFERENCES usuario(id) ON DELETE RESTRICT,
  cpf              char(11) NOT NULL UNIQUE,
  nome             text NOT NULL,
  data_nascimento  date NOT NULL,
  criado_em        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE municipio (
  codigo_ibge  char(7) PRIMARY KEY,
  nome         text NOT NULL,
  uf           char(2) NOT NULL
);

CREATE TABLE responsavel_legal (
  paciente_id             uuid NOT NULL REFERENCES paciente(id) ON DELETE CASCADE,
  responsavel_usuario_id  uuid NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
  parentesco              text NOT NULL,
  consentimento_id        uuid NOT NULL REFERENCES consentimento_lgpd(id) ON DELETE RESTRICT,
  ativo                   boolean NOT NULL DEFAULT true,
  PRIMARY KEY (paciente_id, responsavel_usuario_id)
);

-- Unicidade do registro de conselho: o mesmo CRP/CRM não pode pertencer a dois profissionais
CREATE UNIQUE INDEX uq_registro_conselho
  ON registro_profissional (tipo_conselho, uf, numero)
  WHERE tipo_conselho <> 'NENHUM';
```

### 2.2 Integridade de domínio (tipo, NOT NULL, CHECK)

```sql
CREATE TYPE tipo_conselho AS ENUM ('CRP','CRM','CREFITO','CRESS','COREN','NENHUM');
CREATE TYPE modalidade AS ENUM ('PRESENCIAL','ONLINE','HIBRIDO');
CREATE TYPE status_agendamento AS ENUM ('SOLICITADO','AGUARDANDO_REGULACAO','CONFIRMADO','REALIZADO','FALTOU','CANCELADO');

-- Formato do registro por conselho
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

-- Documentos e geografia
CONSTRAINT ck_estabelecimento_cnpj CHECK (cnpj IS NULL OR cnpj ~ '^[0-9]{14}$'),
CONSTRAINT ck_estabelecimento_cnes CHECK (cnes IS NULL OR cnes ~ '^[0-9]{7}$'),
CONSTRAINT ck_endereco_cep        CHECK (cep ~ '^[0-9]{8}$'),

-- Regras de negócio
CONSTRAINT ck_agendamento_ordem    CHECK (fim > inicio),
CONSTRAINT ck_agendamento_preco    CHECK (preco_centavos >= 0),
CONSTRAINT ck_agendamento_sem_sus  CHECK (financiamento <> 'SUS'),
CONSTRAINT ck_agendamento_online CHECK (
  modalidade <> 'ONLINE' OR (
    consentimento_id IS NOT NULL
    AND contrato_aceito_em IS NOT NULL
    AND contrato_versao IS NOT NULL
  )
),
CONSTRAINT ck_avaliacao_nota CHECK (nota BETWEEN 1 AND 5)
```

### 2.3 Integridade referencial (FK)

Ações explícitas: `RESTRICT` em entidades protegidas, `CASCADE` apenas em dependentes fracos. Nunca há `CASCADE` em dado sensível.

```sql
CREATE TABLE agendamento (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id         uuid NOT NULL REFERENCES paciente(id) ON DELETE RESTRICT,
  oferta_id           uuid NOT NULL,
  profissional_id     uuid NOT NULL,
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
  CONSTRAINT fk_agendamento_oferta FOREIGN KEY
    (oferta_id, profissional_id, modalidade, financiamento)
    REFERENCES oferta (id, profissional_id, modalidade, financiamento)
);

CREATE TABLE consentimento_acesso (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id    uuid NOT NULL REFERENCES paciente(id) ON DELETE RESTRICT,
  profissional_id uuid NOT NULL REFERENCES profissional(id) ON DELETE RESTRICT,
  resumo_id      uuid NOT NULL,
  resumo_versao  integer NOT NULL,
  expira_em      timestamptz NOT NULL,
  revogado_em    timestamptz,
  CONSTRAINT fk_consentimento_resumo FOREIGN KEY (resumo_id, resumo_versao, paciente_id)
    REFERENCES resumo_gerado(id, versao, paciente_id) ON DELETE RESTRICT
);
```

### 2.4 Integridade definida pelo usuário (trigger)

Ver seção 3. A trigger `trg_valida_registro_tipo` garante que o conselho seja compatível com a profissão e que psiquiatra tenha RQE de Psiquiatria; a `trg_05_sem_overbooking` demonstra a regra de agenda, com garantia concorrente pela constraint `EXCLUDE`.

**Tabelas criadas (30):** `usuario`, `consentimento_lgpd`, `paciente`, `responsavel_legal`, `profissional`, `registro_profissional`, `municipio`, `endereco`, `estabelecimento`, `especialidade`, `profissional_especialidade`, `oferta`, `profissional_estabelecimento`, `usuario_estabelecimento`, `horario_disponibilidade`, `horario_excecao`, `operadora`, `plano`, `rede_credenciada`, `agendamento`, `vinculo_terapeutico`, `marco_terapeutico`, `avaliacao`, `interacao_ia`, `resumo_gerado`, `consentimento_acesso`, `documento_profissional`, `sessao`, `audit_log`, `evento_crise`.

---

## 3. Trigger

**Trigger de agenda (requisito acadêmico):**

```sql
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
```

**Garantia concorrente (o que a trigger sozinha não resolve):**

```sql
ALTER TABLE agendamento ADD CONSTRAINT ex_agendamento_sem_overbooking
  EXCLUDE USING gist (
    profissional_id WITH =,
    tstzrange(inicio, fim, '[)') WITH &&
  ) WHERE (status IN ('SOLICITADO','CONFIRMADO'));
```

**Trigger de habilitação profissional:**

```sql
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
```

---

## 4. Campo indexado

```sql
-- Busca por elegibilidade e tipo (perfil ativo)
CREATE INDEX idx_profissional_ativo_tipo
  ON profissional (ativo, tipo)
  WHERE ativo = true;

-- Busca textual por nome público
CREATE INDEX idx_profissional_nome_trgm
  ON profissional USING gin (nome_publico gin_trgm_ops);

-- Localização da clínica
CREATE INDEX idx_endereco_municipio ON endereco (municipio_id);
CREATE INDEX idx_municipio_uf ON municipio (uf, nome);

-- Filtro por modalidade, financiamento e preço
CREATE INDEX idx_oferta_busca
  ON oferta (modalidade, financiamento, preco_centavos)
  WHERE ativo = true;

-- Agenda e sobreposição
CREATE INDEX idx_agendamento_prof_inicio ON agendamento (profissional_id, inicio);
```

O índice `idx_profissional_ativo_tipo` é o principal: cobre a elegibilidade usada por toda busca. O `idx_oferta_busca` cobre modalidade + financiamento + faixa de preço. O `EXCLUDE` cria automaticamente um índice GiST para a regra de agenda.

---

## 5. Contas e permissões

```sql
CREATE ROLE acolhe_owner NOLOGIN;                 -- DDL e migrations
CREATE ROLE acolhe_app LOGIN PASSWORD '...' NOBYPASSRLS;
CREATE ROLE acolhe_readonly NOLOGIN;              -- relatórios
CREATE ROLE acolhe_admin NOLOGIN;                 -- moderação

REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO acolhe_app, acolhe_readonly, acolhe_admin;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;

-- Grants por coluna: a aplicação não altera papel, status de registro nem preço.
GRANT SELECT ON usuario TO acolhe_app;
GRANT UPDATE (email, senha_hash) ON usuario TO acolhe_app;
-- cadastro só pela função; papel ADMIN não é criado pela aplicação
GRANT EXECUTE ON FUNCTION fn_criar_usuario(text, text, papel_usuario) TO acolhe_app;
GRANT EXECUTE ON FUNCTION fn_autenticar(text) TO acolhe_app;

ALTER TABLE usuario ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_usuario_self ON usuario USING (id = fn_current_usuario());

GRANT SELECT, INSERT, UPDATE ON paciente, responsavel_legal TO acolhe_app;
GRANT SELECT ON profissional TO acolhe_app;
GRANT INSERT (usuario_id, tipo, nome_publico, bio, ativo) ON profissional TO acolhe_app;
GRANT UPDATE (nome_publico, bio, ativo) ON profissional TO acolhe_app;

GRANT SELECT ON registro_profissional TO acolhe_app;
GRANT INSERT (profissional_id, tipo_conselho, numero, uf, rqe, rqe_especialidade)
  ON registro_profissional TO acolhe_app;
GRANT UPDATE (numero, uf, rqe, rqe_especialidade)
  ON registro_profissional TO acolhe_app;

GRANT SELECT ON agendamento TO acolhe_app;
GRANT INSERT (paciente_id, oferta_id, inicio, fim, consentimento_id, contrato_aceito_em, contrato_versao)
  ON agendamento TO acolhe_app;
GRANT UPDATE (status, inicio, fim, consentimento_id, contrato_aceito_em, contrato_versao, vinculo_id)
  ON agendamento TO acolhe_app;

GRANT EXECUTE ON FUNCTION fn_registrar_auditoria(uuid, text, text, text, jsonb) TO acolhe_app;
GRANT EXECUTE ON FUNCTION fn_ler_resumo_autorizado(uuid) TO acolhe_app;

-- A aplicação NÃO recebe audit_log direto: escrita só pela função, sem UPDATE/DELETE.
```

**Row-Level Security (isolamento por titular):**

```sql
ALTER TABLE paciente ENABLE ROW LEVEL SECURITY;

CREATE POLICY p_paciente_self ON paciente
  USING (usuario_id = fn_current_usuario());

ALTER TABLE agendamento ENABLE ROW LEVEL SECURITY;

CREATE POLICY p_agendamento_partes ON agendamento
  USING (paciente_id = fn_current_paciente() OR profissional_id = fn_current_profissional())
  WITH CHECK (paciente_id = fn_current_paciente() OR profissional_id = fn_current_profissional());
```

A identidade é definida por transação (`SET LOCAL app.usuario_id`), sem sobreviver ao pool. `acolhe_app` não é owner e não tem `BYPASSRLS`.

---

## 6. View

```sql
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
```

A view expõe apenas perfis elegíveis (função central que checa tipo, registro compatível e RQE) e nunca CPF, e-mail, telefone, endereço residencial ou avaliações individualizadas. A média é nula enquanto houver menos de 3 avaliações aprovadas.

---

## 7. Uso de IA

| Item | Descrição |
|---|---|
| **Modelo** | DeepSeek V4.1 Flash (OpenCode) |
| **Uso** | Levantamento de domínio, modelagem, DDL, triggers, views e revisão |
| **Prompt 1 — domínio** | “Levante o domínio de saúde mental no Brasil para modelagem de banco: habilitação profissional (CRP/CRM/RQE), teleatendimento, SUS/RAPS, ANS/DUT, LGPD, publicidade, crise, mercado e dados de apoio. Para cada achado, cite lei, artigo ou resolução e aponte o impacto no schema. Separe FATO de INTERPRETAÇÃO e marque o que não confirmou.” |
| **Prompt 2 — requisitos e DDL** | “Atue como analista de requisitos e arquiteto de dados. Modele um sistema de saúde mental no Brasil com PostgreSQL, observando CFP, CFM, ANS, SUS e LGPD. Entregue 16 requisitos funcionais com ator, fluxo, regras e fonte; DDL com as 4 integridades, trigger, índice, roles/RLS e view. Não guarde prontuário, não cobre do paciente, não faça ranking e não use comissão por encaminhamento.” |
| **Prompt 3 — revisão** | “Revise o plano e o SQL como auditor. Teste em PostgreSQL: tente burlar overbooking, elegibilidade, consentimento, menor, leitura de resumo, preço, papel e credencial. Liste cada falha com alvo, severidade, correção e fonte. Não reescreva o projeto inteiro; apenas aponte.” |
| **Validação** | SQL executado em PostgreSQL 16; triggers, RLS e views testados com dados sintéticos. Rodadas 2, 3 e 4: preço imutável, consentimento alheio, escalada de papel, autoaprovação, leitura por destinatário indevido, titularidade do resumo, consentimento de menor, slots completos, marcos por vínculo, credencial alterada invalidando verificação, aceite do responsável, transições de status por ator, reprecificação sem quebrar reservas e cancelamento após revogação. |
