import { EntradaInvalida } from '../erros';

/** Dinheiro em centavos: imutável, sem ponto flutuante e sem estado mutável. */
export class Dinheiro {
  private readonly centavos: number;

  constructor(centavos: number) {
    if (!Number.isInteger(centavos) || centavos < 0) {
      throw new EntradaInvalida('precoCentavos', 'deve ser inteiro maior ou igual a zero');
    }
    this.centavos = centavos;
    Object.freeze(this);
  }

  static zero(): Dinheiro {
    return new Dinheiro(0);
  }

  somar(outro: Dinheiro): Dinheiro {
    return new Dinheiro(this.centavos + outro.centavos);
  }

  comparar(outro: Dinheiro): number {
    return this.centavos - outro.centavos;
  }

  emCentavos(): number {
    return this.centavos;
  }

  formatar(): string {
    return (this.centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  equals(outro: Dinheiro): boolean {
    return this.centavos === outro.centavos;
  }
}
