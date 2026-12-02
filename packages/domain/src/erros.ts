/**
 * Hierarquia de exceções de domínio: a camada de apresentação converte em HTTP,
 * sem depender de mensagens de string nem de erros de infraestrutura.
 */
export abstract class ErroDominio extends Error {
  abstract readonly codigo: string;

  protected constructor(mensagem: string) {
    super(mensagem);
    this.name = new.target.name;
  }
}

export class EntradaInvalida extends ErroDominio {
  readonly codigo = 'ENTRADA_INVALIDA';

  constructor(
    public readonly campo: string,
    mensagem: string
  ) {
    super(`${campo}: ${mensagem}`);
  }
}

export class OperacaoNaoPermitida extends ErroDominio {
  readonly codigo = 'OPERACAO_NAO_PERMITIDA';

  constructor(mensagem: string) {
    super(mensagem);
  }
}
