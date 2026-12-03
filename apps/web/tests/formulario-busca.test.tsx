import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FormularioBusca } from '@/components/formulario-busca';
import { OPCOES_ESTATICAS } from '@/lib/opcoes-busca';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

describe('FormularioBusca', () => {
  beforeEach(() => push.mockReset());

  it('leva os filtros para /busca sem consultar resultados na Home', async () => {
    const usuario = userEvent.setup();
    const busca = vi.fn();
    vi.stubGlobal('fetch', busca);
    render(<FormularioBusca opcoes={OPCOES_ESTATICAS} />);

    await usuario.type(screen.getByLabelText('Nome, especialidade ou o que você procura'), 'Ansiedade');
    await usuario.selectOptions(screen.getByLabelText('Especialidade'), 'Psicologia');
    await usuario.selectOptions(screen.getByLabelText('Modalidade'), 'ONLINE');
    await usuario.selectOptions(screen.getByLabelText('Cidade'), 'Maceió');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(push).toHaveBeenCalledWith(
      '/busca?q=Ansiedade&especialidade=Psicologia&modalidade=ONLINE&cidade=Macei%C3%B3'
    );
    expect(busca).not.toHaveBeenCalled();
  });

  it('omite filtros vazios e mantém navegação simples', async () => {
    const usuario = userEvent.setup();
    render(<FormularioBusca opcoes={OPCOES_ESTATICAS} />);
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(push).toHaveBeenCalledWith('/busca');
  });

  it('não apresenta violações automáticas de acessibilidade', async () => {
    const { container } = render(<FormularioBusca opcoes={OPCOES_ESTATICAS} />);
    const resultado = await axe(container);
    expect(resultado.violations).toEqual([]);
  });
});
