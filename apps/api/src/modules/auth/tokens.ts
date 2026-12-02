import { createHash, randomBytes } from 'node:crypto';

/**
 * Refresh token = `<usuario_id>.<segredo-aleatorio>`, entregue apenas no cookie.
 * O uuid nao e segredo: serve para fixar a identidade da transacao com RLS
 * antes de localizar a linha em `sessao`. O segredo e 256 bits aleatorios.
 * No banco grava-se somente sha256(token) em `sessao.refresh_hash` (D11).
 */
const SEPARADOR = '.';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function gerarRefreshToken(usuarioId: string): { token: string; hash: string } {
  const segredo = randomBytes(32).toString('base64url');
  const token = `${usuarioId}${SEPARADOR}${segredo}`;
  return { token, hash: hashRefreshToken(token) };
}

export function usuarioIdDoRefreshToken(token: string): string | null {
  const posicao = token.indexOf(SEPARADOR);
  if (posicao <= 0) return null;
  const candidato = token.slice(0, posicao);
  return UUID.test(candidato) ? candidato : null;
}
