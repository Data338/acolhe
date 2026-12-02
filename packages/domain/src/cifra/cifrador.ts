import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * ABSTRAÇÃO — o serviço de acompanhamento depende desta interface, nunca de
 * AES nem de `node:crypto`. Permite trocar algoritmo/chave e testar com dublê.
 */
export interface Cifrador {
  cifrar(texto: string): Buffer;
  decifrar(dado: Buffer): string;
  versao(): number;
}

export class CifradorAesGcm implements Cifrador {
  private readonly chave: Buffer;

  constructor(segredo?: string) {
    this.chave = createHash('sha256')
      .update(segredo ?? process.env.ACOLHE_DATA_KEY ?? 'dev-acolhe-dados-nao-use-em-producao')
      .digest();
  }

  versao(): number {
    return 1;
  }

  cifrar(texto: string): Buffer {
    const iv = randomBytes(12);
    const cifrador = createCipheriv('aes-256-gcm', this.chave, iv);
    const dados = Buffer.concat([cifrador.update(texto, 'utf8'), cifrador.final()]);
    return Buffer.concat([iv, cifrador.getAuthTag(), dados]);
  }

  decifrar(dado: Buffer): string {
    const decifrador = createDecipheriv('aes-256-gcm', this.chave, dado.subarray(0, 12));
    decifrador.setAuthTag(dado.subarray(12, 28));
    return Buffer.concat([decifrador.update(dado.subarray(28)), decifrador.final()]).toString('utf8');
  }
}

/** Dublê determinístico para testes unitários: prova a inversão de dependência. */
export class CifradorDeTeste implements Cifrador {
  versao(): number {
    return 0;
  }

  cifrar(texto: string): Buffer {
    return Buffer.from(`fake:${texto}`, 'utf8');
  }

  decifrar(dado: Buffer): string {
    return dado.toString('utf8').replace(/^fake:/, '');
  }
}
