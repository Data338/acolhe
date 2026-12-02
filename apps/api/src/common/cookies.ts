/** Nome unico do refresh token; path restrito a /auth (RF004). */
export const COOKIE_REFRESH = 'acolhe_rt';
export const COOKIE_PATH = '/auth';

export function lerCookie(cabecalho: string | undefined, nome: string): string | null {
  if (!cabecalho) return null;
  for (const parte of cabecalho.split(';')) {
    const posicao = parte.indexOf('=');
    if (posicao < 0) continue;
    if (parte.slice(0, posicao).trim() !== nome) continue;
    const valor = parte.slice(posicao + 1).trim();
    try {
      return decodeURIComponent(valor);
    } catch {
      return valor;
    }
  }
  return null;
}

export function serializarCookie(
  nome: string,
  valor: string,
  opcoes: { maxAgeSegundos: number; seguro: boolean }
): string {
  const atributos = [
    `${nome}=${encodeURIComponent(valor)}`,
    `Path=${COOKIE_PATH}`,
    `Max-Age=${opcoes.maxAgeSegundos}`,
    'HttpOnly',
    'SameSite=Strict'
  ];
  if (opcoes.seguro) atributos.push('Secure');
  return atributos.join('; ');
}

export function cookieExpirado(nome: string): string {
  return `${nome}=; Path=${COOKIE_PATH}; Max-Age=0; HttpOnly; SameSite=Strict`;
}
