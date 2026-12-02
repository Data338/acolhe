'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/campo';
import { Card } from '@/components/ui/card';
import { Erro } from '@/components/estado';
import { buscarJson, ErroApi } from '@/lib/api';

const CONSENTIMENTO = { finalidade: 'CADASTRO', baseLegal: 'CONSENTIMENTO', versaoTermo: 'termo-v1', aceito: true };

const CONSELHO: Record<string, string> = {
  PSICOLOGO: 'CRP',
  PSIQUIATRA: 'CRM',
  MEDICO_OUTRO: 'CRM',
  TERAPEUTA_OCUPACIONAL: 'CREFITO',
  ASSISTENTE_SOCIAL: 'CRESS',
  ENFERMEIRO: 'COREN',
  PSICANALISTA: 'NENHUM',
  COUNSELOR: 'NENHUM',
  OUTRO: 'NENHUM'
};

const ROTULOS: Record<string, string> = {
  PSICOLOGO: 'Psicologo (CRP)',
  PSIQUIATRA: 'Psiquiatra (CRM + RQE)',
  MEDICO_OUTRO: 'Medico - outra especialidade (CRM)',
  TERAPEUTA_OCUPACIONAL: 'Terapeuta ocupacional (CREFITO)',
  ASSISTENTE_SOCIAL: 'Assistente social (CRESS)',
  ENFERMEIRO: 'Enfermeiro (COREN)',
  PSICANALISTA: 'Psicanalista (sem conselho)',
  COUNSELOR: 'Counselor (sem conselho)',
  OUTRO: 'Outro'
};

export default function CadastroProfissionalPage() {
  const [tipo, setTipo] = useState('PSICOLOGO');
  const [form, setForm] = useState({ nomePublico: '', email: '', senha: '', bio: '', numero: '', uf: 'AL', rqe: '' });
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState(false);
  const conselho = CONSELHO[tipo];
  const exigeRegistro = conselho !== 'NENHUM';

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <h1 className="text-2xl font-semibold">Cadastro de profissional</h1>
      {sucesso ? (
        <Card>
          <h2 className="font-semibold">Cadastro recebido</h2>
          <p className="text-sm text-muted-foreground">
            Seu perfil so aparece na busca depois da verificacao do registro no conselho. Voce ja pode
            entrar e preparar sua agenda.
          </p>
        </Card>
      ) : (
        <Card>
          <form
            className="flex flex-col gap-4"
            onSubmit={async (evento) => {
              evento.preventDefault();
              setErro('');
              try {
                await buscarJson('/profissional', {
                  method: 'POST',
                  body: JSON.stringify({
                    email: form.email,
                    senha: form.senha,
                    tipo,
                    nomePublico: form.nomePublico,
                    bio: form.bio || undefined,
                    registro: {
                      tipoConselho: conselho,
                      numero: exigeRegistro ? form.numero : undefined,
                      uf: exigeRegistro ? form.uf : undefined,
                      rqe: conselho === 'CRM' && form.rqe ? form.rqe : undefined
                    },
                    consentimento: CONSENTIMENTO
                  })
                });
                setSucesso(true);
              } catch (e) {
                setErro(e instanceof ErroApi ? `Cadastro recusado: ${e.message}` : 'Nao foi possivel concluir o cadastro.');
              }
            }}
          >
            <Select rotulo="Profissao" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {Object.entries(ROTULOS).map(([valor, rotulo]) => (
                <option key={valor} value={valor}>
                  {rotulo}
                </option>
              ))}
            </Select>
            <Input
              rotulo="Nome publico"
              required
              value={form.nomePublico}
              onChange={(e) => setForm({ ...form, nomePublico: e.target.value })}
            />
            <Input rotulo="E-mail" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input
              rotulo="Senha (minimo 8 caracteres)"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={form.senha}
              onChange={(e) => setForm({ ...form, senha: e.target.value })}
            />
            <Input rotulo="Bio (opcional)" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            {exigeRegistro ? (
              <>
                <Input
                  rotulo={`Numero no ${conselho}${conselho === 'CRP' ? ' (formato 06/12345)' : ''}`}
                  required
                  value={form.numero}
                  onChange={(e) => setForm({ ...form, numero: e.target.value })}
                />
                <Input rotulo="UF do registro" required maxLength={2} value={form.uf} onChange={(e) => setForm({ ...form, uf: e.target.value.toUpperCase() })} />
              </>
            ) : null}
            {conselho === 'CRM' ? (
              <Input rotulo="RQE (psiquiatria)" value={form.rqe} onChange={(e) => setForm({ ...form, rqe: e.target.value })} />
            ) : null}
            <label className="flex min-h-11 items-start gap-2 text-sm">
              <input type="checkbox" required checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1" />
              <span>Aceito o termo de consentimento (termo-v1) para uso dos dados no cadastro profissional.</span>
            </label>
            {erro ? <Erro mensagem={erro} /> : null}
            <Button type="submit" disabled={!aceite}>
              Enviar cadastro
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
