import { Body, Controller, Get, Post } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { db } from '../../db';
import { traduzirErroBanco } from '../../common/erros';

/** Conteudo estatico: a tela de crise nao pode depender de banco nem de login. */
const ORIENTACOES = {
  atualizadoEm: '2026-12-02',
  canais: [
    { nome: 'CVV — apoio emocional 24h', numero: '188', gratuito: true, url: 'https://www.cvv.org.br' },
    { nome: 'SAMU — emergencia medica', numero: '192', gratuito: true },
    { nome: 'CAPS — atencao psicossocial do SUS', detalhe: 'Unidade de referencia do seu municipio; muitas funcionam 24h.' }
  ],
  aviso:
    'O Acolhe nao e servico de emergencia e nao garante resposta imediata. Em risco, ligue para os canais acima.'
};

@Controller('crise')
export class CriseController {
  @Get('orientacoes')
  orientacoes() {
    return ORIENTACOES;
  }

  /**
   * Registro de encaminhamento (RF016). Sem login obrigatorio: paciente_id fica
   * nulo quando nao ha sessao, e nada aqui vira promessa de atendimento.
   */
  @Post('evento')
  async registrar(@Body() corpo: unknown) {
    const encaminhamento =
      typeof corpo === 'object' && corpo !== null && 'encaminhamento' in corpo
        ? String((corpo as { encaminhamento: unknown }).encaminhamento).slice(0, 200)
        : '';
    if (!encaminhamento) return { erro: 'encaminhamento obrigatorio' };

    const r = await db.execute<{ id: string; criado_em: string }>(sql`
      insert into evento_crise (paciente_id, encaminhamento)
      values (fn_current_paciente(), ${encaminhamento})
      returning id, criado_em
    `).catch(traduzirErroBanco);
    return r.rows[0];
  }
}
