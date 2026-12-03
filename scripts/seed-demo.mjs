/**
 * Seed de demonstração (spec 0007). Uso:
 *   docker compose up -d --wait && pnpm seed:demo
 * Idempotente: se a psicóloga demo já existir, sai sem alterar nada.
 * Senha de TODAS as contas demo: Demo12345 (somente ambiente local).
 */
import { createRequire } from 'node:module';

const require = createRequire(new URL('../apps/api/package.json', import.meta.url));
const { Pool } = require('pg');
const { hashSync } = require('@node-rs/argon2');

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL_SEED ?? 'postgres://postgres:acolhe_local@localhost:5432/acolhe'
});
const SENHA = hashSync('Demo12345', { timeCost: 2, memoryCost: 19456 });
const IBGE = '2704302'; // Maceió/AL

const q = async (texto, params = []) => (await pool.query(texto, params)).rows;
const usuario = async (email, papel) =>
  (await q('select fn_criar_usuario($1, $2, $3) as id', [email, SENHA, papel]))[0].id;

async function replica(trabalho) {
  await pool.query('BEGIN');
  try {
    await pool.query(`SET LOCAL session_replication_role = replica`);
    const resultado = await trabalho();
    await pool.query('COMMIT');
    return resultado;
  } catch (erro) {
    await pool.query('ROLLBACK');
    throw erro;
  }
}

const CONSENT = {
  finalidade: 'CADASTRO',
  base: 'CONSENTIMENTO',
  versao: 'termo-v1'
};

async function consentimento(usuarioId, finalidade = CONSENT.finalidade) {
  const r = await q(
    `INSERT INTO consentimento_lgpd (titular_usuario_id, aceitante_usuario_id, finalidade, base_legal, versao_termo)
     VALUES ($1, $1, $2::finalidade_consentimento, $3::base_legal, $4) RETURNING id`,
    [usuarioId, finalidade, CONSENT.base, CONSENT.versao]
  );
  return r[0].id;
}

async function profissional({ email, tipo, nome, conselho, numero, uf, rqe = null, rqeEspecialidade = null, status = 'ATIVO' }) {
  const usuarioId = await usuario(email, 'PROFISSIONAL');
  const { id } = (
    await q(
      `INSERT INTO profissional (usuario_id, tipo, nome_publico, ativo, aprovado_em)
       VALUES ($1, $2::tipo_profissional, $3, true, now()) RETURNING id`,
      [usuarioId, tipo, nome]
    )
  )[0];
  await q(
    `INSERT INTO registro_profissional
       (profissional_id, tipo_conselho, numero, uf, rqe, rqe_especialidade, status, verificado_em, evidencia_url)
     VALUES ($1, $2::tipo_conselho, $3, $4, $5, $6, $7::status_registro,
             CASE WHEN $7 = 'ATIVO' THEN now() END, 'https://exemplo.test/evidencia')`,
    [id, conselho, numero, uf, rqe, rqeEspecialidade, status]
  );
  await consentimento(usuarioId);
  return { id, usuarioId };
}

async function main() {
  const existe = await q(`SELECT 1 FROM usuario WHERE email = 'demo.psicologa@acolhe.test'`);
  if (existe.length > 0) {
    console.log('Seed de demonstração já aplicada. Nada a fazer.');
    return;
  }

  await q(
    `INSERT INTO municipio (codigo_ibge, nome, uf) VALUES ($1, 'Maceió', 'AL')
     ON CONFLICT (codigo_ibge) DO NOTHING`,
    [IBGE]
  );
  const endereco = async (logradouro) =>
    (
      await q(
        `INSERT INTO endereco (cep, logradouro, numero, bairro, municipio_id)
         VALUES ('57000000', $1, '100', 'Centro', $2) RETURNING id`,
        [logradouro, IBGE]
      )
    )[0].id;

  const clinicaId = (
    await q(
      `INSERT INTO estabelecimento (tipo, natureza, razao_social, nome_fantasia, endereco_id, atende_sus)
       VALUES ('CLINICA_PRIVADA', 'PRIVADA', 'Clínica Demo Ltda', 'Clínica Demo', $1, false) RETURNING id`,
      [await endereco('Rua da Demonstração')]
    )
  )[0].id;
  const capsId = (
    await q(
      `INSERT INTO estabelecimento
         (tipo, natureza, cnes, razao_social, endereco_id, atende_sus, funcionamento_24h, fonte)
       VALUES ('CAPS_II', 'PUBLICA', '7654321', 'CAPS Demo Maceió', $1, true, true, 'CNES') RETURNING id`,
      [await endereco('Avenida do SUS')]
    )
  )[0].id;

  const psicologiaId = (await q(`INSERT INTO especialidade (nome, area) VALUES ('Psicologia Clínica', 'SAUDE') RETURNING id`))[0].id;
  const psiquiatriaId = (await q(`INSERT INTO especialidade (nome, area) VALUES ('Psiquiatria', 'SAUDE') RETURNING id`))[0].id;

  const psicologa = await profissional({
    email: 'demo.psicologa@acolhe.test', tipo: 'PSICOLOGO', nome: 'Dra. Helena Duarte',
    conselho: 'CRP', numero: '06/12345', uf: 'AL'
  });
  const psiquiatra = await profissional({
    email: 'demo.psiquiatra@acolhe.test', tipo: 'PSIQUIATRA', nome: 'Dr. Rafael Nunes',
    conselho: 'CRM', numero: '123456', uf: 'AL', rqe: '4321', rqeEspecialidade: 'PSIQUIATRIA'
  });
  const terapeuta = await profissional({
    email: 'demo.terapeuta@acolhe.test', tipo: 'TERAPEUTA_OCUPACIONAL', nome: 'Marina Lopes',
    conselho: 'CREFITO', numero: '9988', uf: 'AL'
  });

  await profissional({
    email: 'demo.pendente@acolhe.test', tipo: 'PSICOLOGO', nome: 'Dr. Pendente de Verificação',
    conselho: 'CRP', numero: '06/99999', uf: 'AL', status: 'NAO_VERIFICADO'
  });

  await q(`INSERT INTO profissional_especialidade (profissional_id, especialidade_id) VALUES ($1, $2), ($3, $4)`, [
    psicologa.id, psicologiaId, psiquiatra.id, psiquiatriaId
  ]);
  await q(`INSERT INTO profissional_estabelecimento (profissional_id, estabelecimento_id) VALUES ($1, $2), ($3, $2)`, [
    psicologa.id, clinicaId, psiquiatra.id
  ]);

  const oferta = async (profissionalId, modalidade, preco, estabelecimento = clinicaId) =>
    (
      await q(
        `INSERT INTO oferta (profissional_id, estabelecimento_id, modalidade, financiamento, preco_centavos)
         VALUES ($1, $2, $3::modalidade, 'PARTICULAR', $4) RETURNING id`,
        [profissionalId, estabelecimento, modalidade, preco]
      )
    )[0].id;

  const ofertaPresencial = await oferta(psicologa.id, 'PRESENCIAL', 20000);
  await oferta(psicologa.id, 'ONLINE', 15000, null);
  await oferta(psiquiatra.id, 'PRESENCIAL', 30000);
  await oferta(terapeuta.id, 'PRESENCIAL', 12000);

  const operadoraId = (await q(`INSERT INTO operadora (ans_registro, nome) VALUES ('ANS-DEMO', 'DemoSaúde') RETURNING id`))[0].id;
  const planoId = (
    await q(
      `INSERT INTO plano (operadora_id, codigo, segmentacao, abrangencia)
       VALUES ($1, 'DEMO-01', 'AMBULATORIAL', 'NACIONAL') RETURNING id`,
      [operadoraId]
    )
  )[0].id;
  await q(
    `INSERT INTO rede_credenciada (plano_id, estabelecimento_id, vigencia_inicio)
     VALUES ($1, $2, current_date - 30)`,
    [planoId, clinicaId]
  );

  // Agenda da psicóloga: manhã presencial e tarde ONLINE, mantendo 195 slots
  // depois do bloqueio. Cada grade casa com o estabelecimento da sua oferta.
  for (const dia of [1, 2, 3, 4, 5]) {
    for (const [inicio, fim, estabelecimentoId] of [['08:00', '12:00', clinicaId], ['14:00', '18:00', null]]) {
      await q(
        `INSERT INTO horario_disponibilidade (profissional_id, estabelecimento_id, dia_semana, hora_inicio, hora_fim, duracao_min)
         VALUES ($1, $2, $3, $4::time, $5::time, 50)`,
        [psicologa.id, estabelecimentoId, dia, inicio, fim]
      );
    }
  }
  await q(
    `INSERT INTO horario_disponibilidade (profissional_id, estabelecimento_id, dia_semana, hora_inicio, hora_fim, duracao_min)
     VALUES ($1, $2, 2, '09:00'::time, '12:00'::time, 60), ($1, $2, 4, '09:00'::time, '12:00'::time, 60)`,
    [psiquiatra.id, clinicaId]
  );
  await q(
    `INSERT INTO horario_excecao (profissional_id, inicio, fim, motivo)
     VALUES ($1, now() + interval '10 days', now() + interval '11 days', 'Congresso')`,
    [psicologa.id]
  );

  const pacienteUsuario = await usuario('demo.paciente@acolhe.test', 'PACIENTE');
  const pacienteId = (
    await q(
      `INSERT INTO paciente (usuario_id, cpf, nome, data_nascimento)
       VALUES ($1, '11144477735', 'Paulo Demonstração', '1992-04-12') RETURNING id`,
      [pacienteUsuario]
    )
  )[0].id;
  await consentimento(pacienteUsuario);

  const menorUsuario = await usuario('demo.menor@acolhe.test', 'PACIENTE');
  const consentimentoMenor = await consentimento(menorUsuario);
  // fn_valida_menor_paciente exige o responsável já no INSERT do paciente:
  // os dois entram na mesma transação de fixture, com triggers desligados.
  await replica(async () => {
    await q(
      `INSERT INTO paciente (usuario_id, cpf, nome, data_nascimento)
       VALUES ($1, '52998224725', 'Júlia Menor', '2012-08-20')`,
      [menorUsuario]
    );
    await q(
      `INSERT INTO responsavel_legal (paciente_id, responsavel_usuario_id, parentesco, consentimento_id)
       SELECT id, $2, 'MAE', $3 FROM paciente WHERE usuario_id = $1`,
      [menorUsuario, pacienteUsuario, consentimentoMenor]
    );
  });

  const adminUsuario = await usuario('demo.admin@acolhe.test', 'PACIENTE');
  await q(`SELECT fn_admin_altera_papel($1, 'ADMIN')`, [adminUsuario]);

  // Três sessões realizadas: as triggers derivam vínculo e marcos (3ª sessão).
  for (const dias of [21, 14, 7]) {
    const { id } = (
      await q(
        `INSERT INTO agendamento (paciente_id, oferta_id, inicio, fim, status)
         VALUES ($1, $2, now() - ($3 || ' days')::interval,
                 now() - ($3 || ' days')::interval + interval '50 minutes', 'CONFIRMADO') RETURNING id`,
        [pacienteId, ofertaPresencial, String(dias)]
      )
    )[0];
    await q(`UPDATE agendamento SET status = 'REALIZADO' WHERE id = $1`, [id]);
  }

  // Avaliações: 3 aprovadas (média pública exige >=3) + 1 pendente para o admin.
  await replica(async () => {
    const vinculoId = (
      await q(`SELECT id FROM vinculo_terapeutico WHERE paciente_id = $1 AND profissional_id = $2`, [
        pacienteId,
        psicologa.id
      ])
    )[0].id;
    const marcoTerceira = (
      await q(`SELECT id FROM marco_terapeutico WHERE vinculo_id = $1 AND tipo = 'TERCEIRA_SESSAO'`, [vinculoId])
    )[0].id;
    await q(`INSERT INTO avaliacao (marco_id, paciente_id, nota, status) VALUES ($1, $2, 5, 'PENDENTE')`, [
      marcoTerceira,
      pacienteId
    ]);

    const extras = [
      ['demo.paciente2@acolhe.test', '11144477736', 5],
      ['demo.paciente3@acolhe.test', '52998224726', 4]
    ];
    for (const [email, cpf, nota] of extras) {
      const u = await usuario(email, 'PACIENTE');
      const p = (
        await q(`INSERT INTO paciente (usuario_id, cpf, nome, data_nascimento) VALUES ($1, $2, 'Paciente Extra', '1990-01-01') RETURNING id`, [u, cpf])
      )[0].id;
      const v = (
        await q(`INSERT INTO vinculo_terapeutico (paciente_id, profissional_id, status) VALUES ($1, $2, 'ENCERRADO') RETURNING id`, [p, psicologa.id])
      )[0].id;
      const m = (
        await q(`INSERT INTO marco_terapeutico (vinculo_id, tipo, origem) VALUES ($1, 'ALTA', 'SISTEMA') RETURNING id`, [v])
      )[0].id;
      await q(`INSERT INTO avaliacao (marco_id, paciente_id, nota, status) VALUES ($1, $2, $3, 'APROVADO')`, [m, p, nota]);
    }
    const marcoAlta = (
      await q(`INSERT INTO marco_terapeutico (vinculo_id, tipo, origem) VALUES ($1, 'ALTA', 'SISTEMA') RETURNING id`, [vinculoId])
    )[0].id;
    await q(`INSERT INTO avaliacao (marco_id, paciente_id, nota, status) VALUES ($1, $2, 5, 'APROVADO')`, [
      marcoAlta,
      pacienteId
    ]);
  });

  console.log(`Seed de demonstração aplicada.
  Psicóloga (verificada): demo.psicologa@acolhe.test
  Psiquiatra (verificado): demo.psiquiatra@acolhe.test
  Pendente de verificação: demo.pendente@acolhe.test
  Paciente: demo.paciente@acolhe.test
  Admin: demo.admin@acolhe.test
  Senha de todas: Demo12345
  Clínica: ${clinicaId} · CAPS: ${capsId}`);
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
