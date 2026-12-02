import { hash as hashSenha } from '@node-rs/argon2';
import { sql } from 'drizzle-orm';
import { Cpf, criarRegistro } from '@acolhe/domain';
import type {
  CadastroPacienteInput,
  CadastroProfissionalInput,
  ConsentimentoInput
} from '@acolhe/shared';
import { db, definirIdentidade, type Transacao } from '../../db';
import { consentimentoLgpd, paciente, responsavelLegal } from '../../db/schema';
import { traduzirErroBanco } from '../../common/erros';
import { ARGON2 } from '../auth/auth.service';
import type { MetaRequisicao } from '../auth/auth.service';

export type CadastroCriado = { id: string; usuarioId: string };

type DadosConsentimento = {
  dados: ConsentimentoInput;
  titularUsuarioId: string;
  aceitanteUsuarioId: string;
  representadoUsuarioId: string | null;
  ip?: string;
};

export class CadastrosService {
  async criarPaciente(entrada: CadastroPacienteInput, meta: MetaRequisicao): Promise<CadastroCriado> {
    // Value object de domínio: o formato é invariante do objeto, não do controller.
    new Cpf(entrada.cpf);
    const senhaHash = await hashSenha(entrada.senha, ARGON2);
    return db
      .transaction(async (tx) => {
        const usuarioId = await this.criarUsuario(tx, entrada.email, senhaHash, 'PACIENTE');
        await definirIdentidade(tx, usuarioId);

        const [novoPaciente] = await tx
          .insert(paciente)
          .values({
            usuarioId,
            cpf: entrada.cpf,
            nome: entrada.nome,
            dataNascimento: entrada.dataNascimento
          })
          .returning({ id: paciente.id });

        // Consentimento do titular. Menor de 18: o responsavel e o aceitante da
        // conta e responde pelo cadastro (LGPD art. 14); o DDL nao modela usuario
        // proprio do menor, entao `representado_usuario_id` fica nulo (ver next).
        await this.registrarConsentimento(tx, {
          dados: entrada.consentimento,
          titularUsuarioId: usuarioId,
          aceitanteUsuarioId: usuarioId,
          representadoUsuarioId: null,
          ip: meta.ip
        });

        if (entrada.responsavelLegal) {
          const consentimentoResponsavel = await this.registrarConsentimento(tx, {
            dados: entrada.responsavelLegal.consentimento,
            titularUsuarioId: usuarioId,
            aceitanteUsuarioId: usuarioId,
            representadoUsuarioId: null,
            ip: meta.ip
          });
          await tx.insert(responsavelLegal).values({
            pacienteId: novoPaciente.id,
            responsavelUsuarioId: usuarioId,
            parentesco: entrada.responsavelLegal.parentesco,
            consentimentoId: consentimentoResponsavel
          });
        }

        return { id: novoPaciente.id, usuarioId };
      })
      .catch(traduzirErroBanco);
  }

  async criarProfissional(
    entrada: CadastroProfissionalInput,
    meta: MetaRequisicao
  ): Promise<CadastroCriado> {
    // Hierarquia polimórfica de registro: CRP/CRM/outros validam cada um a sua
    // regra, sem `if` por conselho espalhado no service (spec 0008).
    const registro = criarRegistro({
      tipoConselho: entrada.registro.tipoConselho,
      numero: entrada.registro.numero,
      uf: entrada.registro.uf,
      rqe: entrada.registro.rqe
    });
    registro.validar();

    const senhaHash = await hashSenha(entrada.senha, ARGON2);
    return db
      .transaction(async (tx) => {
        const usuarioId = await this.criarUsuario(tx, entrada.email, senhaHash, 'PROFISSIONAL');
        await definirIdentidade(tx, usuarioId);

        // acolhe_app tem GRANT por coluna em profissional/registro_profissional
        // (db/acolhe.sql:1586-1594): o INSERT precisa listar so as colunas
        // concedidas, por isso SQL explicito em vez do builder do Drizzle.
        const inseridoProfissional = await tx.execute<{ id: string }>(sql`
          insert into profissional (usuario_id, tipo, nome_publico, bio, ativo)
          values (${usuarioId}, ${entrada.tipo}::tipo_profissional,
                  ${entrada.nomePublico}::text, ${entrada.bio ?? null}::text, ${true}::boolean)
          returning id
        `);
        const profissionalId = inseridoProfissional.rows[0]?.id;
        if (!profissionalId) throw new Error('insert em profissional nao retornou id');

        await tx.execute(sql`
          insert into registro_profissional
            (profissional_id, tipo_conselho, numero, uf, rqe, rqe_especialidade)
          values (${profissionalId}::uuid, ${entrada.registro.tipoConselho}::tipo_conselho,
                  ${entrada.registro.numero ?? null}::text, ${entrada.registro.uf ?? null}::char(2),
                  ${entrada.registro.rqe ?? null}::text,
                  ${entrada.registro.rqeEspecialidade ?? null}::text)
        `);

        await this.registrarConsentimento(tx, {
          dados: entrada.consentimento,
          titularUsuarioId: usuarioId,
          aceitanteUsuarioId: usuarioId,
          representadoUsuarioId: null,
          ip: meta.ip
        });

        return { id: profissionalId, usuarioId };
      })
      .catch(traduzirErroBanco);
  }

  /** acolhe_app nao tem INSERT em `usuario`; a funcao definer e o caminho previsto. */
  private async criarUsuario(
    tx: Transacao,
    email: string,
    senhaHash: string,
    papel: 'PACIENTE' | 'PROFISSIONAL'
  ): Promise<string> {
    const resultado = await tx.execute<{ id: string }>(
      sql`select fn_criar_usuario(${email}, ${senhaHash}, ${papel}) as id`
    );
    const linha = resultado.rows[0];
    if (!linha) throw new Error('fn_criar_usuario nao retornou identificador');
    return linha.id;
  }

  private async registrarConsentimento(
    tx: Transacao,
    { dados, titularUsuarioId, aceitanteUsuarioId, representadoUsuarioId, ip }: DadosConsentimento
  ): Promise<string> {
    const [novo] = await tx
      .insert(consentimentoLgpd)
      .values({
        titularUsuarioId,
        aceitanteUsuarioId,
        representadoUsuarioId,
        finalidade: dados.finalidade,
        baseLegal: dados.baseLegal,
        versaoTermo: dados.versaoTermo,
        ip: ip ?? null
      })
      .returning({ id: consentimentoLgpd.id });
    return novo.id;
  }
}
