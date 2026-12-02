import { Controller, Get, Query } from '@nestjs/common';
import { pool } from '../../db';

/**
 * F6 — diretório SUS (RF015). Read-only e público: não reserva vaga, não cria
 * agendamento e não depende de login. CNES so aparece porque atende_sus exige.
 */
@Controller('sus')
export class SusController {
  @Get('estabelecimentos')
  async listar(
    @Query('uf') uf?: string,
    @Query('cidade') cidade?: string,
    @Query('tipo') tipo?: string,
    @Query('somente24h') somente24h?: string
  ) {
    const parametros: unknown[] = [];
    const param = (valor: unknown) => {
      parametros.push(valor);
      return `$${parametros.length}`;
    };
    const condicoes = ['e.atende_sus = true'];
    if (uf) condicoes.push(`m.uf = ${param(uf.toUpperCase())}`);
    if (cidade) condicoes.push(`m.nome ILIKE ${param(`%${cidade}%`)}`);
    if (tipo) condicoes.push(`e.tipo::text ILIKE ${param(`${tipo}%`)}`);
    if (somente24h === 'true') condicoes.push('e.funcionamento_24h = true');

    const { rows } = await pool.query(
      `SELECT e.id, e.razao_social AS "razaoSocial", e.nome_fantasia AS "nomeFantasia",
              e.tipo, e.natureza, e.cnes, e.funcionamento_24h AS "funcionamento24h",
              e.fonte, e.data_atualizacao AS "dataAtualizacao", m.nome AS cidade, m.uf
         FROM estabelecimento e
         JOIN endereco en ON en.id = e.endereco_id
         JOIN municipio m ON m.codigo_ibge = en.municipio_id
        WHERE ${condicoes.join(' AND ')}
        ORDER BY m.nome, e.razao_social
        LIMIT 100`,
      parametros
    );
    return rows;
  }

  /** Atalho para a tela de crise: CAPS é filtro de tipo, não outra fonte de dados. */
  @Get('caps')
  async caps(@Query('uf') uf?: string, @Query('cidade') cidade?: string) {
    return this.listar(uf, cidade, 'CAPS', undefined);
  }
}
