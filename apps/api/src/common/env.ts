function inteiro(nome: string, padrao: number): number {
  const bruto = process.env[nome];
  if (!bruto) return padrao;
  const valor = Number(bruto);
  return Number.isFinite(valor) && valor > 0 ? valor : padrao;
}

export const env = {
  jwtSecret: process.env.JWT_SECRET ?? 'dev-acolhe-nao-use-em-producao',
  accessTokenTtlSegundos: inteiro('ACCESS_TOKEN_TTL_SECONDS', 900),
  refreshTokenTtlSegundos: inteiro('REFRESH_TOKEN_TTL_SECONDS', 30 * 24 * 60 * 60),
  cookieSeguro: process.env.COOKIE_SECURE === 'true'
};
