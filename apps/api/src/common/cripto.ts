import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * Cifra por coluna (interacao_ia.texto_cifrado e resumo_gerado.conteudo_cifrado).
 * AES-256-GCM com chave fora do banco: env ACOLHE_DATA_KEY. O default e so para
 * desenvolvimento local, como o JWT_SECRET de dev. Formato: iv(12) | tag(16) | dados.
 */
const CHAVE = createHash('sha256')
  .update(process.env.ACOLHE_DATA_KEY ?? 'dev-acolhe-dados-nao-use-em-producao')
  .digest();

export const KEY_VERSION = 1;

export function cifrar(texto: string): Buffer {
  const iv = randomBytes(12);
  const cifrador = createCipheriv('aes-256-gcm', CHAVE, iv);
  const dados = Buffer.concat([cifrador.update(texto, 'utf8'), cifrador.final()]);
  return Buffer.concat([iv, cifrador.getAuthTag(), dados]);
}

export function decifrar(dado: Buffer): string {
  const iv = dado.subarray(0, 12);
  const tag = dado.subarray(12, 28);
  const dados = dado.subarray(28);
  const decifrador = createDecipheriv('aes-256-gcm', CHAVE, iv);
  decifrador.setAuthTag(tag);
  return Buffer.concat([decifrador.update(dados), decifrador.final()]).toString('utf8');
}
