import { Injectable } from '@nestjs/common';
import type { FiltrosBusca, FiltrosClinicas, OpcoesBusca } from '@acolhe/shared';
import { pool } from '../../db';

export type Pagina<T> = {
  total: number;
  pagina: number;
  porPagina: number;
  itens: T[];
};

export type ProfissionalBusca = {
  id: string;
  nomePublico: string;
  tipo: string;
  tipoConselho: string | null;
  numeroRegistro: string | null;
  ufRegistro: string | null;
  rqe: string | null;
  especialidades: string[];
  modalidades: string[];
  cidade: string | null;
  cidadeUf: string | null;
  precoMinCentavos: number | null;
  mediaAvaliacoes: number | null;
  qtdAvaliacoes: number;
};

export type ClinicaBusca = {
  id: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  tipo: string;
  natureza: string;
  cidade: string;
  uf: string;
  atendeSus: boolean;
  funcionamento24h: boolean;
};

type LinhaProfissional = {
  id: string;
  nome_publico: string;
  tipo: string;
  tipo_conselho: string | null;
  numero: string | null;
  uf: string | null;
  rqe: string | null;
  especialidades: string[] | null;
  modalidades: string[] | null;
  cidade: string | null;
  cidade_uf: string | null;
  preco_min_centavos: number | null;
  media: string | null;
  qtd_avaliacoes: number;
  total: string;
};

type LinhaClinica = {
  id: string;
  razao_social: string;
  nome_fantasia: string | null;
  tipo: string;
  natureza: string;
  atende_sus: boolean;
  funcionamento_24h: boolean;
  cidade: string;
  uf: string;
  total: string;
};

/**
 * Busca de profissionais. Le a view publica (vw_profissional_publico), que ja
 * concentra elegibilidade, conselho ativo compativel, especialidades,
 * modalidades, preco minimo e media de avaliacoes (RF005/RF006).
 */
@Injectable()
export class BuscaService {
  async profissionais(filtros: FiltrosBusca): Promise<Pagina<ProfissionalBusca>> {
    const parametros: unknown[] = [];
    const param = (valor: unknown): string => {
      parametros.push(valor);
      return `$${parametros.length}`;
    };

    const condicoes: string[] = [];

    if (filtros.q) condicoes.push(`v.nome_publico ILIKE ${param(`%${filtros.q}%`)}`);
    if (filtros.especialidade) {
      condicoes.push(
        `EXISTS (SELECT 1 FROM unnest(v.especialidades) AS e WHERE e ILIKE ${param(`%${filtros.especialidade}%`)})`
      );
    }
    if (filtros.notaMin !== undefined) {
      condicoes.push(`v.media IS NOT NULL AND v.media >= ${param(filtros.notaMin)}`);
    }

    // Toda condicao de oferta precisa valer para a MESMA oferta ativa.
    const oferta: string[] = [];
    if (filtros.modalidade) oferta.push(`o.modalidade = ${param(filtros.modalidade)}::modalidade`);
    if (filtros.financiamento) {
      oferta.push(`o.financiamento = ${param(filtros.financiamento)}::financiamento`);
    }
    if (filtros.precoMaxCentavos !== undefined) {
      oferta.push(`o.preco_centavos <= ${param(filtros.precoMaxCentavos)}`);
    }
    if (filtros.uf) oferta.push(`o.uf = ${param(filtros.uf)}`);
    if (filtros.cidade) oferta.push(`o.cidade ILIKE ${param(`%${filtros.cidade}%`)}`);
    if (filtros.convenio) {
      oferta.push(`EXISTS (
        SELECT 1
          FROM rede_credenciada rc
          JOIN plano pl ON pl.id = rc.plano_id
          JOIN operadora op ON op.id = pl.operadora_id
         WHERE rc.estabelecimento_id = o.estabelecimento_id
           AND (rc.profissional_id IS NULL OR rc.profissional_id = v.id)
           AND rc.cancelado_em IS NULL
           AND current_date >= rc.vigencia_inicio
           AND (rc.vigencia_fim IS NULL OR current_date < rc.vigencia_fim)
           AND op.nome ILIKE ${param(`%${filtros.convenio}%`)}
      )`);
    }
    if (oferta.length > 0) {
      condicoes.push(
        `EXISTS (SELECT 1 FROM vw_oferta_publica o WHERE o.profissional_id = v.id AND ${oferta.join(' AND ')})`
      );
    }

    const ordem =
      filtros.ordenar === 'preco'
        ? 'v.preco_min_centavos ASC NULLS LAST, v.nome_publico ASC, v.id ASC'
        : 'v.nome_publico ASC, v.id ASC';

    const limite = param(filtros.porPagina);
    const deslocamento = param((filtros.pagina - 1) * filtros.porPagina);

    const { rows } = await pool.query<LinhaProfissional>(
      `SELECT v.id, v.nome_publico, v.tipo, v.tipo_conselho, v.numero, v.uf, v.rqe,
              v.especialidades::text[] AS especialidades,
              v.modalidades::text[] AS modalidades, v.cidade, v.cidade_uf,
              v.preco_min_centavos, v.media, v.qtd_avaliacoes,
              count(*) OVER () AS total
         FROM vw_profissional_publico v
        ${condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : ''}
        ORDER BY ${ordem}
        LIMIT ${limite} OFFSET ${deslocamento}`,
      parametros
    );

    return {
      total: rows[0] ? Number(rows[0].total) : 0,
      pagina: filtros.pagina,
      porPagina: filtros.porPagina,
      itens: rows.map((linha) => ({
        id: linha.id,
        nomePublico: linha.nome_publico,
        tipo: linha.tipo,
        tipoConselho: linha.tipo_conselho,
        numeroRegistro: linha.numero,
        ufRegistro: linha.uf,
        rqe: linha.rqe,
        especialidades: linha.especialidades ?? [],
        modalidades: linha.modalidades ?? [],
        cidade: linha.cidade,
        cidadeUf: linha.cidade_uf,
        precoMinCentavos: linha.preco_min_centavos,
        mediaAvaliacoes: linha.media === null ? null : Number(linha.media),
        qtdAvaliacoes: Number(linha.qtd_avaliacoes)
      }))
    };
  }

  async clinicas(filtros: FiltrosClinicas): Promise<Pagina<ClinicaBusca>> {
    const parametros: unknown[] = [];
    const param = (valor: unknown): string => {
      parametros.push(valor);
      return `$${parametros.length}`;
    };
    const condicoes: string[] = [];

    if (filtros.q) condicoes.push(`e.razao_social ILIKE ${param(`%${filtros.q}%`)}`);
    if (filtros.uf) condicoes.push(`m.uf = ${param(filtros.uf)}`);
    if (filtros.cidade) condicoes.push(`m.nome ILIKE ${param(`%${filtros.cidade}%`)}`);
    if (filtros.tipo) condicoes.push(`e.tipo = ${param(filtros.tipo)}::tipo_estabelecimento`);
    if (filtros.atendeSus !== undefined) condicoes.push(`e.atende_sus = ${param(filtros.atendeSus)}`);

    const limite = param(filtros.porPagina);
    const deslocamento = param((filtros.pagina - 1) * filtros.porPagina);

    const { rows } = await pool.query<LinhaClinica>(
      `SELECT e.id, e.razao_social, e.nome_fantasia, e.tipo, e.natureza,
              e.atende_sus, e.funcionamento_24h, m.nome AS cidade, m.uf,
              count(*) OVER () AS total
         FROM estabelecimento e
         JOIN endereco en ON en.id = e.endereco_id
         JOIN municipio m ON m.codigo_ibge = en.municipio_id
        ${condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : ''}
        ORDER BY e.razao_social ASC, e.id ASC
        LIMIT ${limite} OFFSET ${deslocamento}`,
      parametros
    );

    return {
      total: rows[0] ? Number(rows[0].total) : 0,
      pagina: filtros.pagina,
      porPagina: filtros.porPagina,
      itens: rows.map((linha) => ({
        id: linha.id,
        razaoSocial: linha.razao_social,
        nomeFantasia: linha.nome_fantasia,
        tipo: linha.tipo,
        natureza: linha.natureza,
        cidade: linha.cidade,
        uf: linha.uf,
        atendeSus: linha.atende_sus,
        funcionamento24h: linha.funcionamento_24h
      }))
    };
  }

  /**
   * Opcoes dos filtros de busca: o que existe de fato no acervo publico.
   * Só SELECT sobre views ja existentes — o DDL nao muda.
   */
  async opcoes(): Promise<OpcoesBusca> {
    const { rows } = await pool.query<{
      especialidades: string[];
      modalidades: string[];
      cidades: { nome: string; uf: string }[];
    }>(`
      WITH esp AS (
        SELECT DISTINCT unnest(especialidades)::text AS nome
          FROM vw_profissional_publico
         WHERE cardinality(especialidades) > 0
      ),
      mod AS (
        SELECT DISTINCT modalidade::text AS nome FROM vw_oferta_publica
      ),
      cid AS (
        SELECT DISTINCT cidade AS nome, uf
          FROM vw_oferta_publica
         WHERE cidade IS NOT NULL
      )
      SELECT
        COALESCE((SELECT array_agg(nome ORDER BY nome) FROM esp), ARRAY[]::text[]) AS especialidades,
        COALESCE((SELECT array_agg(nome ORDER BY nome) FROM mod), ARRAY[]::text[]) AS modalidades,
        COALESCE(
          (SELECT json_agg(json_build_object('nome', c.nome, 'uf', c.uf) ORDER BY c.nome, c.uf) FROM cid c),
          '[]'::json
        ) AS cidades
    `);

    const linha = rows[0];
    return {
      especialidades: linha?.especialidades ?? [],
      modalidades: linha?.modalidades ?? [],
      cidades: linha?.cidades ?? []
    };
  }

}
