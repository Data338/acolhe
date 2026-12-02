# Caderno de prova — Banco de Dados

**Foco:** os conceitos do trabalho (DDL com as 4 integridades, trigger, índice, contas/permissões, view) + fundamentos que o professor costuma cobrar.
**Base:** projeto Acolhe (PostgreSQL). Todos os exemplos existem em `db/entrega/01..05.sql`.
**Como estudar:** 40 min lendo as seções 1–8, 20 min nas pegadinhas (9), 40 min no simulado (10), 10 min na cola (11).

---

## 1. Mapa do que cai

| Bloco | O que saber | Peso típico |
|---|---|---|
| Modelo relacional | tabela, linha, coluna, domínio, chave | base |
| Integridades | entidade, domínio, referencial, definida pelo usuário | **alto** |
| DDL | CREATE/ALTER/DROP, tipos, constraints | **alto** |
| Trigger | BEFORE/AFTER, NEW/OLD, linha/statement | **alto** |
| Índice | B-tree, composto, parcial, quando não usar | **alto** |
| View | simples, agregada, materializada, segurança | **alto** |
| Roles | GRANT/REVOKE, schema, coluna, RLS | **alto** |
| Transação | ACID, isolamento, concorrência | médio |
| Normalização | 1FN, 2FN, 3FN | médio |
| SQL | JOIN, GROUP BY, HAVING, subquery | médio |

---

## 2. Modelo relacional em 10 linhas

- **Tabela** = relação; **linha** = tupla; **coluna** = atributo; **domínio** = conjunto de valores válidos.
- **Chave primária (PK):** identifica cada linha, única e não nula.
- **Chave candidata:** qualquer coluna/conjunto que poderia ser PK.
- **Chave estrangeira (FK):** coluna que referencia a PK de outra tabela (ou da mesma).
- **Chave composta:** PK formada por 2+ colunas (ex.: `responsavel_legal(paciente_id, responsavel_usuario_id)`).
- **Chave substituta (surrogate):** `uuid` gerado, sem significado de negócio.
- **Chave natural:** CPF, CNPJ, código IBGE.
- **NULL** = ausência de valor; não é zero nem string vazia. `NULL = NULL` resulta em `NULL` (use `IS NULL`).
- **Cardinalidade:** 1:1, 1:N, N:N (N:N vira tabela intermediária).
- **Esquema (schema):** agrupamento lógico de tabelas; no PostgreSQL, `public` é o padrão.

---

## 3. As 4 integridades (o coração da prova)

### 3.1 Integridade de entidade

Garante que cada linha seja identificável: **PK única e NOT NULL**.

```sql
CREATE TABLE paciente (
  id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cpf  char(11) NOT NULL UNIQUE
);
```

- PK composta também vale: `PRIMARY KEY (paciente_id, responsavel_usuario_id)`.
- `UNIQUE` não substitui PK: aceita múltiplos NULLs (por padrão).
- No Acolhe: `municipio(codigo_ibge)` usa chave natural em vez de uuid.

**Pergunta de prova:** “Posso ter duas linhas com a mesma PK?” Não. “Posso ter PK nula?” Não.

### 3.2 Integridade de domínio

Garante que o valor pertence ao domínio: **tipo + NOT NULL + CHECK + ENUM**.

```sql
CREATE TYPE status_agendamento AS ENUM ('SOLICITADO','CONFIRMADO','REALIZADO','CANCELADO');

CREATE TABLE agendamento (
  status         status_agendamento NOT NULL DEFAULT 'SOLICITADO',
  preco_centavos integer NOT NULL CHECK (preco_centavos >= 0),
  inicio         timestamptz NOT NULL,
  fim            timestamptz NOT NULL,
  CONSTRAINT ck_ordem CHECK (fim > inicio)
);
```

- **ENUM** é um domínio fechado; mudar depois exige `ALTER TYPE ... ADD VALUE`.
- **CHECK** pode referenciar outras colunas da **mesma linha**, nunca outra tabela.
- **Pegadinha:** `CHECK` que avalia `NULL` **passa**. Exemplo errado:

```sql
CHECK (tipo_conselho <> 'CRP' OR numero ~ '^[0-9]{2}/[0-9]{5,6}$')
```

Se `numero` for NULL, o resultado é NULL e o CHECK aceita. O correto é:

```sql
CHECK (tipo_conselho <> 'CRP' OR (numero IS NOT NULL AND numero ~ '...'))
```

### 3.3 Integridade referencial

Garante que a FK aponta para uma linha existente e define o que acontece ao apagar/alterar.

```sql
CREATE TABLE agendamento (
  paciente_id uuid NOT NULL REFERENCES paciente(id) ON DELETE RESTRICT,
  oferta_id   uuid NOT NULL REFERENCES oferta(id)   ON DELETE RESTRICT
);
```

| Ação | Efeito |
|---|---|
| `RESTRICT` | impede apagar/alterar se houver filho (verifica na hora) |
| `NO ACTION` | idem, mas pode adiar a checagem ao fim da transação se a constraint for `DEFERRABLE` e estiver `DEFERRED` |
| `CASCADE` | apaga/atualiza os filhos |
| `SET NULL` | coloca NULL no filho (coluna precisa aceitar NULL) |
| `SET DEFAULT` | coloca o valor padrão no filho |

- `RESTRICT` x `NO ACTION`: por padrão, ambas checam ao fim do comando. `NO ACTION` só adia para o fim da transação quando a constraint é `DEFERRABLE` e está `DEFERRED`; `RESTRICT` nunca adia.
- **Nunca** use `CASCADE` em dado sensível (prontuário, consentimento): apaga histórico.
- FK composta existe: `FOREIGN KEY (resumo_id, versao, paciente_id) REFERENCES resumo_gerado(id, versao, paciente_id)`.

### 3.4 Integridade definida pelo usuário

Regra de negócio que o modelo declarativo não expressa: **trigger** (ou procedure).

```sql
CREATE OR REPLACE FUNCTION fn_sem_overbooking() RETURNS trigger AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM agendamento a
    WHERE a.profissional_id = NEW.profissional_id
      AND a.status IN ('SOLICITADO','CONFIRMADO')
      AND tstzrange(a.inicio, a.fim, '[)') && tstzrange(NEW.inicio, NEW.fim, '[)')
  ) THEN
    RAISE EXCEPTION 'Horário ocupado';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sem_overbooking
BEFORE INSERT OR UPDATE ON agendamento
FOR EACH ROW EXECUTE FUNCTION fn_sem_overbooking();
```

**Resumo para decorar:**

| Integridade | Mecanismo | Exemplo |
|---|---|---|
| Entidade | PK | `id uuid PRIMARY KEY` |
| Domínio | tipo, NOT NULL, CHECK, ENUM | `CHECK (nota BETWEEN 1 AND 5)` |
| Referencial | FK + ação | `REFERENCES paciente(id) ON DELETE RESTRICT` |
| Usuário | trigger/procedure | `trg_sem_overbooking` |

---

## 4. DDL — criar, alterar, apagar

**DDL** = Data Definition Language: `CREATE`, `ALTER`, `DROP`, `TRUNCATE`, `COMMENT`.

### 4.1 CREATE TABLE

```sql
CREATE TABLE avaliacao (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  marco_id  uuid NOT NULL UNIQUE REFERENCES marco_terapeutico(id),
  nota      smallint NOT NULL CHECK (nota BETWEEN 1 AND 5),
  anonimo   boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now()
);
```

Ordem mental: **nome → colunas → tipos → PK → FKs → CHECKs → defaults**.

### 4.2 ALTER TABLE

```sql
ALTER TABLE agendamento ADD COLUMN vinculo_id uuid REFERENCES vinculo_terapeutico(id);
ALTER TABLE agendamento ADD CONSTRAINT ck_ordem CHECK (fim > inicio);
ALTER TABLE avaliacao ALTER COLUMN nota SET NOT NULL;
ALTER TABLE avaliacao DROP CONSTRAINT ck_avaliacao_nota;
```

### 4.3 DROP / TRUNCATE

```sql
DROP TABLE avaliacao;              -- apaga estrutura + dados
DROP TABLE avaliacao CASCADE;      -- apaga dependentes também (cuidado)
TRUNCATE TABLE audit_log;          -- esvazia, mantém estrutura
```

### 4.4 Tipos que caem em prova

| Tipo | Uso |
|---|---|
| `uuid` | chave substituta |
| `char(n)` | tamanho fixo (CEP, UF) |
| `varchar(n)` / `text` | texto (no PG, `text` é eficiente) |
| `integer` / `bigint` | inteiros |
| `numeric(p,s)` | dinheiro/percentual exato |
| `date` / `time` / `timestamptz` | data, hora, data+hora com fuso |
| `boolean` | verdadeiro/falso |
| `bytea` | binário (conteúdo cifrado) |
| `jsonb` | JSON indexável |
| `ENUM` | domínio fechado |

**Dinheiro:** use `integer` em centavos ou `numeric(12,2)`. **Nunca** `float` para dinheiro.

---

## 5. Trigger

### 5.1 Definição

Trigger é um procedimento executado **automaticamente** em resposta a `INSERT`, `UPDATE`, `DELETE` (ou `TRUNCATE`) numa tabela/view.

### 5.2 Anatomia

```sql
CREATE TRIGGER nome
{BEFORE | AFTER | INSTEAD OF} {INSERT | UPDATE | DELETE}
ON tabela
[FOR EACH {ROW | STATEMENT}]
[WHEN (condição)]
EXECUTE FUNCTION funcao();
```

- **BEFORE ROW:** pode alterar `NEW` (validar, preencher, congelar preço).
- **AFTER ROW:** vê o dado já gravado (auditoria, marcos).
- **STATEMENT:** dispara uma vez por comando, sem `NEW`/`OLD`.
- **INSTEAD OF:** em views, substitui a operação.
- **NEW:** linha nova (INSERT/UPDATE); **OLD:** linha antiga (UPDATE/DELETE).
- `RETURN NEW` em BEFORE; `RETURN NULL` cancela a operação.
- `RAISE EXCEPTION` aborta a transação.

### 5.3 Ordem de execução

1. `BEFORE` statement
2. `BEFORE` row (na ordem alfabética do nome da trigger)
3. operação
4. constraints (`NOT NULL`, `CHECK`, `UNIQUE`, `FK`, `EXCLUDE`)
5. `AFTER` row
6. `AFTER` statement

**Detalhe que derruba gente:** no `BEFORE`, a linha ainda não está na tabela. Uma trigger `BEFORE` que conta linhas não vê a linha atual. Por isso, no Acolhe, o vínculo é criado no `BEFORE` e os marcos no `AFTER`.

### 5.4 Trigger x constraint

| | Constraint | Trigger |
|---|---|---|
| Declarativa | sim | não |
| Velocidade | alta | mais lenta |
| Cross-table | não (CHECK) | sim |
| Complexidade | baixa | qualquer |
| Exemplo | `CHECK (nota BETWEEN 1 AND 5)` | `trg_sem_overbooking` |

**Regra de ouro:** se dá para fazer com constraint, faça com constraint. Trigger é para o que o modelo não expressa.

### 5.5 Armadilhas

- Trigger não é `SELECT`: **não existe trigger de leitura**. Para auditar leitura, use função `SECURITY DEFINER` que grava antes de devolver.
- `SECURITY DEFINER` roda com privilégios do **dono**; fixe `search_path` para evitar sequestro de schema.
- Trigger recursiva: uma trigger que atualiza a própria tabela pode entrar em loop.
- `WHEN` evita disparo desnecessário.
- Trigger não substitui transação: para concorrência, use constraint (`EXCLUDE`) ou `SERIALIZABLE`.

---

## 6. Índice

### 6.1 O que é

Estrutura auxiliar que acelera a **busca** ao custo de **espaço** e **escrita** (todo INSERT/UPDATE/DELETE atualiza o índice).

### 6.2 Tipos no PostgreSQL

| Tipo | Serve para | Exemplo |
|---|---|---|
| **B-tree** (padrão) | `=`, `<`, `>`, `BETWEEN`, `IN`, `LIKE 'x%'`, `ORDER BY` | `CREATE INDEX ON paciente (cpf)` |
| **Hash** | só `=` | raro |
| **GIN** | arrays, `jsonb`, full-text, trigram | `gin (nome gin_trgm_ops)` |
| **GiST** | geometria, ranges, exclusão | `EXCLUDE USING gist (...)` |
| **BRIN** | tabelas enormes e ordenadas | logs por data |
| **SP-GiST** | pontos, redes | geo |

### 6.3 Composto, parcial e covering

```sql
-- composto: importa a ordem das colunas (prefixo mais à esquerda)
CREATE INDEX idx_oferta_busca ON oferta (modalidade, financiamento, preco_centavos);

-- parcial: indexa só o que interessa
CREATE INDEX idx_prof_ativo ON profissional (tipo) WHERE ativo = true;

-- covering: inclui colunas para evitar ir à tabela
CREATE INDEX idx_ag ON agendamento (profissional_id) INCLUDE (inicio, fim);
```

- **Prefixo à esquerda:** índice `(a,b,c)` ajuda em `a`, `(a,b)`, `(a,b,c)`, mas não em `b` sozinho.
- **Parcial** reduz tamanho; só é usada se a query tiver o mesmo predicado.
- **Covering** (`INCLUDE`) permite *index-only scan*.

### 6.4 Quando o índice **não** ajuda

- Tabela pequena (seq scan é mais barato).
- Coluna com baixa seletividade (ex.: `boolean` sozinho).
- `LIKE '%texto%'` (não usa B-tree; use trigram/GIN).
- Função na coluna: `WHERE lower(nome) = 'x'` não usa índice em `nome` (crie índice em `lower(nome)`).
- Query que retorna a maior parte da tabela.

### 6.5 Como provar

```sql
EXPLAIN ANALYZE
SELECT * FROM vw_profissional_publico WHERE tipo = 'PSICOLOGO';
```

Procure `Seq Scan` (sem índice) x `Index Scan` / `Bitmap Index Scan` (com índice).

### 6.6 Custo

- Mais índices = escrita mais lenta e mais disco.
- Índice em FK **não** é criado automaticamente no PostgreSQL; crie se você filtra/join por ele.
- `UNIQUE` e `EXCLUDE` criam índice implicitamente.

---

## 7. View

### 7.1 Definição

View é uma **query nomeada**. Não guarda dados (salvo materializada); é expandida na execução.

```sql
CREATE VIEW vw_avaliacao_agregada AS
SELECT v.profissional_id,
       count(*) FILTER (WHERE a.status = 'APROVADO') AS qtd,
       avg(a.nota) FILTER (WHERE a.status = 'APROVADO')  AS media
FROM avaliacao a
JOIN marco_terapeutico m ON m.id = a.marco_id
JOIN vinculo_terapeutico v ON v.id = m.vinculo_id
GROUP BY v.profissional_id;
```

### 7.2 Para que serve

- **Simplificar** consultas complexas.
- **Esconder colunas sensíveis** (CPF, e-mail, telefone).
- **Padronizar regra** (ex.: só perfis elegíveis).
- **Segurança**: conceder `SELECT` na view sem dar acesso à tabela.

### 7.3 View x materialized view

| | View | Materialized view |
|---|---|---|
| Guarda dados | não | sim |
| Atualização | automática (na query) | `REFRESH MATERIALIZED VIEW` |
| Performance de leitura | depende da query | rápida |
| Dado desatualizado | nunca | até o refresh |

### 7.4 View atualizável

- View simples (uma tabela, sem agregação, sem `DISTINCT`, sem `GROUP BY`) pode aceitar `INSERT/UPDATE/DELETE`.
- Com agregação/join, não é atualizável; use `INSTEAD OF` trigger.
- `WITH CHECK OPTION` impede gravar linha que a view não mostraria.

### 7.5 Segurança em view (PG 15+)

- Por padrão, a view roda com os privilégios do **dono** (security definer).
- `WITH (security_invoker = true)` faz a view rodar com os privilégios de **quem consulta** (respeita RLS).
- No Acolhe, a view pública roda como dona de propósito: mostra o perfil público sem expor as tabelas.

---

## 8. Contas e permissões

### 8.1 Modelo do PostgreSQL

- **Role** = usuário ou grupo. `LOGIN` permite conectar; `NOLOGIN` é grupo.
- **Privilégios:** `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, `TRIGGER`, `CREATE`, `CONNECT`, `EXECUTE`, `USAGE`.
- **Hierarquia:** `GRANT role_a TO role_b` faz `role_b` herdar privilégios de `role_a`.

```sql
CREATE ROLE acolhe_app LOGIN PASSWORD '...' NOBYPASSRLS;
CREATE ROLE acolhe_admin NOLOGIN;
GRANT acolhe_admin TO algum_usuario;
```

### 8.2 GRANT / REVOKE

```sql
GRANT USAGE ON SCHEMA public TO acolhe_app;
GRANT SELECT, INSERT ON paciente TO acolhe_app;
GRANT UPDATE (email, senha_hash) ON usuario TO acolhe_app;  -- por coluna
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
```

- **PUBLIC** = todos. Todo `FUNCTION` nasce com `EXECUTE` para PUBLIC; revogue.
- **Por coluna:** `GRANT UPDATE (col1, col2)` limita o que a role pode alterar.
- **USAGE no schema** é pré-requisito para acessar objetos.
- **OWNER** ignora RLS e pode `DROP`; a aplicação **não** deve ser owner.

### 8.3 RLS (Row-Level Security)

```sql
ALTER TABLE paciente ENABLE ROW LEVEL SECURITY;

CREATE POLICY p_paciente_self ON paciente
  USING (usuario_id = current_setting('app.usuario_id')::uuid);
```

- `USING` filtra o que pode ser **lido/alterado**; `WITH CHECK` valida o que pode ser **gravado**.
- `FORCE ROW LEVEL SECURITY` faz o owner também obedecer.
- `BYPASSRLS` ignora tudo; só para admin de operação.
- A identidade deve ser definida por transação (`SET LOCAL`), não por conexão persistente.
- **Cuidado:** função `SECURITY DEFINER` roda como dono e **ignora RLS**; é usada de propósito para o login e para a leitura auditada.

### 8.4 Separação de funções

| Role | Pode | Não pode |
|---|---|---|
| `acolhe_owner` | DDL, migrations | rodar a app |
| `acolhe_app` | DML mínimo | DDL, `audit_log`, `BYPASSRLS` |
| `acolhe_readonly` | `SELECT` em views | escrever |
| `acolhe_admin` | moderação | ler resumo/relato |

---

## 9. Transações, ACID e concorrência

### 9.1 ACID

- **A**tomicidade: tudo ou nada.
- **C**onsistência: constraints validadas.
- **I**solamento: transações não veem lixo uma da outra.
- **D**urabilidade: commit sobrevive a queda.

```sql
BEGIN;
UPDATE ...;
COMMIT;   -- ou ROLLBACK;
```

### 9.2 Níveis de isolamento

| Nível | Fenômeno evitado |
|---|---|
| `READ COMMITTED` (padrão) | dirty read |
| `REPEATABLE READ` | non-repeatable read |
| `SERIALIZABLE` | phantom read |

- `SERIALIZABLE` pode abortar com erro de serialização; a aplicação deve repetir.
- `SELECT ... FOR UPDATE` trava a linha para evitar corrida.

### 9.3 Concorrência real: EXCLUDE

Duas transações inserindo o mesmo horário ao mesmo tempo **não** são pegas por uma trigger `BEFORE` sozinha (ambas leem antes de gravar). A garantia é a constraint:

```sql
ALTER TABLE agendamento ADD CONSTRAINT ex_sem_overbooking
  EXCLUDE USING gist (
    profissional_id WITH =,
    tstzrange(inicio, fim, '[)') WITH &&
  ) WHERE (status IN ('SOLICITADO','CONFIRMADO'));
```

- `EXCLUDE` = “nenhuma linha pode satisfazer esta combinação”.
- `&&` = sobreposição de ranges.
- Requer `btree_gist` para combinar `=` com `&&`.
- A trigger continua útil para mensagem amigável e demonstração acadêmica.

### 9.4 Deadlock

Duas transações travam recursos em ordens opostas e ficam esperando. O PostgreSQL detecta e aborta uma. Evite: acesse tabelas sempre na mesma ordem, mantenha transações curtas.

---

## 10. Normalização

| Forma | Regra | Exemplo de violação |
|---|---|---|
| **1FN** | valores atômicos, sem lista na célula | `telefones = '11,22'` |
| **2FN** | sem dependência parcial da PK composta | `item_pedido(pedido_id, produto_id, nome_produto)` |
| **3FN** | sem dependência transitiva | `funcionario(id, depto_id, nome_depto)` |
| **BCNF** | todo determinante é chave candidata | casos raros |

**Quando desnormalizar:** leitura muito frequente, relatório, cache. Custo: risco de inconsistência. No Acolhe, `agendamento.preco_centavos` é uma cópia proposital (snapshot), não um erro de normalização.

---

## 11. SQL que cai na prova

### 11.1 Comandos por categoria

| Sigla | Comandos |
|---|---|
| **DDL** | `CREATE`, `ALTER`, `DROP`, `TRUNCATE` |
| **DML** | `INSERT`, `UPDATE`, `DELETE`, `SELECT` (alguns separam DQL) |
| **DCL** | `GRANT`, `REVOKE` |
| **TCL** | `BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT` |

### 11.2 JOIN

```sql
SELECT p.nome_publico, o.modalidade, o.preco_centavos
FROM profissional p
JOIN oferta o ON o.profissional_id = p.id
WHERE o.ativo;
```

| Tipo | Retorna |
|---|---|
| `INNER JOIN` | só quem casa nos dois lados |
| `LEFT JOIN` | todos da esquerda + casados |
| `RIGHT JOIN` | todos da direita + casados |
| `FULL JOIN` | todos dos dois lados |
| `CROSS JOIN` | produto cartesiano |

### 11.3 GROUP BY / HAVING

```sql
SELECT v.profissional_id, avg(a.nota) AS media
FROM avaliacao a
JOIN marco_terapeutico m ON m.id = a.marco_id
JOIN vinculo_terapeutico v ON v.id = m.vinculo_id
WHERE a.status = 'APROVADO'
GROUP BY v.profissional_id
HAVING count(*) >= 3;
```

- `WHERE` filtra **linhas** antes do agrupamento.
- `HAVING` filtra **grupos** depois.
- `count(*)` conta linhas; `count(coluna)` ignora NULL.
- `avg(coluna)` ignora NULL.

### 11.4 Subquery e CTE

```sql
WITH elegiveis AS (
  SELECT id FROM profissional WHERE ativo
)
SELECT * FROM elegiveis;
```

- Subquery escalar: retorna 1 valor.
- `IN` / `EXISTS`: cuidado com NULL em `NOT IN`.
- CTE (`WITH`) melhora legibilidade; pode ser materializada.

### 11.5 Window function

```sql
SELECT nome_publico,
       row_number() OVER (ORDER BY nome_publico) AS posicao
FROM profissional;
```

- `ROW_NUMBER`, `RANK`, `DENSE_RANK`, `SUM() OVER`, `LAG`, `LEAD`.
- Não colapsa linhas como `GROUP BY`.

---

## 12. Pegadinhas de prova

1. **CHECK com NULL passa.** Use `IS NOT NULL` junto.
2. **`UNIQUE` aceita vários NULLs.** No PG 15+, `UNIQUE NULLS NOT DISTINCT` muda isso.
3. **`RESTRICT` x `NO ACTION`:** por padrão checam no fim do comando; `NO ACTION` só adia se `DEFERRABLE DEFERRED`; `RESTRICT` nunca adia.
4. **`CASCADE` apaga histórico.** Nunca em dado sensível.
5. **FK não cria índice automaticamente.**
6. **Índice não acelera `LIKE '%x%'`.**
7. **Índice composto só funciona pelo prefixo à esquerda.**
8. **View não guarda dados.** Materializada guarda, mas precisa refresh.
9. **View com `GROUP BY` não é atualizável.**
10. **Trigger `BEFORE` não vê a linha atual na tabela.**
11. **Não existe trigger de `SELECT`.**
12. **`SECURITY DEFINER` ignora RLS e roda como dono.**
13. **Toda função nasce com `EXECUTE` para `PUBLIC`.**
14. **`COUNT(*)` x `COUNT(coluna)`** com NULL.
15. **`WHERE` x `HAVING`.**
16. **`NULL = NULL` é NULL**, não verdadeiro.
17. **`float` para dinheiro é erro.**
18. **`EXCLUDE` é constraint, não trigger.**
19. **Transação não substitui constraint** para concorrência.
20. **Owner de tabela ignora RLS** (salvo `FORCE`).

---

## 13. Simulado

### 13.1 Objetivas

**1.** Qual integridade é garantida por `PRIMARY KEY`?
a) referencial b) entidade c) domínio d) definida pelo usuário

**2.** `CHECK (preco >= 0)` com `preco` NULL:
a) rejeita b) aceita c) dá erro d) depende do tipo

**3.** Qual ação de FK apaga os filhos?
a) RESTRICT b) NO ACTION c) CASCADE d) SET NULL

**4.** Trigger `BEFORE INSERT FOR EACH ROW` pode:
a) ver a linha já gravada b) alterar `NEW` c) rodar uma vez por comando d) substituir a view

**5.** Um índice B-tree em `(a, b)` ajuda em:
a) `WHERE b = 1` b) `WHERE a = 1` c) `WHERE b > 1` d) nenhum

**6.** View materializada:
a) não guarda dados b) atualiza sozinha c) precisa de `REFRESH` d) não aceita `JOIN`

**7.** `GRANT UPDATE (email) ON usuario` permite:
a) alterar qualquer coluna b) alterar só email c) apagar a tabela d) criar índice

**8.** RLS é configurada com:
a) `CREATE POLICY` b) `CREATE TRIGGER` c) `CREATE VIEW` d) `CREATE INDEX`

**9.** `EXCLUDE USING gist` serve para:
a) criar PK b) impedir sobreposição c) acelerar `LIKE` d) auditar leitura

**10.** `HAVING` filtra:
a) linhas antes do grupo b) grupos depois do `GROUP BY` c) colunas d) índices

**11.** `NULL = NULL` retorna:
a) true b) false c) NULL d) erro

**12.** Qual role deve rodar a aplicação?
a) owner b) `acolhe_app` com grants mínimos c) superuser d) `PUBLIC`

### 13.2 Dissertativas

**1.** Explique as quatro integridades e dê um exemplo de cada no schema do Acolhe.
**2.** Por que uma trigger `BEFORE` sozinha não impede overbooking concorrente? Como resolver?
**3.** Explique a diferença entre view e view materializada, com vantagem e desvantagem.
**4.** Explique `GRANT`, `REVOKE`, `PUBLIC` e RLS. Por que a aplicação não deve ser owner?
**5.** O que é um índice composto e por que a ordem das colunas importa?

### 13.3 Gabarito

**Objetivas:** 1-b, 2-b, 3-c, 4-b, 5-b, 6-c, 7-b, 8-a, 9-b, 10-b, 11-c, 12-b.

**Dissertativas (resumo):**

1. Entidade = PK única/não nula (`paciente.id`); domínio = tipo/CHECK/ENUM (`nota BETWEEN 1 AND 5`); referencial = FK (`agendamento.paciente_id REFERENCES paciente`); usuário = trigger (`trg_sem_overbooking`).
2. Duas transações leem “livre” antes de gravar; a trigger não vê a linha da outra. Resolve com `EXCLUDE USING gist` (constraint) e/ou `SERIALIZABLE`.
3. View = query nomeada, sempre atual, mas recalcula; materializada = dados persistidos, leitura rápida, exige `REFRESH` e pode ficar desatualizada.
4. `GRANT` concede privilégio; `REVOKE` retira; `PUBLIC` é todos; RLS filtra linhas por política. Owner ignora RLS e pode `DROP`, então a app não deve ser owner.
5. Índice em várias colunas; a busca usa o prefixo à esquerda. `(a,b)` serve para `a` e `(a,b)`, não para `b` sozinho.

---

## 14. Cola final

```
PK        única + NOT NULL
FK        REFERENCES + ON DELETE (RESTRICT/CASCADE/SET NULL)
CHECK     mesma linha; NULL passa -> use IS NOT NULL
ENUM      domínio fechado
TRIGGER   BEFORE/AFTER, ROW/STATEMENT, NEW/OLD, RETURN NEW
          não existe trigger de SELECT
ÍNDICE    B-tree padrão; composto = prefixo esquerdo; parcial = WHERE
          não acelera LIKE '%x%'; custa escrita
VIEW      query nomeada; não guarda; materializada guarda + REFRESH
ROLES     GRANT/REVOKE; PUBLIC = todos; coluna = UPDATE (col)
RLS       ENABLE + POLICY USING/WITH CHECK; owner ignora
ACID      Atomicidade, Consistência, Isolamento, Durabilidade
ISOLAMENTO READ COMMITTED (padrão) < REPEATABLE READ < SERIALIZABLE
CONCORRÊNCIA EXCLUDE USING gist + btree_gist > trigger sozinha
NORMALIZAÇÃO 1FN atômico, 2FN sem parcial, 3FN sem transitiva
SQL       DDL CREATE/ALTER/DROP; DML INSERT/UPDATE/DELETE;
          DCL GRANT/REVOKE; TCL BEGIN/COMMIT/ROLLBACK
```
