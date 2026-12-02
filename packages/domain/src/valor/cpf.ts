import { EntradaInvalida } from '../erros';

/**
 * Value object imutável de CPF. Encapsulamento: o dígito só entra válido no
 * formato e o DV é calculado pelo próprio objeto, nunca por código de fora.
 */
export class Cpf {
  private readonly digitos: string;

  constructor(valor: string) {
    const limpo = valor.replace(/\D/g, '');
    if (!/^\d{11}$/.test(limpo)) {
      throw new EntradaInvalida('cpf', 'deve conter 11 digitos');
    }
    this.digitos = limpo;
    Object.freeze(this);
  }

  /** Dígitos verificadores (módulo 11), expostos sem revelar o estado interno. */
  dvValido(): boolean {
    const calcular = (tamanho: number): number => {
      let soma = 0;
      for (let i = 0; i < tamanho; i += 1) {
        soma += Number(this.digitos[i]) * (tamanho + 1 - i);
      }
      const resto = (soma * 10) % 11;
      return resto === 10 ? 0 : resto;
    };
    return calcular(9) === Number(this.digitos[9]) && calcular(10) === Number(this.digitos[10]);
  }

  formatado(): string {
    return `${this.digitos.slice(0, 3)}.${this.digitos.slice(3, 6)}.${this.digitos.slice(6, 9)}-${this.digitos.slice(9)}`;
  }

  equals(outro: Cpf): boolean {
    return this.digitos === outro.digitos;
  }

  toString(): string {
    return this.digitos;
  }
}
