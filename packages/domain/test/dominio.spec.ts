import { describe, expect, it } from 'vitest';
import {
  CatalogoRegistros,
  CifradorAesGcm,
  CifradorDeTeste,
  Cpf,
  Crm,
  Crp,
  Dinheiro,
  EntradaInvalida,
  RelogioFixo,
  RelogioSistema,
  SemConselho,
  criarRegistro,
  type Cifrador
} from '../src';

describe('encapsulamento — value objects', () => {
  it('CPF valida formato no construtor e formata sem expor estado mutável', () => {
    const cpf = new Cpf('52998224725');
    expect(cpf.formatado()).toBe('529.982.247-25');
    expect(cpf.dvValido()).toBe(true);
    expect(cpf.equals(new Cpf('529.982.247-25'))).toBe(true);
    expect(() => new Cpf('123')).toThrow(EntradaInvalida);
    expect(Object.isFrozen(cpf)).toBe(true);
  });

  it('DV do CPF é calculado pelo próprio objeto', () => {
    // 11111111111 é matematicamente válido (dígitos repetidos passam no módulo 11);
    // uma sequência qualquer com DV errado precisa falhar.
    expect(new Cpf('12345678901').dvValido()).toBe(false);
  });

  it('Dinheiro trabalha em centavos, imutável e sem float', () => {
    const preco = new Dinheiro(20000);
    expect(preco.formatar()).toContain('200');
    expect(preco.somar(new Dinheiro(5000)).emCentavos()).toBe(25000);
    expect(preco.comparar(new Dinheiro(15000))).toBeGreaterThan(0);
    expect(Dinheiro.zero().emCentavos()).toBe(0);
    expect(() => new Dinheiro(-1)).toThrow(EntradaInvalida);
    expect(() => new Dinheiro(10.5)).toThrow(EntradaInvalida);
  });
});

describe('herança e polimorfismo — registros profissionais', () => {
  it('a factory devolve a subclasse certa e cada uma valida diferente', () => {
    const crp = criarRegistro({ tipoConselho: 'CRP', numero: '06/12345', uf: 'AL' });
    expect(crp).toBeInstanceOf(Crp);
    expect(() => crp.validar()).not.toThrow();

    const crm = criarRegistro({ tipoConselho: 'CRM', numero: '123456', uf: 'SP', rqe: '9999' });
    expect(crm).toBeInstanceOf(Crm);
    expect(() => crm.validar()).not.toThrow();

    expect(() =>
      criarRegistro({ tipoConselho: 'CRP', numero: '12345', uf: 'AL' }).validar()
    ).toThrow(EntradaInvalida);
    expect(() =>
      criarRegistro({ tipoConselho: 'CRM', numero: '12', uf: 'SP' }).validar()
    ).toThrow(EntradaInvalida);
    expect(() =>
      criarRegistro({ tipoConselho: 'NENHUM', numero: '123', uf: 'AL' }).validar()
    ).toThrow(EntradaInvalida);
    expect(() => new SemConselho(null, null, null).validar()).not.toThrow();
  });

  it('catálogo processa a coleção polimórfica sem if por tipo', () => {
    const catalogo = new CatalogoRegistros([
      criarRegistro({ tipoConselho: 'CRP', numero: '06/12345', uf: 'AL' }),
      criarRegistro({ tipoConselho: 'CRM', numero: '1234', uf: 'SP' }),
      criarRegistro({ tipoConselho: 'NENHUM' })
    ]);
    expect(() => catalogo.validarTodos()).not.toThrow();
    expect(catalogo.descricoes()).toEqual(['CRP 06/12345/AL', 'CRM 1234/SP', 'NENHUM s/n']);
    expect(catalogo.conselhosDistintos()).toEqual(['CRP', 'CRM', 'NENHUM']);
  });
});

describe('abstração e inversão de dependência', () => {
  it('AES-GCM faz roundtrip com a mesma chave e falha com chave errada', () => {
    const cifrador: Cifrador = new CifradorAesGcm('segredo-de-teste');
    const cifrado = cifrador.cifrar('relato sensível');
    expect(cifrado.toString('utf8')).not.toContain('relato sensível');
    expect(cifrador.decifrar(cifrado)).toBe('relato sensível');
    expect(cifrador.versao()).toBe(1);

    const outraChave = new CifradorAesGcm('outra-chave');
    expect(() => outraChave.decifrar(cifrado)).toThrow();
  });

  it('o dublê substitui a implementação real sem mudar o consumidor', () => {
    const cifrador: Cifrador = new CifradorDeTeste();
    const cifrado = cifrador.cifrar('abc');
    expect(cifrador.decifrar(cifrado)).toBe('abc');
    expect(cifrador.versao()).toBe(0);
  });

  it('RelogioFixo torna o tempo determinístico', () => {
    const fixo = new RelogioFixo(new Date('2026-01-01T00:00:00Z'));
    expect(fixo.agora().toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(new RelogioSistema().agora().getTime()).toBeGreaterThan(0);
  });
});
