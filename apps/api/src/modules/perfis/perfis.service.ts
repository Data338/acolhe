import { Injectable, NotFoundException } from '@nestjs/common';
import { pool } from '../../db';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type OfertaPublica = {
  id: string;
  estabelecimentoId: string | null;
  modalidade: string;
  financiamento: string;
  precoCentavos: number;
  cidade: string | null;
  uf: string | null;
};

export type PerfilProfissional = {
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
  ofertas: OfertaPublica[];
};

export type PerfilClinica = {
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

/**
 * Perfil publico (RF006). Le somente as views publicas: a view ja exclui CPF,
 * e-mail, telefone, endereco residencial e avaliacoes individualizadas.
 */
@Injectable()
export class PerfisService {
  async profissional(id: string): Promise<PerfilProfissional> {
    if (!UUID.test(id)) throw new NotFoundException('Perfil nao encontrado');

    const { rows } = await pool.query<{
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
    }>(
      `SELECT v.id, v.nome_publico, v.tipo, v.tipo_conselho, v.numero, v.uf, v.rqe,
              v.especialidades::text[] AS especialidades,
              v.modalidades::text[] AS modalidades, v.cidade, v.cidade_uf,
              v.preco_min_centavos, v.media, v.qtd_avaliacoes
         FROM vw_profissional_publico v
        WHERE v.id = $1`,
      [id]
    );
    const linha = rows[0];
    if (!linha) throw new NotFoundException('Perfil nao encontrado');

    const { rows: ofertas } = await pool.query<{
      id: string;
      estabelecimento_id: string | null;
      modalidade: string;
      financiamento: string;
      preco_centavos: number;
      cidade: string | null;
      uf: string | null;
    }>(
      `SELECT o.id, o.estabelecimento_id, o.modalidade, o.financiamento, o.preco_centavos, o.cidade, o.uf
         FROM vw_oferta_publica o
        WHERE o.profissional_id = $1
        ORDER BY o.preco_centavos ASC, o.id ASC`,
      [id]
    );

    return {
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
      qtdAvaliacoes: Number(linha.qtd_avaliacoes),
      ofertas: ofertas.map((oferta) => ({
        id: oferta.id,
        estabelecimentoId: oferta.estabelecimento_id,
        modalidade: oferta.modalidade,
        financiamento: oferta.financiamento,
        precoCentavos: oferta.preco_centavos,
        cidade: oferta.cidade,
        uf: oferta.uf
      }))
    };
  }

  async clinica(id: string): Promise<PerfilClinica> {
    if (!UUID.test(id)) throw new NotFoundException('Perfil nao encontrado');

    const { rows } = await pool.query<{
      id: string;
      razao_social: string;
      nome_fantasia: string | null;
      tipo: string;
      natureza: string;
      atende_sus: boolean;
      funcionamento_24h: boolean;
      cidade: string;
      uf: string;
    }>(
      `SELECT e.id, e.razao_social, e.nome_fantasia, e.tipo, e.natureza,
              e.atende_sus, e.funcionamento_24h, m.nome AS cidade, m.uf
         FROM estabelecimento e
         JOIN endereco en ON en.id = e.endereco_id
         JOIN municipio m ON m.codigo_ibge = en.municipio_id
        WHERE e.id = $1`,
      [id]
    );
    const linha = rows[0];
    if (!linha) throw new NotFoundException('Perfil nao encontrado');

    return {
      id: linha.id,
      razaoSocial: linha.razao_social,
      nomeFantasia: linha.nome_fantasia,
      tipo: linha.tipo,
      natureza: linha.natureza,
      cidade: linha.cidade,
      uf: linha.uf,
      atendeSus: linha.atende_sus,
      funcionamento24h: linha.funcionamento_24h
    };
  }
}
