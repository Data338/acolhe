'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/campo';
import { Card } from '@/components/ui/card';
import { Erro } from '@/components/estado';
import { buscarJson } from '@/lib/api';
import { salvarSessao } from '@/lib/sessao';

type RespostaLogin = { accessToken: string; usuario: { id: string; papel: string } };

export default function EntrarPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-2xl font-semibold">Entrar</h1>
      <Card>
        <form
          className="flex flex-col gap-4"
          onSubmit={async (evento) => {
            evento.preventDefault();
            setEnviando(true);
            setErro('');
            try {
              const resposta = await buscarJson<RespostaLogin>('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ email, senha }),
                credentials: 'include'
              });
              salvarSessao({ token: resposta.accessToken, usuarioId: resposta.usuario.id, papel: resposta.usuario.papel });
              router.push(resposta.usuario.papel === 'PROFISSIONAL' ? '/painel-profissional' : '/painel');
            } catch {
              // Mensagem generica de proposito: nao revelar se o e-mail existe.
              setErro('E-mail ou senha incorretos.');
            } finally {
              setEnviando(false);
            }
          }}
        >
          <Input
            rotulo="E-mail"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            rotulo="Senha"
            type="password"
            autoComplete="current-password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
          {erro ? <Erro mensagem={erro} /> : null}
          <Button type="submit" disabled={enviando}>
            {enviando ? 'Entrando...' : 'Entrar'}
          </Button>
        </form>
      </Card>
      <p className="text-sm text-muted-foreground">
        Ainda nao tem conta?{' '}
        <Link href="/cadastro" className="font-medium text-primary">
          Cadastrar como paciente
        </Link>{' '}
        ou{' '}
        <Link href="/cadastro-profissional" className="font-medium text-primary">
          como profissional
        </Link>
        .
      </p>
      <p className="text-sm text-muted-foreground">
        Recuperacao de senha sera disponibilizada na proxima fase. Em caso de bloqueio, fale com o
        suporte da plataforma.
      </p>
    </div>
  );
}
