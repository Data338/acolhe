import { EntradaInvalida } from '../erros';

export type TipoConselho = 'CRP' | 'CRM' | 'CREFITO' | 'CRESS' | 'COREN' | 'NENHUM';

/**
 * HERANÇA — classe abstrata com o contrato comum e o que muda por conselho.
 * `descricao()` é concreto e reutiliza os métodos abstratos (template method).
 */
export abstract class RegistroProfissional {
  // Público para a factory do módulo; a classe continua abstrata e não instanciável.
  constructor(
    protected readonly numero: string | null,
    protected readonly uf: string | null,
    protected readonly rqe: string | null
  ) {}

  abstract conselho(): TipoConselho;

  /** Cada subclasse impõe a própria regra de formato. */
  abstract validar(): void;

  descricao(): string {
    return `${this.conselho()} ${this.numero ?? 's/n'}${this.uf ? `/${this.uf}` : ''}`;
  }

  protected exigirNumeroEUf(): void {
    if (!this.numero || !this.uf) {
      throw new EntradaInvalida('registro.numero', `${this.conselho()} exige numero e UF`);
    }
  }
}

export class Crp extends RegistroProfissional {
  conselho(): TipoConselho {
    return 'CRP';
  }

  validar(): void {
    this.exigirNumeroEUf();
    if (!/^\d{2}\/\d{5,6}$/.test(this.numero ?? '')) {
      throw new EntradaInvalida('registro.numero', 'CRP deve seguir o padrao NN/NNNNN');
    }
  }
}

export class Crm extends RegistroProfissional {
  conselho(): TipoConselho {
    return 'CRM';
  }

  validar(): void {
    this.exigirNumeroEUf();
    if (!/^\d{4,6}$/.test(this.numero ?? '')) {
      throw new EntradaInvalida('registro.numero', 'CRM deve ter de 4 a 6 digitos');
    }
  }
}

export class SemConselho extends RegistroProfissional {
  conselho(): TipoConselho {
    return 'NENHUM';
  }

  validar(): void {
    if (this.numero || this.uf || this.rqe) {
      throw new EntradaInvalida('registro.numero', 'NENHUM nao admite numero, UF ou RQE');
    }
  }
}

/** Demais conselhos do DDL: formato livre, mas numero/UF continuam coerentes. */
export class OutroConselho extends RegistroProfissional {
  constructor(
    private readonly tipo: 'CREFITO' | 'CRESS' | 'COREN',
    numero: string | null,
    uf: string | null,
    rqe: string | null
  ) {
    super(numero, uf, rqe);
  }

  conselho(): TipoConselho {
    return this.tipo;
  }

  validar(): void {
    if (this.numero && this.uf && !/^[A-Z]{2}$/.test(this.uf)) {
      throw new EntradaInvalida('registro.uf', 'UF deve ter 2 letras maiusculas');
    }
  }
}

export type DadosRegistro = {
  tipoConselho: TipoConselho;
  numero?: string | null;
  uf?: string | null;
  rqe?: string | null;
};

/** FACTORY — o chamador não escolhe a classe concreta nem usa `if` por tipo. */
export function criarRegistro(dados: DadosRegistro): RegistroProfissional {
  const { tipoConselho, numero = null, uf = null, rqe = null } = dados;
  switch (tipoConselho) {
    case 'CRP':
      return new Crp(numero, uf, rqe);
    case 'CRM':
      return new Crm(numero, uf, rqe);
    case 'NENHUM':
      return new SemConselho(numero, uf, rqe);
    default:
      return new OutroConselho(tipoConselho, numero, uf, rqe);
  }
}

/**
 * POLIMORFISMO — o catálogo trabalha com a abstração, sem perguntar o tipo:
 * validar, descrever e detectar pendências valem para qualquer subclasse.
 */
export class CatalogoRegistros {
  constructor(private readonly registros: readonly RegistroProfissional[]) {}

  validarTodos(): void {
    for (const registro of this.registros) registro.validar();
  }

  descricoes(): string[] {
    return this.registros.map((registro) => registro.descricao());
  }

  conselhosDistintos(): TipoConselho[] {
    return [...new Set(this.registros.map((r) => r.conselho()))];
  }
}
