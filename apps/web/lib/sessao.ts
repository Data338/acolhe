'use client';

import { buscarJson } from '@/lib/api';

export type Sessao = { token: string; usuarioId: string; papel: string };
const CHAVE = 'acolhe_sessao';

/**
 * Access token curto (15min) fica no cliente; o refresh segue httpOnly no cookie
 * com Path=/auth, entao ele nao e enviado para as demais rotas por acidente.
 */
export function salvarSessao(sessao: Sessao): void {
  localStorage.setItem(CHAVE, JSON.stringify(sessao));
}

export function lerSessao(): Sessao | null {
  if (typeof window === 'undefined') return null;
  const bruto = localStorage.getItem(CHAVE);
  if (!bruto) return null;
  try {
    return JSON.parse(bruto) as Sessao;
  } catch {
    return null;
  }
}

export function limparSessao(): void {
  localStorage.removeItem(CHAVE);
}

export function cabecalhoAuth(): Record<string, string> {
  const sessao = lerSessao();
  return sessao ? { authorization: `Bearer ${sessao.token}` } : {};
}

export async function buscarAutenticado<T>(caminho: string, init?: RequestInit): Promise<T> {
  return buscarJson<T>(caminho, {
    ...init,
    headers: { ...cabecalhoAuth(), ...init?.headers },
    credentials: 'include'
  });
}
