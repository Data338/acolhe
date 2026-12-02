import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';

/**
 * Fixture de F2. Usa conexao de superusuario (fora do caminho da aplicacao)
 * apenas para plantar dados: as leituras testadas continuam passando por
 * acolhe_app e pelas views do DDL. `session_replication_role = replica` desliga
 * triggers de negocio apenas na semeadura (vinculo/marco/avaliacao).
 */
const SEED_URL =
  process.env.DATABASE_URL_SEED ??
  'postgres://postgres:acolhe_local@localhost:5432/acolhe';

export const poolSeed = new Pool({ connectionString: SEED_URL, max: 4 });

export type Cenario = {
  profissionalId: string;
  profissionalNaoElegivelId: string;
  estabelecimentoId: string;
  especialidade: string;
  cidade: string;
  uf: string;
  precoCentavos: number;
  operadora: string;
  cpfPaciente: string;
  emailProfissional: string;
};

const IBGE_SAO_PAULO = '3550308';

function cpf(): string {
  let saida = '';
  for (let i = 0; i < 11; i += 1) saida += String(Math.floor(Math.random() * 10));
  return saida;
}

async function novoUsuario(email: string, papel: 'PACIENTE' | 'PROFISSIONAL'): Promise<string> {
  const { rows } = await poolSeed.query<{ id: string }>(
    'SELECT fn_criar_usuario($1, $2, $3) AS id',
    [email, '$argon2id$v=19$m=19456,t=2,p=1$fixture$fixture', papel]
  );
  const id = rows[0]?.id;
  if (!id) throw new Error('fn_criar_usuario nao retornou id');
  return id;
}

export async function semearFase2(): Promise<Cenario> {
  const marca = randomUUID().slice(0, 8);
  const emailProfissional = `fixture-prof-${marca}@acolhe.test`;
  const especialidade = `Especialidade Teste ${marca}`;
  const operadora = `Operadora Teste ${marca}`;
  const razaoSocial = `Clinica Teste ${marca}`;

  await poolSeed.query(
    `INSERT INTO municipio (codigo_ibge, nome, uf) VALUES ($1, 'Sao Paulo', 'SP')
     ON CONFLICT (codigo_ibge) DO NOTHING`,
    [IBGE_SAO_PAULO]
  );

  const { rows: endereco } = await poolSeed.query<{ id: string }>(
    `INSERT INTO endereco (cep, logradouro, numero, bairro, municipio_id)
     VALUES ('01001000', 'Rua Teste', '100', 'Centro', $1) RETURNING id`,
    [IBGE_SAO_PAULO]
  );
  const enderecoId = endereco[0].id;

  const { rows: estab } = await poolSeed.query<{ id: string }>(
    `INSERT INTO estabelecimento (tipo, natureza, razao_social, endereco_id, atende_sus)
     VALUES ('CLINICA_PRIVADA', 'PRIVADA', $1, $2, false) RETURNING id`,
    [razaoSocial, enderecoId]
  );
  const estabelecimentoId = estab[0].id;

  const { rows: esp } = await poolSeed.query<{ id: string }>(
    `INSERT INTO especialidade (nome, area) VALUES ($1, 'SAUDE') RETURNING id`,
    [especialidade]
  );
  const especialidadeId = esp[0].id;

  const usuarioProf = await novoUsuario(emailProfissional, 'PROFISSIONAL');
  const { rows: prof } = await poolSeed.query<{ id: string }>(
    `INSERT INTO profissional (usuario_id, tipo, nome_publico, ativo, aprovado_em)
     VALUES ($1, 'PSICOLOGO', $2, true, now()) RETURNING id`,
    [usuarioProf, `Dra. Teste ${marca}`]
  );
  const profissionalId = prof[0].id;

  const numeroCrp = `${String(Math.floor(Math.random() * 90) + 10)}/${String(
    Math.floor(Math.random() * 900000) + 100000
  )}`;
  await poolSeed.query(
    `INSERT INTO registro_profissional
       (profissional_id, tipo_conselho, numero, uf, status, verificado_em, evidencia_url)
     VALUES ($1, 'CRP', $2, 'SP', 'ATIVO', now(), 'https://exemplo.test/evidencia')`,
    [profissionalId, numeroCrp]
  );

  const precoCentavos = 20000;
  await poolSeed.query(
    `INSERT INTO oferta (profissional_id, estabelecimento_id, modalidade, financiamento, preco_centavos)
     VALUES ($1, $2, 'ONLINE', 'PARTICULAR', $3)`,
    [profissionalId, estabelecimentoId, precoCentavos]
  );
  await poolSeed.query(
    `INSERT INTO profissional_especialidade (profissional_id, especialidade_id) VALUES ($1, $2)`,
    [profissionalId, especialidadeId]
  );
  await poolSeed.query(
    `INSERT INTO profissional_estabelecimento (profissional_id, estabelecimento_id) VALUES ($1, $2)`,
    [profissionalId, estabelecimentoId]
  );

  const { rows: op } = await poolSeed.query<{ id: string }>(
    `INSERT INTO operadora (ans_registro, nome) VALUES ($1, $2) RETURNING id`,
    [`ANS-${marca}`, operadora]
  );
  const { rows: plano } = await poolSeed.query<{ id: string }>(
    `INSERT INTO plano (operadora_id, codigo, segmentacao, abrangencia)
     VALUES ($1, $2, 'AMBULATORIAL', 'NACIONAL') RETURNING id`,
    [op[0].id, `PLANO-${marca}`]
  );
  await poolSeed.query(
    `INSERT INTO rede_credenciada (plano_id, estabelecimento_id, vigencia_inicio)
     VALUES ($1, $2, current_date - 1)`,
    [plano[0].id, estabelecimentoId]
  );

  // Profissional nao elegivel: registro sem verificacao nao entra na view.
  const emailNaoElegivel = `fixture-nao-elegivel-${marca}@acolhe.test`;
  const usuarioNaoElegivel = await novoUsuario(emailNaoElegivel, 'PROFISSIONAL');
  const { rows: profRuim } = await poolSeed.query<{ id: string }>(
    `INSERT INTO profissional (usuario_id, tipo, nome_publico, ativo)
     VALUES ($1, 'PSICOLOGO', $2, true) RETURNING id`,
    [usuarioNaoElegivel, `Dr. Nao Elegivel ${marca}`]
  );
  await poolSeed.query(
    `INSERT INTO registro_profissional (profissional_id, tipo_conselho, numero, uf, status)
     VALUES ($1, 'CRP', $2, 'SP', 'NAO_VERIFICADO')`,
    [profRuim[0].id, `99/${String(Math.floor(Math.random() * 90000) + 10000)}`]
  );

  // Avaliacoes aprovadas (media 4.67) com triggers de negocio desligados.
  const cpfPaciente = cpf();
  const usuarioPac = await novoUsuario(`fixture-pac-${marca}@acolhe.test`, 'PACIENTE');
  const { rows: pac } = await poolSeed.query<{ id: string }>(
    `INSERT INTO paciente (usuario_id, cpf, nome, data_nascimento)
     VALUES ($1, $2, 'Paciente Fixture', '1990-05-10') RETURNING id`,
    [usuarioPac, cpfPaciente]
  );
  const pacienteId = pac[0].id;

  await poolSeed.query('BEGIN');
  try {
    await poolSeed.query(`SET LOCAL session_replication_role = replica`);
    const { rows: vinculo } = await poolSeed.query<{ id: string }>(
      `INSERT INTO vinculo_terapeutico (paciente_id, profissional_id) VALUES ($1, $2) RETURNING id`,
      [pacienteId, profissionalId]
    );
    const notas: Array<[string, number]> = [
      ['INICIO', 5],
      ['ALTA', 4],
      ['ENCERRAMENTO', 5]
    ];
    for (const [tipo, nota] of notas) {
      const { rows: marco } = await poolSeed.query<{ id: string }>(
        `INSERT INTO marco_terapeutico (vinculo_id, tipo) VALUES ($1, $2) RETURNING id`,
        [vinculo[0].id, tipo]
      );
      await poolSeed.query(
        `INSERT INTO avaliacao (marco_id, paciente_id, nota, status) VALUES ($1, $2, $3, 'APROVADO')`,
        [marco[0].id, pacienteId, nota]
      );
    }
    await poolSeed.query('COMMIT');
  } catch (erro) {
    await poolSeed.query('ROLLBACK');
    throw erro;
  }

  return {
    profissionalId,
    profissionalNaoElegivelId: profRuim[0].id,
    estabelecimentoId,
    especialidade,
    cidade: 'Sao Paulo',
    uf: 'SP',
    precoCentavos,
    operadora,
    cpfPaciente,
    emailProfissional
  };
}

export type CenarioFase3 = {
  profissionalId: string;
  usuarioProfissionalId: string;
  ofertaId: string;
  pacienteId: string;
  usuarioPacienteId: string;
  usuarioNaoElegivelId: string;
};

/**
 * Fixture de F3. Oferta PRESENCIAL/PARTICULAR para exercitar EXCLUDE e as
 * triggers sem depender do consentimento de teleatendimento (ck_agendamento_online).
 * Retorna os `usuario_id` para os testes assinarem access tokens com o mesmo
 * segredo do env (o login em si ja foi coberto em auth.e2e.spec.ts).
 */
export async function semearFase3(): Promise<CenarioFase3> {
  const marca = randomUUID().slice(0, 8);
  const numeroCrp = `${String(Math.floor(Math.random() * 90) + 10)}/${String(
    Math.floor(Math.random() * 900000) + 100000
  )}`;

  const usuarioProfissionalId = await novoUsuario(`f3-prof-${marca}@acolhe.test`, 'PROFISSIONAL');
  const { rows: prof } = await poolSeed.query<{ id: string }>(
    `INSERT INTO profissional (usuario_id, tipo, nome_publico, ativo, aprovado_em)
     VALUES ($1, 'PSICOLOGO', $2, true, now()) RETURNING id`,
    [usuarioProfissionalId, `Dr. Agenda ${marca}`]
  );
  const profissionalId = prof[0].id;
  await poolSeed.query(
    `INSERT INTO registro_profissional
       (profissional_id, tipo_conselho, numero, uf, status, verificado_em, evidencia_url)
     VALUES ($1, 'CRP', $2, 'SP', 'ATIVO', now(), 'https://exemplo.test/evidencia')`,
    [profissionalId, numeroCrp]
  );
  const { rows: oferta } = await poolSeed.query<{ id: string }>(
    `INSERT INTO oferta (profissional_id, modalidade, financiamento, preco_centavos)
     VALUES ($1, 'PRESENCIAL', 'PARTICULAR', 20000) RETURNING id`,
    [profissionalId]
  );

  const usuarioPacienteId = await novoUsuario(`f3-pac-${marca}@acolhe.test`, 'PACIENTE');
  const { rows: pac } = await poolSeed.query<{ id: string }>(
    `INSERT INTO paciente (usuario_id, cpf, nome, data_nascimento)
     VALUES ($1, $2, 'Paciente Agenda', '1990-05-10') RETURNING id`,
    [usuarioPacienteId, cpf()]
  );

  const usuarioNaoElegivelId = await novoUsuario(`f3-nao-${marca}@acolhe.test`, 'PROFISSIONAL');
  await poolSeed.query(
    `INSERT INTO profissional (usuario_id, tipo, nome_publico, ativo)
     VALUES ($1, 'PSICOLOGO', $2, true)`,
    [usuarioNaoElegivelId, `Dr. Sem Registro ${marca}`]
  );

  return {
    profissionalId,
    usuarioProfissionalId,
    ofertaId: oferta[0].id,
    pacienteId: pac[0].id,
    usuarioPacienteId,
    usuarioNaoElegivelId
  };
}

export type CenarioFase4 = CenarioFase3 & {
  ofertaOnlineId: string;
  agendamentosPassados: string[];
};

/**
 * F4 — acrescenta oferta ONLINE e 3 agendamentos CONFIRMADO no passado, para a
 * API transicionar para REALIZADO e o banco derivar vinculo + marcos sozinho
 * (fn_vinculo_sessao / fn_marca_sessao). Datas distintas: EXCLUDE nao colide.
 */
export async function semearFase4(): Promise<CenarioFase4> {
  const base = await semearFase3();

  const { rows: online } = await poolSeed.query<{ id: string }>(
    `INSERT INTO oferta (profissional_id, modalidade, financiamento, preco_centavos)
     VALUES ($1, 'ONLINE', 'PARTICULAR', 15000) RETURNING id`,
    [base.profissionalId]
  );

  const agendamentosPassados: string[] = [];
  for (const diasAtras of [21, 14, 7]) {
    const { rows } = await poolSeed.query<{ id: string }>(
      `INSERT INTO agendamento (paciente_id, oferta_id, inicio, fim, status)
       VALUES ($1, $2, now() - ($3 || ' days')::interval,
               now() - ($3 || ' days')::interval + interval '50 minutes', 'CONFIRMADO')
       RETURNING id`,
      [base.pacienteId, base.ofertaId, String(diasAtras)]
    );
    agendamentosPassados.push(rows[0].id);
  }

  return { ...base, ofertaOnlineId: online[0].id, agendamentosPassados };
}

export type CenarioFase6 = CenarioFase3 & {
  adminUsuarioId: string;
  registroNaoVerificadoId: string;
  avaliacaoPendenteId: string;
  estabelecimentoSusId: string;
};

/** F6 — CAPS publico com CNES, usuario ADMIN e uma avaliacao PENDENTE de moderacao. */
export async function semearFase6(): Promise<CenarioFase6> {
  const base = await semearFase3();
  const marca = randomUUID().slice(0, 8);

  const adminUsuarioId = await novoUsuario(`f6-admin-${marca}@acolhe.test`, 'PACIENTE');
  await poolSeed.query('SELECT fn_admin_altera_papel($1, $2)', [adminUsuarioId, 'ADMIN']);

  const { rows: profNaoElegivel } = await poolSeed.query<{ id: string }>(
    'SELECT id FROM profissional WHERE usuario_id = $1',
    [base.usuarioNaoElegivelId]
  );
  // semearFase3 cria o nao elegivel SEM registro; aqui ele precisa existir
  // como NAO_VERIFICADO para a fila de verificacao do admin fazer sentido.
  const numeroPendente = `${String(Math.floor(Math.random() * 90) + 10)}/${String(
    Math.floor(Math.random() * 900000) + 100000
  )}`;
  const { rows: registro } = await poolSeed.query<{ id: string }>(
    `INSERT INTO registro_profissional (profissional_id, tipo_conselho, numero, uf, status)
     VALUES ($1, 'CRP', $2, 'SP', 'NAO_VERIFICADO') RETURNING id`,
    [profNaoElegivel[0].id, numeroPendente]
  );

  await poolSeed.query(
    `INSERT INTO municipio (codigo_ibge, nome, uf) VALUES ($1, 'Sao Paulo', 'SP')
     ON CONFLICT (codigo_ibge) DO NOTHING`,
    [IBGE_SAO_PAULO]
  );
  const { rows: endereco } = await poolSeed.query<{ id: string }>(
    `INSERT INTO endereco (cep, logradouro, numero, bairro, municipio_id)
     VALUES ('01001000', 'Praca da Se', '1', 'Se', $1) RETURNING id`,
    [IBGE_SAO_PAULO]
  );
  const cnes = String(Math.floor(Math.random() * 9000000) + 1000000);
  const { rows: sus } = await poolSeed.query<{ id: string }>(
    `INSERT INTO estabelecimento
       (tipo, natureza, cnes, razao_social, endereco_id, atende_sus, funcionamento_24h, fonte)
     VALUES ('CAPS_II', 'PUBLICA', $1, $2, $3, true, true, 'CNES') RETURNING id`,
    [cnes, `CAPS Teste ${marca}`, endereco[0].id]
  );

  let avaliacaoPendenteId = '';
  await poolSeed.query('BEGIN');
  try {
    await poolSeed.query(`SET LOCAL session_replication_role = replica`);
    const { rows: vinculo } = await poolSeed.query<{ id: string }>(
      `INSERT INTO vinculo_terapeutico (paciente_id, profissional_id) VALUES ($1, $2) RETURNING id`,
      [base.pacienteId, base.profissionalId]
    );
    const { rows: marco } = await poolSeed.query<{ id: string }>(
      `INSERT INTO marco_terapeutico (vinculo_id, tipo, origem) VALUES ($1, 'ALTA', 'SISTEMA') RETURNING id`,
      [vinculo[0].id]
    );
    const { rows: avaliacao } = await poolSeed.query<{ id: string }>(
      `INSERT INTO avaliacao (marco_id, paciente_id, nota, status) VALUES ($1, $2, 5, 'PENDENTE') RETURNING id`,
      [marco[0].id, base.pacienteId]
    );
    avaliacaoPendenteId = avaliacao[0].id;
    await poolSeed.query('COMMIT');
  } catch (erro) {
    await poolSeed.query('ROLLBACK');
    throw erro;
  }

  return {
    ...base,
    adminUsuarioId,
    registroNaoVerificadoId: registro[0].id,
    avaliacaoPendenteId,
    estabelecimentoSusId: sus[0].id
  };
}
