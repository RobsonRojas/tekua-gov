import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PublishNeedDialog from './PublishNeedDialog';
import { apiClient } from '../../lib/api';

vi.mock('../../lib/api', () => ({ apiClient: { invoke: vi.fn() } }));
vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ user: { id: 'author' } }) }));
vi.mock('react-i18next', () => {
  const t = (key: string, fallback?: string) => fallback ?? key;
  return { useTranslation: () => ({ t, i18n: { language: 'pt' } }) };
});

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByRole(label.startsWith('Valor') || label.includes('(') ? 'spinbutton' : 'textbox', { name: label }), { target: { value } });
const door = (name: RegExp) => fireEvent.click(screen.getByRole('checkbox', { name }));
const publish = () => screen.getByRole('button', { name: 'Publicar' });

describe('PublishNeedDialog', () => {
  const onPublished = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.invoke).mockImplementation((async (domain: string) =>
      domain === 'api-wallet'
        ? { data: { available_balance: 40 }, error: null }
        : { data: { id: 'n1' }, error: null }) as never);
    render(<PublishNeedDialog onClose={vi.fn()} onPublished={onPublished} />);
    type('Título', 'Telhado');
    type('Descrição', 'Consertar');
  });

  it('exige ao menos uma porta e o valor de cada porta', () => {
    expect(publish()).toBeDisabled();
    door(/^Preço Duplo/);
    type('Insumos (Reais)', '80');
    expect(publish()).toBeDisabled();
    type('Mão de obra (Surreais)', '30');
    expect(publish()).toBeEnabled();
  });

  it('bloqueia a publicação quando o saldo não cobre a reserva', async () => {
    door(/^Surreal/);
    type('Valor em Surreais', '50');
    expect(await screen.findByText(/Disponível:/)).toBeInTheDocument();
    expect(publish()).toBeDisabled();
  });

  it('publica somente os valores das portas marcadas', async () => {
    door(/^Dádiva/);
    door(/^Real/);
    type('Valor em Reais', '25');
    fireEvent.click(publish());
    await waitFor(() => expect(onPublished).toHaveBeenCalledWith('n1'));
    expect(apiClient.invoke).toHaveBeenCalledWith('api-needs', 'publish', {
      title: 'Telhado', description: 'Consertar', acceptsGift: true,
      surrealAmount: null, brlAmount: 25, dualBrlAmount: null, dualSurrealAmount: null,
    });
  });
});
