'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/campo';
import { Card } from '@/components/ui/card';
import { Erro } from '@/components/estado';
import { buscarJson, ErroApi } from '@/lib/api';

const CONSENTIMENTO = { finalidade: 'CADASTRO', baseLegal: 'CONSENTIMENTO', versaoTermo: 'termo-v1', aceito: true };

function idade(dataNascimento: string): number {
  if (!dataNascimento) return 18;
  const nascimento = new Date(`${dataNascimento}T00:00:00Z`);
  const hoje = new Date();
  let anos = hoje.getUTCFullYear() - nascimento.getUTCFullYear();
  const mes = hoje.getUTCMonth() - nascimento.getUTCMonth();
  if (mes < 0 || (mes === 0 && hoje.getUTCDate() < nascimento.getUTCDate())) anos -= 1;
  return anos;
}

export default function CadastroPacientePage() {
  const router = useRouter();
  const [form, setForm] = useState({ nome: '', cpf: '', email: '', celular: '', dataNascimento: '', senha: '' });
  const [responsavel, setResponsavel] = useState({ nome: '', cpf: '', parentesco: 'MAE' });
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const menor = idade(form.dataNascimento) < 18;

  const campo = (chave: keyof typeof form) => ({
    value: form[chave],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [chave]: e.target.value })
  });

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <h1 className="text-2xl font-semibold">Cadastro de paciente</h1>
      <Card>
        <form
          className="flex flex-col gap-4"
          onSubmit={async (evento) => {
            evento.preventDefault();
            setEnviando(true);
            setErro('');
            try {
              await buscarJson('/paciente', {
                method: 'POST',
                body: JSON.stringify({
                  ...form,
                  consentimento: CONSENTIMENTO,
                  ...(menor ? { responsavelLegal: { ...responsavel, consentimento: CONSENTIMENTO } } : {})
                })
              });
              router.push('/entrar');
            } catch (e) {
              setErro(e instanceof ErroApi ? `Cadastro recusado: ${e.message}` : 'Nao foi possivel concluir o cadastro.');
            } finally {
              setEnviando(false);
            }
          }}
        >
          <Input rotulo="Nome completo" required maxLength={120} {...campo('nome')} />
          <Input rotulo="CPF (so numeros)" required inputMode="numeric" pattern="[0-9]{11}" maxLength={11} {...campo('cpf')} />
          <Input rotulo="E-mail" type="email" required autoComplete="email" {...campo('email')} />
          <Input rotulo="Celular" required placeholder="(82) 99999-9999" {...campo('celular')} />
          <Input rotulo="Data de nascimento" type="date" required {...campo('dataNascimento')} />
          <Input rotulo="Senha (minimo 8 caracteres)" type="password" required minLength={8} autoComplete="new-password" {...campo('senha')} />

          {menor ? (
            <fieldset className="flex flex-col gap-3 rounded-xl border p-4">
              <legend className="px-1 text-sm font-medium">Responsavel legal (obrigatorio para menores)</legend>
              <Input
                rotulo="Nome do responsavel"
                required
                value={responsavel.nome}
                onChange={(e) => setResponsavel({ ...responsavel, nome: e.target.value })}
              />
              <Input
                rotulo="CPF do responsavel"
                required
                inputMode="numeric"
                pattern="[0-9]{11}"
                maxLength={11}
                value={responsavel.cpf}
                onChange={(e) => setResponsavel({ ...responsavel, cpf: e.target.value })}
              />
              <Input
                rotulo="Parentesco"
                required
                value={responsavel.parentesco}
                onChange={(e) => setResponsavel({ ...responsavel, parentesco: e.target.value })}
              />
            </fieldset>
          ) : null}

          <label className="flex min-h-11 items-start gap-2 text-sm">
            <input type="checkbox" required checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1" />
            <span>
              Li e aceito o termo de consentimento (versao termo-v1) para uso dos meus dados no
              cadastro, conforme a LGPD.
            </span>
          </label>

          {erro ? <Erro mensagem={erro} /> : null}
          <Button type="submit" disabled={enviando || !aceite}>
            {enviando ? 'Enviando...' : 'Criar conta'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
