'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { entrar, sair, type Sessao } from '@/lib/cliente-http';

const PAPEIS: Record<Sessao['usuario']['papel'], string> = {
  PACIENTE: 'Paciente',
  PROFISSIONAL: 'Profissional',
  CLINICA: 'Clínica',
  ADMIN: 'Administração'
};

export function FormularioEntrar({ retorno }: { retorno?: string }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [sessao, setSessao] = useState<Sessao | null>(null);

  async function autenticar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const dados = new FormData(formulario);
    setErro('');
    setEnviando(true);
    try {
      const nova = await entrar(String(dados.get('email')), String(dados.get('senha')));
      if (retorno?.startsWith('/') && !retorno.startsWith('//')) {
        router.push(retorno);
      } else {
        setSessao(nova);
      }
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível entrar. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  }

  if (sessao) {
    return (
      <section className="rounded-md border border-verde bg-branco p-6" aria-live="polite">
        <h2 className="text-[20px] font-semibold text-verde">Entrada confirmada.</h2>
        <p className="mt-2 text-grafite">Sua sessão está ativa como {PAPEIS[sessao.usuario.papel]}.</p>
        <div className="mt-5 flex flex-wrap gap-4">
          <Link href="/" className="inline-flex min-h-11 items-center rounded-md bg-terracota px-5 font-semibold text-white">
            Voltar ao início
          </Link>
          <button
            type="button"
            onClick={() => { void sair().finally(() => setSessao(null)); }}
            className="min-h-11 px-2 font-medium text-grafite"
          >
            Sair
          </button>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={autenticar} className="mt-8 space-y-5" noValidate>
      <div>
        <label htmlFor="email" className="mb-2 block font-medium">E-mail</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="min-h-[50px] w-full rounded-md border border-borda bg-branco px-4 text-[17px]"
        />
      </div>
      <div>
        <label htmlFor="senha" className="mb-2 block font-medium">Senha</label>
        <input
          id="senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          minLength={8}
          className="min-h-[50px] w-full rounded-md border border-borda bg-branco px-4 text-[17px]"
        />
      </div>
      {erro && <p role="alert" className="border-l-2 border-vermelho pl-3 text-[15px] text-vermelho">{erro}</p>}
      <button
        type="submit"
        disabled={enviando}
        className="min-h-[50px] w-full rounded-md bg-terracota px-5 font-semibold text-white hover:bg-terracota-forte disabled:cursor-wait disabled:opacity-70"
      >
        {enviando ? 'Entrando…' : 'Entrar'}
      </button>
      <button type="button" disabled className="min-h-11 w-full text-left text-[15px] text-grafite-claro">
        Recuperar senha · em breve
      </button>
    </form>
  );
}
